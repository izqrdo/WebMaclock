import type { Settings, Sound } from './settings'

type Note = readonly [offset: number, duration: number, frequency: number]
export const TONES: Record<Sound, readonly Note[]> = {
  'Simple Beep': [[0, 0.32, 880]],
  Staccato: [[0, 0.09, 1046], [0.13, 0.09, 1046], [0.26, 0.12, 1318]],
  Pulsar: [[0, 0.14, 440], [0.17, 0.14, 660], [0.34, 0.18, 880]],
}

export function alarmKey(now: Date, settings: Pick<Settings, 'alarmEnabled' | 'alarmHour' | 'alarmMinute'>) {
  if (!settings.alarmEnabled || now.getHours() !== settings.alarmHour || now.getMinutes() !== settings.alarmMinute) return null
  return {
    day: `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`,
    minute: settings.alarmHour * 60 + settings.alarmMinute,
  }
}

export function createAudio(onReadyChange?: (ready: boolean) => void) {
  const context = new AudioContext()
  type Voice = { oscillator: OscillatorNode; gain: GainNode | null; stopped: boolean }
  const voices = new Set<Voice>()
  let closed = false
  let activation: Promise<boolean> | undefined
  if (onReadyChange) context.onstatechange = () => onReadyChange(!closed && context.state === 'running')

  function dispose(voice: Voice) {
    if (!voices.delete(voice)) return
    voice.oscillator.onended = null
    try { voice.oscillator.disconnect() } catch { /* Already disconnected. */ }
    try { voice.gain?.disconnect() } catch { /* Already disconnected. */ }
  }

  function stop() {
    for (const voice of [...voices]) {
      if (!voice.stopped) {
        voice.stopped = true
        try { voice.oscillator.stop() } catch { /* It may not have started. */ }
      }
      dispose(voice)
    }
  }

  return {
    get ready() { return !closed && context.state === 'running' },
    activate() {
      if (closed) return Promise.resolve(false)
      if (context.state === 'running') return Promise.resolve(true)
      if (activation) return activation
      activation = (async () => {
        let timer: ReturnType<typeof setTimeout> | undefined
        try {
          return await Promise.race([
            context.resume().then(() => !closed && context.state === 'running', () => false),
            new Promise<false>(resolve => { timer = setTimeout(() => resolve(false), 1500) }),
          ])
        } catch { return false }
        finally {
          if (timer !== undefined) clearTimeout(timer)
          activation = undefined
        }
      })()
      return activation
    },
    play(sound: Sound) {
      if (closed || context.state !== 'running') return
      stop()
      const now = context.currentTime + 0.015
      try {
        for (const [offset, duration, hertz] of TONES[sound]) {
          const oscillator = context.createOscillator()
          const voice: Voice = { oscillator, gain: null, stopped: false }
          voices.add(voice)
          oscillator.onended = () => dispose(voice)
          const gain = context.createGain()
          voice.gain = gain
          const start = now + offset, end = start + duration
          oscillator.type = 'triangle'
          oscillator.frequency.value = hertz
          gain.gain.setValueAtTime(0, start)
          gain.gain.linearRampToValueAtTime(0.18, start + 0.015)
          gain.gain.linearRampToValueAtTime(0, end)
          oscillator.connect(gain)
          gain.connect(context.destination)
          oscillator.start(start)
          oscillator.stop(end)
        }
      } catch (error) {
        stop()
        throw error
      }
    },
    stop,
    close() {
      if (closed) return
      closed = true
      context.onstatechange = null
      stop()
      void context.close().catch(() => null)
    },
  }
}
