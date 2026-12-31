import { getAudio, speakers } from './audioOutput'
import { buzz } from './haptics'
import { FEEL } from './tuning'

let snap: AudioBuffer | null = null
let lastClick = 0

/** A crisp mechanical click: a tiny snap of noise with a short, low knock under it. */
export function uiClick() {
  if (performance.now() - lastClick < 60) return
  lastClick = performance.now()
  buzz('both', FEEL.haptics.tap, 18)
  try {
    const audio = getAudio()
    if (!audio) return
    const now = audio.currentTime
    if (!snap) {
      snap = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.02), audio.sampleRate)
      const data = snap.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 6
    }
    // The button goes down, then springs back a little softer and higher
    ;[{ at: 0, volume: 0.32, tone: 2600 }, { at: 0.055, volume: 0.15, tone: 3900 }].forEach(({ at, volume, tone }) => {
      const noise = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain()
      noise.buffer = snap
      filter.type = 'bandpass'; filter.frequency.value = tone; filter.Q.value = 0.9
      gain.gain.setValueAtTime(0, now + at); gain.gain.linearRampToValueAtTime(volume, now + at + 0.0015)
      noise.connect(filter).connect(gain).connect(speakers(audio))
      noise.start(now + at)
      noise.onended = () => { noise.disconnect(); filter.disconnect(); gain.disconnect() }
    })
    const knock = audio.createOscillator(), body = audio.createGain()
    knock.type = 'triangle'
    knock.frequency.setValueAtTime(420, now); knock.frequency.exponentialRampToValueAtTime(150, now + 0.03)
    body.gain.setValueAtTime(0.0001, now); body.gain.exponentialRampToValueAtTime(0.1, now + 0.003); body.gain.exponentialRampToValueAtTime(0.0001, now + 0.04)
    knock.connect(body).connect(speakers(audio))
    knock.start(now); knock.stop(now + 0.045)
    knock.onended = () => { knock.disconnect(); body.disconnect() }
  } catch { /* Optional feedback. */ }
}
