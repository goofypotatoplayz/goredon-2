let uiAudio: AudioContext | null = null
let lastClick = 0
export function uiClick() {
  if (performance.now() - lastClick < 90) return
  lastClick = performance.now()
  try {
    const audio = uiAudio ?? (uiAudio = new AudioContext())
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
    const oscillator = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime
    oscillator.frequency.setValueAtTime(880, now); oscillator.frequency.exponentialRampToValueAtTime(570, now + 0.055)
    gain.gain.setValueAtTime(0.014, now); gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065)
    oscillator.connect(gain).connect(audio.destination); oscillator.start(); oscillator.stop(now + 0.07)
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
  } catch { /* Optional feedback. */ }
}
