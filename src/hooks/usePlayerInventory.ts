import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { blink } from '@/blink/client'
import { getAudio, speakers } from '@/lib/audioOutput'
import type { PlayerCosmeticsRow } from '@/lib/db-types'
import { applyShopAction, InsufficientPoints, isWorn, ownedBy, wornClothes, wornGear, wornHat, type SavedProfile, type ShopAction, type WearableId } from '@/lib/cosmetics'
import { payFor } from '@/lib/curses'
import { isChallengeRewardClaimable, isImpossibleBeaten, markChallengeBeaten, type ChallengeDifficulty, type ChallengeReward } from '@/lib/dailyReset'
import { isShopGun } from '@/lib/guns'
import { isInventoryItem, type BeltItem, type InventoryItem } from '@/lib/knives'
import { BEASTS, beastOpen, readBeast, type Beast } from '@/lib/beasts'
import { mod } from '@/lib/mod'
import { isOwning, onTheHouse, owner as theOwner } from '@/lib/owner'
import { beastOf, buyLevels, earnedBy, levelOf, opensBetween, priceOf, rankOf, TOP_LEVEL } from '@/lib/levels'

const profiles = blink.db.table<PlayerCosmeticsRow>('player_cosmetics')
const SAVE_KEY = 'ap3x-guest-save-v1'
/** The account table has no room for the newer cosmetics, so for signed-in players those stay in this browser. */
const wardrobeKey = (userId: string) => `ap3x-wardrobe:${userId}`
const freshGuest = (): SavedProfile => ({ id: 'guest', userId: 'guest', coins: 550, bodyColor: '#fefefe', partyHatOwned: false, capOwned: false, crownOwned: false, plushieOwned: false, plushieEquipped: false, equippedCosmetic: 'none', beltItems: '[null,null,null,null,null,null]', wardrobe: [], equippedClothes: 'none', equippedGear: [], level: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
function loadGuest(): SavedProfile {
  const text = localStorage.getItem(SAVE_KEY)
  if (!text) { const initial = freshGuest(); localStorage.setItem(SAVE_KEY, JSON.stringify(initial)); return initial }
  const saved = JSON.parse(text) as SavedProfile
  if (!Number.isFinite(Number(saved.coins)) || Number(saved.coins) < 0) throw new Error('Your browser save could not be read. It has not been reset.')
  return { ...freshGuest(), level: undefined, ...saved, wardrobe: Array.isArray(saved.wardrobe) ? saved.wardrobe : [], equippedGear: Array.isArray(saved.equippedGear) ? saved.equippedGear : [], id: 'guest', userId: 'guest' }
}
type Kept = Pick<SavedProfile, 'wardrobe' | 'equippedClothes' | 'equippedGear' | 'earned' | 'monster' | 'level' | 'survived' | 'rotted'>
function loadWardrobe(userId: string): Kept {
  try {
    const saved = JSON.parse(localStorage.getItem(wardrobeKey(userId)) ?? '{}') as SavedProfile
    return { wardrobe: Array.isArray(saved.wardrobe) ? saved.wardrobe : [], equippedClothes: saved.equippedClothes, equippedGear: Array.isArray(saved.equippedGear) ? saved.equippedGear : [], earned: Number(saved.earned) || 0, monster: saved.monster, level: Number(saved.level) || undefined, survived: saved.survived === true, rotted: saved.rotted === true }
  } catch { return { wardrobe: [] } }
}
const saveWardrobe = (userId: string, { wardrobe, equippedClothes, equippedGear, earned, monster, level, survived, rotted }: Kept) =>
  localStorage.setItem(wardrobeKey(userId), JSON.stringify({ wardrobe, equippedClothes, equippedGear, earned, monster, level, survived, rotted }))
/** Every load works out what has been won so far, so a save from before levels were bought keeps whichever one it had got to */
const counted = (save: SavedProfile): SavedProfile => ({ ...save, earned: earnedBy(save), level: levelOf(save) })
async function loadSave(userId: string | null): Promise<SavedProfile | undefined> {
  if (!userId) return counted(loadGuest())
  const row = (await profiles.list({ where: { userId }, limit: 1 }))[0]
  return row && counted({ ...row, ...loadWardrobe(userId) })
}

/** Guests save on this browser only. Signed-in accounts keep the existing owner-scoped cloud inventory. */
export function usePlayerInventory() {
  const [userId, setUserId] = useState<string | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [failedAction, setFailedAction] = useState<ShopAction | null>(null)
  const [draftColor, setDraftColor] = useState<{ owner: string; color: string } | null>(null)
  const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const colorTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pending = useRef(false)
  const queryClient = useQueryClient()
  const owner = userId ?? 'guest'
  const key = ['player-cosmetics', owner]
  useEffect(() => blink.auth.onAuthStateChanged(state => {
    setUserId(state.user?.id ?? null)
    if (!state.isLoading) setAuthLoading(false)
  }), [])
  useEffect(() => () => { clearTimeout(flashTimer.current) }, [])

  function sound(success: boolean) {
    try {
      const ctx = getAudio()
      if (!ctx) return
      const now = ctx.currentTime
      ;(success ? [150, 96] : [135]).forEach((frequency, index) => {
        const oscillator = ctx.createOscillator(), gain = ctx.createGain()
        const start = now + index * 0.095, duration = success ? 0.1 : 0.42
        oscillator.type = success ? 'triangle' : 'sawtooth'
        oscillator.frequency.setValueAtTime(frequency, start)
        oscillator.frequency.exponentialRampToValueAtTime(success ? 52 : 68, start + duration)
        gain.gain.setValueAtTime(0.001, start); gain.gain.exponentialRampToValueAtTime(0.075, start + 0.015); gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
        oscillator.connect(gain).connect(speakers(ctx)); oscillator.start(start); oscillator.stop(start + duration)
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
      })
    } catch { /* Optional audio feedback. */ }
  }
  const profileQuery = useQuery({
    queryKey: key, enabled: !authLoading,
    queryFn: async () => {
      const existing = await loadSave(userId)
      if (existing || !userId) return existing
      try {
        await profiles.create({ id: userId, userId, coins: 550, partyHatOwned: false, capOwned: false, crownOwned: false, plushieOwned: false, bodyColor: '#fefefe', equippedCosmetic: 'none' })
      } catch (error) {
        const raced = await loadSave(userId)
        if (raced) return raced
        throw error
      }
      const created = await loadSave(userId)
      if (!created) throw new Error('Your save would not open.')
      return created
    },
  })
  const profile = profileQuery.data
  const owning = useSyncExternalStore(theOwner.subscribe, isOwning, () => false), coins = !profile ? 0 : owning ? Infinity : Number(profile.coins)
  const hornsWon = isImpossibleBeaten(), moderating = useSyncExternalStore(mod.subscribe, () => mod.get().on, () => false)
  const owned = ownedBy(profile, hornsWon, moderating, owning)
  const equipped = wornHat(profile, hornsWon, moderating, owning)
  const outfit = wornClothes(profile)
  const gear = wornGear(profile)
  const plushieEquipped = !!profile?.plushieOwned && !!profile?.plushieEquipped
  // Every Monster is the owner's, however far they really got
  const rank = rankOf(owning ? TOP_LEVEL : levelOf(profile), coins), beast = owning ? readBeast(profile?.monster) : beastOf(profile)
  const bodyColor = draftColor?.owner === owner ? draftColor.color : profile?.bodyColor ?? '#fefefe'

  function setBodyColor(color: string) {
    if (!profile || !/^#[0-9a-f]{6}$/i.test(color)) return
    setDraftColor({ owner, color })
    clearTimeout(colorTimer.current)
    const updated = { ...profile, bodyColor: color }
    if (!userId) {
      try { const current = loadGuest(); localStorage.setItem(SAVE_KEY, JSON.stringify({ ...current, bodyColor: color })); queryClient.setQueryData(key, updated) }
      catch { toast.error('This browser will not let me save. The paint lasts until you leave.') }
      return
    }
    // Cache a color draft immediately so closing a tab during the debounce cannot lose it.
    try { localStorage.setItem(`ap3x-color-draft:${userId}`, color) }
    catch { /* Cloud save still works if browser storage is disabled. */ }
    colorTimer.current = setTimeout(() => {
      void profiles.update(profile.id, { bodyColor: color, updatedAt: new Date().toISOString() }).then(() => {
        try { if (localStorage.getItem(`ap3x-color-draft:${userId}`) === color) localStorage.removeItem(`ap3x-color-draft:${userId}`) } catch { /* Optional local cache. */ }
        void queryClient.invalidateQueries({ queryKey: key })
      }).catch(() => toast.error('Paint saved here, but not to your account.'))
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
      }).catch(() => toast.error('Paint saved here, but not to your account.'))
    }
  }, [userId, profile?.id, queryClient])

  const inventoryMutation = useMutation({
    mutationFn: async (action: ShopAction) => {
      const current = await loadSave(userId)
      if (!current) throw new Error('Still finding your things.')
      const updated = { ...onTheHouse(current, save => applyShopAction(save, action, isImpossibleBeaten(), mod.get().on, isOwning())), updatedAt: new Date().toISOString() }
      if (!userId) {
        localStorage.setItem(SAVE_KEY, JSON.stringify(updated))
        return updated
      }
      const { coins, partyHatOwned, capOwned, crownOwned, plushieOwned, plushieEquipped, equippedCosmetic, updatedAt } = updated
      saveWardrobe(userId, updated)
      try {
        // Only patch the relevant columns: a color change cannot overwrite a wallet purchase.
        await profiles.update(current.id, action.startsWith('buy-') ? { coins, partyHatOwned, capOwned, crownOwned, plushieOwned, updatedAt } : { plushieEquipped, equippedCosmetic, updatedAt })
      } catch (error) {
        saveWardrobe(userId, current) // Nothing was paid, so nothing was bought
        throw error
      }
      return updated
    },
    onSuccess: (updated, action) => {
      queryClient.setQueryData(key, updated)
      if (action.startsWith('buy-')) { sound(true); toast.success('Sold', { description: 'Yours for good. It is on your pegs, under Wear.' }) }
      else toast.success(isWorn(action as WearableId, { hat: wornHat(updated, isImpossibleBeaten(), mod.get().on, isOwning()), clothes: wornClothes(updated), plushie: !!updated.plushieEquipped, gear: wornGear(updated) }) ? 'On' : 'Off')
    },
    onError: (error, action) => {
      if (error instanceof InsufficientPoints) {
        clearTimeout(flashTimer.current); setFailedAction(action)
        flashTimer.current = setTimeout(() => setFailedAction(null), 650); sound(false)
      }
      toast.error(error instanceof Error ? error.message : 'That did not save. Try again.')
    },
    onSettled: () => { pending.current = false },
  })
  function performInventoryAction(action: ShopAction) {
    if (pending.current) return
    getAudio()
    if (!profile || authLoading) { toast.info('Still finding your things. Try again in a second.'); return }
    pending.current = true; inventoryMutation.mutate(action)
  }
  const beltMutation = useMutation({
    mutationFn: async (items: BeltItem[]) => {
      if (!profile || items.length !== 6 || items.some(item => item !== null && !isInventoryItem(item))) throw new Error('Invalid belt inventory')
      if (pending.current) throw new Error('One thing at a time. Try again.')
      pending.current = true
      try {
        const current = await loadSave(userId)
        if (!current || current.id !== profile.id) throw new Error('Your save would not open.')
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
    onError: () => { toast.error('Your belt did not save. Try again.'); void queryClient.invalidateQueries({ queryKey: key }) },
  })
  let beltItems: BeltItem[] = Array(6).fill(null)
  try {
    const parsed: unknown = JSON.parse(profile?.beltItems ?? '[]')
    if (Array.isArray(parsed) && parsed.length === 6) beltItems = parsed.map(item => isInventoryItem(item) ? item : null)
  } catch { /* Older saves have an empty belt. */ }
  /** Puts winnings in the bank and on the tally */
  async function bank(current: SavedProfile, patch: Partial<PlayerCosmeticsRow>, won: number) {
    const before = earnedBy(current), earned = before + Math.max(0, won), updated: SavedProfile = { ...current, ...patch, earned }
    if (userId) { await profiles.update(current.id, patch); try { saveWardrobe(userId, updated) } catch { /* The DNA is safe. The tally is worked out again from it next time. */ } }
    else localStorage.setItem(SAVE_KEY, JSON.stringify(updated))
    queryClient.setQueryData(key, updated)
  }
  /** Buys the next level, or several */
  async function levelUp(many: number) {
    if (!profile || authLoading) { toast.info('Still finding your things. Try again in a second.'); return }
    if (pending.current) return
    if (isOwning()) { toast('There is nothing above you.', { description: 'Every Monster is already yours.' }); return }
    pending.current = true
    try {
      const current = await loadSave(userId)
      if (!current) throw new Error('Your save would not open.')
      const from = levelOf(current), updated: SavedProfile = { ...buyLevels(current, many), updatedAt: new Date().toISOString() }, to = levelOf(updated), opened = opensBetween(from, to)
      if (userId) {
        saveWardrobe(userId, updated)
        try { await profiles.update(current.id, { coins: updated.coins, updatedAt: updated.updatedAt }) } catch (error) { saveWardrobe(userId, current); throw error }
      } else localStorage.setItem(SAVE_KEY, JSON.stringify(updated))
      queryClient.setQueryData(key, updated); sound(true)
      toast.success(`Level ${to}`, { description: opened.length ? `${opened.map(b => b.name).join(' and ')} is yours. Put it on under Wear, Monster.` : priceOf(to) ? `The next one is ${priceOf(to)} DNA.` : 'As far as it goes.' })
    } catch (error) { sound(false); toast.error(error instanceof Error ? error.message : 'That did not save. Try again.') }
    finally { pending.current = false }
  }
  /** They were still standing when the clock ran out, or out on the ship for long enough. The first time that happens they get to keep what it did to them. */
  async function win(flag: 'survived' | 'rotted', name: string, description: string) {
    while (pending.current) await new Promise(resolve => setTimeout(resolve, 50))
    pending.current = true
    try {
      const current = await loadSave(userId)
      if (!current || current[flag]) return
      const updated: SavedProfile = { ...current, [flag]: true }
      if (userId) saveWardrobe(userId, updated); else localStorage.setItem(SAVE_KEY, JSON.stringify(updated))
      queryClient.setQueryData(key, updated)
      setTimeout(() => toast.success(name, { description, duration: 7000 }), 900)
    } catch { toast.error('You lived, but this browser will not let me save it.') }
    finally { pending.current = false }
  }
  const survive = () => win('survived', 'BTM survivor is yours', 'Half a face and one good arm. It is on your pegs, under Wear.')
  const rot = () => win('rotted', 'Rot is yours', 'Five minutes out there, and it got into you. It is on your pegs, under Wear. It is free. Nobody would pay for it.')
  /** Which Monster to turn into. Refuses one that has not been reached. */
  async function chooseBeast(id: Beast) {
    if (!profile || authLoading) { toast.info('Still finding your things. Try again in a second.'); return }
    if (!beastOpen(id, rank.level)) { sound(false); toast.error(`${BEASTS[id].name} opens at level ${BEASTS[id].level}`, { description: `You are level ${rank.level}. Buy your way up with DNA.` }); return }
    if (beast === id) return
    while (pending.current) await new Promise(resolve => setTimeout(resolve, 50))
    pending.current = true
    try {
      const current = await loadSave(userId)
      if (!current) throw new Error('Your save would not open.')
      const updated: SavedProfile = { ...current, monster: id }
      if (userId) saveWardrobe(userId, updated); else localStorage.setItem(SAVE_KEY, JSON.stringify(updated))
      queryClient.setQueryData(key, updated)
      toast.success(`${BEASTS[id].name} it is`, { description: 'If you are drawn, that is what you turn into.' })
    } catch (error) { toast.error(error instanceof Error ? error.message : 'That did not save. Try again.') }
    finally { pending.current = false }
  }
  // Serialize wallet writes with cosmetic purchases. A dispense saves wallet + belt in one row patch.
  async function walletChange(bought?: { item: InventoryItem; price: number }, won = 3) {
    if (!profile || authLoading) throw new Error('Still finding your things.')
    if (pending.current) throw new Error('One thing at a time. Try again.')
    pending.current = true
    try {
      const current = await loadSave(userId)
      if (!current) throw new Error('Your save would not open.')
      const patch: Partial<PlayerCosmeticsRow> = { coins: Number(current.coins) + (bought ? isOwning() ? 0 : -bought.price : won), updatedAt: new Date().toISOString() }
      if (bought) {
        if (!isOwning() && Number(current.coins) < bought.price) { sound(false); throw new Error(`Not enough DNA. It costs ${bought.price}`) }
        const parsed: unknown = JSON.parse(current.beltItems ?? '[]')
        const items: BeltItem[] = Array.isArray(parsed) && parsed.length === 6 ? parsed.map(item => isInventoryItem(item) ? item : null) : Array(6).fill(null)
        const slot = items.indexOf(null)
        if (slot < 0) throw new Error('No loop free on your belt. Kept your DNA')
        items[slot] = bought.item; patch.beltItems = JSON.stringify(items)
      }
      // One of the shop's is paid for once, however many times it gets left on a floor
      const kept: SavedProfile = bought && isShopGun(bought.item) && !current.wardrobe?.includes(bought.item) ? { ...current, wardrobe: [...(current.wardrobe ?? []), bought.item] } : current
      await bank(kept, patch, bought ? 0 : won)
      sound(true)
    } finally { pending.current = false }
  }
  /** Pays out a finished course, `times` over if it was cursed, and once a day however it was. Throws when the save fails, leaving the reward unclaimed so it can be tried again. */
  async function rewardChallenge(difficulty: ChallengeDifficulty, times = 1): Promise<ChallengeReward> {
    if (authLoading) throw new Error('Your save is still loading. Press the button again.')
    while (pending.current) await new Promise(resolve => setTimeout(resolve, 50))
    pending.current = true
    try {
      const reward = { dna: isChallengeRewardClaimable(difficulty) ? payFor(difficulty, times) : 0, unlocked: difficulty === 'impossible' && !isImpossibleBeaten() }
      if (reward.dna) {
        const current = await loadSave(userId)
        if (!current) throw new Error('Your save could not be loaded. Press the button again.')
        const patch: Partial<PlayerCosmeticsRow> = { coins: Number(current.coins) + reward.dna, updatedAt: new Date().toISOString() }
        await bank(current, patch, reward.dna)
      }
      markChallengeBeaten(difficulty)
      sound(true)
      return reward
    } finally { pending.current = false }
  }

  // Rewards wait behind an in-flight purchase rather than being lost to its lock.
  async function rewardDefeat() {
    while (pending.current) await new Promise(resolve => setTimeout(resolve, 50))
    try { await walletChange(); toast.success('3 DNA off the dummy') }
    catch (error) { toast.error(error instanceof Error ? error.message : 'That DNA did not save') }
  }
  /** DNA won in a fight. Waits its turn like the other rewards. */
  async function earn(dna: number, why: string, quiet = false) {
    while (pending.current) await new Promise(resolve => setTimeout(resolve, 50))
    try { await walletChange(undefined, dna); if (!quiet) toast.success(`${dna} DNA ${why}`) }
    catch (error) { toast.error(error instanceof Error ? error.message : 'That DNA did not save') }
  }
  /** DNA going into a box for somebody, or coming out of one. Nobody has earned it again, so none of it goes on the tally. */
  async function post(dna: number) {
    while (pending.current) await new Promise(resolve => setTimeout(resolve, 50))
    pending.current = true
    try {
      const current = await loadSave(userId)
      if (!current) throw new Error('Your save would not open.')
      const coins = Number(current.coins) + (dna < 0 && isOwning() ? 0 : dna)
      if (coins < 0) throw new Error('Not enough DNA.')
      await bank(current, { coins, updatedAt: new Date().toISOString() }, 0)
    } finally { pending.current = false }
  }
  return { rank, levelUp, survive, rot, post, beast, chooseBeast, earn, userId, authLoading, profileQuery, profile, coins, owned, equipped, outfit, gear, plushieEquipped, bodyColor, setBodyColor, inventoryMutation, performInventoryAction, failedAction, beltItems, saveBelt: beltMutation.mutateAsync, beltBusy: beltMutation.isPending, guns: new Set((profile?.wardrobe ?? []).filter(isShopGun)) as ReadonlySet<string>, purchaseItem: (item: InventoryItem, price: number) => walletChange({ item, price }), rewardDefeat, rewardChallenge }
}
