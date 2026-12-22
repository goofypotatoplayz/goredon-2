import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { blink } from '@/blink/client'
import type { PlayerCosmeticsRow } from '@/lib/db-types'
import type { Cosmetic, ShopAction } from '@/components/RobotAvatar'
import { isKnife, isInventoryItem, type BeltItem, type KnifeItem } from '@/lib/knives'

const profiles = blink.db.table<PlayerCosmeticsRow>('player_cosmetics')
const SAVE_KEY = 'ap3x-guest-save-v1'
const prices = { party: 500, cap: 200, crown: 300, plushie: 1000 } as const
const flags = { party: 'partyHatOwned', cap: 'capOwned', crown: 'crownOwned', plushie: 'plushieOwned' } as const
const freshGuest = (): PlayerCosmeticsRow => ({ id: 'guest', userId: 'guest', coins: 550, bodyColor: '#fefefe', partyHatOwned: false, capOwned: false, crownOwned: false, plushieOwned: false, plushieEquipped: false, equippedCosmetic: 'none', beltItems: '[null,null,null,null,null,null]', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
function loadGuest(): PlayerCosmeticsRow {
  const text = localStorage.getItem(SAVE_KEY)
  if (!text) { const initial = freshGuest(); localStorage.setItem(SAVE_KEY, JSON.stringify(initial)); return initial }
  const saved = JSON.parse(text) as PlayerCosmeticsRow
  if (!Number.isFinite(Number(saved.coins)) || Number(saved.coins) < 0) throw new Error('Your browser save could not be read. It has not been reset.')
  return { ...freshGuest(), ...saved, id: 'guest', userId: 'guest' }
}
class InsufficientPoints extends Error {}

/** Guests save on this browser only. Signed-in accounts keep the existing owner-scoped cloud inventory. */
export function usePlayerInventory() {
  const [userId, setUserId] = useState<string | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [failedAction, setFailedAction] = useState<ShopAction | null>(null)
  const [draftColor, setDraftColor] = useState<{ owner: string; color: string } | null>(null)
  const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const colorTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pending = useRef(false)
  const audio = useRef<AudioContext | null>(null)
  const queryClient = useQueryClient()
  const owner = userId ?? 'guest'
  const key = ['player-cosmetics', owner]
  useEffect(() => blink.auth.onAuthStateChanged(state => {
    setUserId(state.user?.id ?? null)
    if (!state.isLoading) setAuthLoading(false)
  }), [])
  useEffect(() => () => { clearTimeout(flashTimer.current); if (audio.current?.state !== 'closed') void audio.current?.close().catch(() => {}) }, [])

  function sound(success: boolean) {
    try {
      const ctx = audio.current ?? (audio.current = new AudioContext())
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
      const now = ctx.currentTime
      ;(success ? [523.25, 659.25, 783.99] : [135]).forEach((frequency, index) => {
        const oscillator = ctx.createOscillator(), gain = ctx.createGain()
        const start = now + index * 0.095, duration = success ? 0.19 : 0.42
        oscillator.type = success ? 'sine' : 'sawtooth'
        oscillator.frequency.setValueAtTime(frequency, start)
        if (!success) oscillator.frequency.exponentialRampToValueAtTime(68, start + duration)
        gain.gain.setValueAtTime(0.001, start); gain.gain.exponentialRampToValueAtTime(0.075, start + 0.015); gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
        oscillator.connect(gain).connect(ctx.destination); oscillator.start(start); oscillator.stop(start + duration)
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
      })
    } catch { /* Optional audio feedback. */ }
  }
  const profileQuery = useQuery({
    queryKey: key, enabled: !authLoading,
    queryFn: async () => {
      if (!userId) return loadGuest()
      const existing = await profiles.list({ where: { userId }, limit: 1 })
      if (existing[0]) return existing[0]
      try {
        await profiles.create({ id: userId, userId, coins: 550, partyHatOwned: false, capOwned: false, crownOwned: false, plushieOwned: false, bodyColor: '#fefefe', equippedCosmetic: 'none' })
      } catch (error) {
        const raced = await profiles.list({ where: { userId }, limit: 1 })
        if (raced[0]) return raced[0]
        throw error
      }
      const created = (await profiles.list({ where: { userId }, limit: 1 }))[0]
      if (!created) throw new Error('Could not load your inventory.')
      return created
    },
  })
  const profile = profileQuery.data
  const coins = profile ? Number(profile.coins) : 0
  const item = profile?.equippedCosmetic
  const equipped: Cosmetic = item === 'antenna' ? item : item && item !== 'plushie' && item in flags && profile?.[flags[item as keyof typeof flags]] ? item as Cosmetic : 'none'
  const plushieEquipped = !!profile?.plushieOwned && !!profile?.plushieEquipped
  const bodyColor = draftColor?.owner === owner ? draftColor.color : profile?.bodyColor ?? '#fefefe'

  function setBodyColor(color: string) {
    if (!profile || !/^#[0-9a-f]{6}$/i.test(color)) return
    setDraftColor({ owner, color })
    clearTimeout(colorTimer.current)
    const updated = { ...profile, bodyColor: color }
    if (!userId) {
      try { const current = loadGuest(); localStorage.setItem(SAVE_KEY, JSON.stringify({ ...current, bodyColor: color })); queryClient.setQueryData(key, updated) }
      catch { toast.error('Browser storage is unavailable; this color could not be saved.') }
      return
    }
    // Cache a color draft immediately so closing a tab during the debounce cannot lose it.
    try { localStorage.setItem(`ap3x-color-draft:${userId}`, color) }
    catch { /* Cloud save still works if browser storage is disabled. */ }
    colorTimer.current = setTimeout(() => {
      void profiles.update(profile.id, { bodyColor: color, updatedAt: new Date().toISOString() }).then(() => {
        try { if (localStorage.getItem(`ap3x-color-draft:${userId}`) === color) localStorage.removeItem(`ap3x-color-draft:${userId}`) } catch { /* Optional local cache. */ }
        void queryClient.invalidateQueries({ queryKey: key })
      }).catch(() => toast.error('Color saved on this browser; cloud sync failed.'))
    }, 250)
  }
  useEffect(() => {
    if (!userId || !profile?.id) return
    let saved: string | null = null
    try { saved = localStorage.getItem(`ap3x-color-draft:${userId}`) } catch { /* Optional local cache. */ }
    if (saved && /^#[0-9a-f]{6}$/i.test(saved)) {
      queueMicrotask(() => setDraftColor({ owner: userId, color: saved }))
      void profiles.update(profile.id, { bodyColor: saved }).then(() => {
        try { if (localStorage.getItem(`ap3x-color-draft:${userId}`) === saved) localStorage.removeItem(`ap3x-color-draft:${userId}`) } catch { /* Optional local cache. */ }
        void queryClient.invalidateQueries({ queryKey: ['player-cosmetics', userId] })
      }).catch(() => toast.error('Cloud color sync is unavailable.'))
    }
  }, [userId, profile?.id, queryClient])

  const inventoryMutation = useMutation({
    mutationFn: async (action: ShopAction) => {
      const current = userId ? (await profiles.list({ where: { userId }, limit: 1 }))[0] : loadGuest()
      if (!current) throw new Error('Your inventory is still loading.')
      const updated = { ...current, updatedAt: new Date().toISOString() }
      const purchase = action.startsWith('buy-')
      const cosmetic = (purchase ? action.slice(4) : action) as Cosmetic
      if (purchase && cosmetic in prices) {
        const name = cosmetic as keyof typeof prices
        if (current[flags[name]]) throw new Error('You already own this cosmetic.')
        if (Number(current.coins) < prices[name]) throw new InsufficientPoints(`You need ${prices[name]} DNA points for this cosmetic.`)
        updated.coins = Number(current.coins) - prices[name]; updated[flags[name]] = true
      } else {
        if (cosmetic in flags && !current[flags[cosmetic as keyof typeof flags]]) throw new Error('Buy this cosmetic before equipping it.')
        if (cosmetic === 'plushie') updated.plushieEquipped = !current.plushieEquipped
        else updated.equippedCosmetic = current.equippedCosmetic === cosmetic ? 'none' : cosmetic
      }
      if (userId) {
        // Only patch the relevant columns: a color change cannot overwrite a wallet purchase.
        await profiles.update(current.id, purchase ? { coins: updated.coins, partyHatOwned: updated.partyHatOwned, capOwned: updated.capOwned, crownOwned: updated.crownOwned, plushieOwned: updated.plushieOwned, updatedAt: updated.updatedAt } : action === 'plushie' ? { plushieEquipped: updated.plushieEquipped, updatedAt: updated.updatedAt } : { equippedCosmetic: updated.equippedCosmetic, updatedAt: updated.updatedAt })
        return (await profiles.list({ where: { userId }, limit: 1 }))[0]
      }
      localStorage.setItem(SAVE_KEY, JSON.stringify(updated))
      return loadGuest()
    },
    onSuccess: (updated, action) => {
      queryClient.setQueryData(key, updated)
      if (action.startsWith('buy-')) sound(true)
      toast.success(action.startsWith('buy-') ? 'Cosmetic purchased!' : updated?.equippedCosmetic === 'none' ? 'Cosmetic removed' : 'Cosmetic equipped')
    },
    onError: (error, action) => {
      if (error instanceof InsufficientPoints) {
        clearTimeout(flashTimer.current); setFailedAction(action)
        flashTimer.current = setTimeout(() => setFailedAction(null), 650); sound(false)
      }
      toast.error(error instanceof Error ? error.message : 'Could not save your inventory.')
    },
    onSettled: () => { pending.current = false },
  })
  function performInventoryAction(action: ShopAction) {
    if (pending.current) return
    try { audio.current ??= new AudioContext(); if (audio.current.state === 'suspended') void audio.current.resume().catch(() => {}) } catch { /* Optional sound. */ }
    if (!profile || authLoading) { toast.info('Your inventory is loading. Please try again.'); return }
    pending.current = true; inventoryMutation.mutate(action)
  }
  const beltMutation = useMutation({
    mutationFn: async (items: BeltItem[]) => {
      if (!profile || items.length !== 6 || items.some(item => item !== null && !isKnife(item))) throw new Error('Invalid belt inventory')
      if (pending.current) throw new Error('Inventory busy. Please try again.')
      pending.current = true
      try {
        const current = userId ? (await profiles.list({ where: { userId }, limit: 1 }))[0] : loadGuest()
        if (!current || current.id !== profile.id) throw new Error('Inventory unavailable')
        // Refuse a stale belt snapshot rather than overwriting a dispense or another tab's edit.
        if ((current.beltItems ?? '[null,null,null,null,null,null]') !== (profile.beltItems ?? '[null,null,null,null,null,null]')) throw new Error('Belt changed. Reopen your inventory and try again.')
        const patch = { beltItems: JSON.stringify(items), updatedAt: new Date().toISOString() }
        if (userId) await profiles.update(current.id, patch)
        else localStorage.setItem(SAVE_KEY, JSON.stringify({ ...current, ...patch }))
        // No fallible follow-up read after a committed write: that could incorrectly retry a drop.
        return { ...current, ...patch }
      } finally { pending.current = false }
    },
    onSuccess: updated => { queryClient.setQueryData(key, updated) },
    onError: () => { toast.error('Belt save failed. Please try again.'); void queryClient.invalidateQueries({ queryKey: key }) },
  })
  let beltItems: BeltItem[] = Array(6).fill(null)
  try {
    const parsed: unknown = JSON.parse(profile?.beltItems ?? '[]')
    if (Array.isArray(parsed) && parsed.length === 6) beltItems = parsed.map(item => isInventoryItem(item) ? item : null)
  } catch { /* Older saves have an empty belt. */ }
  // Serialize wallet writes with cosmetic purchases. A dispense saves wallet + belt in one row patch.
  async function walletChange(knife?: KnifeItem) {
    if (!profile || authLoading) throw new Error('Your inventory is loading.')
    if (pending.current) throw new Error('Inventory busy. Please try again.')
    pending.current = true
    try {
      const current = userId ? (await profiles.list({ where: { userId }, limit: 1 }))[0] : loadGuest()
      if (!current) throw new Error('Inventory unavailable.')
      const patch: Partial<PlayerCosmeticsRow> = { coins: Number(current.coins) + (knife ? -10 : 3), updatedAt: new Date().toISOString() }
      if (knife) {
        if (Number(current.coins) < 10) { sound(false); throw new Error('Insufficient DNA points · need 10') }
        const parsed: unknown = JSON.parse(current.beltItems ?? '[]')
        const items: BeltItem[] = Array.isArray(parsed) && parsed.length === 6 ? parsed.map(item => isInventoryItem(item) ? item : null) : Array(6).fill(null)
        const slot = items.indexOf(null)
        if (slot < 0) throw new Error('Belt full · no DNA deducted')
        items[slot] = knife; patch.beltItems = JSON.stringify(items)
      }
      if (userId) await profiles.update(current.id, patch)
      else localStorage.setItem(SAVE_KEY, JSON.stringify({ ...current, ...patch }))
      queryClient.setQueryData(key, { ...current, ...patch })
      sound(true)
    } finally { pending.current = false }
  }
  // Deduct DNA penalty upon suit destruction
  async function deductDna(amount = 10) {
    if (!profile || authLoading) return
    try {
      const current = userId ? (await profiles.list({ where: { userId }, limit: 1 }))[0] : loadGuest()
      if (!current) return
      const nextCoins = Math.max(0, Number(current.coins) - amount)
      const patch: Partial<PlayerCosmeticsRow> = { coins: nextCoins, updatedAt: new Date().toISOString() }
      if (userId) await profiles.update(current.id, patch)
      else localStorage.setItem(SAVE_KEY, JSON.stringify({ ...current, ...patch }))
      queryClient.setQueryData(key, { ...current, ...patch })
      sound(false)
    } catch {}
  }

  // Award DNA points from challenges or milestones
  async function addDna(amount: number) {
    if (authLoading) return
    try {
      const current = userId ? (await profiles.list({ where: { userId }, limit: 1 }))[0] : loadGuest()
      if (!current) return
      const nextCoins = Number(current.coins) + amount
      const patch: Partial<PlayerCosmeticsRow> = { coins: nextCoins, updatedAt: new Date().toISOString() }
      if (userId) await profiles.update(current.id, patch)
      else localStorage.setItem(SAVE_KEY, JSON.stringify({ ...current, ...patch }))
      queryClient.setQueryData(key, { ...current, ...patch })
      sound(true)
    } catch {}
  }

  // Rewards wait behind an in-flight purchase rather than being lost to its lock.
  async function rewardDefeat() {
    while (pending.current) await new Promise(resolve => setTimeout(resolve, 50))
    try { await walletChange(); toast.success('+3 DNA · training dummy defeated') }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Reward save failed') }
  }
  return { userId, authLoading, profileQuery, profile, coins, equipped, plushieEquipped, bodyColor, setBodyColor, inventoryMutation, performInventoryAction, failedAction, beltItems, saveBelt: beltMutation.mutateAsync, beltBusy: beltMutation.isPending, purchaseKnife: (knife: KnifeItem) => walletChange(knife), rewardDefeat, deductDna, addDna }
}
