import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { alarmKey, createAudio, TONES } from '../../src/lib/alarm'
import { DEFAULTS, SOUNDS } from '../../src/lib/settings'

it('alarm is keyed by local day and chosen minute, with no missed-minute catch-up', () => {
  const p = { ...DEFAULTS, alarmEnabled: true, alarmHour: 8, alarmMinute: 5 }
  const date = (day: number, m: number, s = 0) => new Date(2026, 11, day, 8, m, s)
  expect(alarmKey(date(5, 4), p)).toBeNull()
  expect(alarmKey(date(5, 5), p)).toEqual({ day: '2026-12-5', minute: 485 })
  expect(alarmKey(date(5, 5, 2), p)).toEqual(alarmKey(date(5, 5, 59), p))
  expect(alarmKey(date(5, 5), p)).not.toEqual(alarmKey(date(6, 5), p))
  expect(alarmKey(date(5, 6), p)).toBeNull()
  expect(alarmKey(date(5, 5), { ...p, alarmEnabled: false })).toBeNull()
})

it('alarm has three distinct, subsecond synthesized tone patterns', () => {
  expect(Object.keys(TONES)).toEqual([...SOUNDS])
  expect(new Set(Object.values(TONES).map(p => JSON.stringify(p))).size).toBe(3)
  for (const notes of Object.values(TONES)) for (const [offset, duration, frequency] of notes) {
    expect(offset + duration).toBeLessThan(1)
    expect(frequency).toBeGreaterThan(0)
  }
})

type FakeOscillator = OscillatorNode & { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }
type FakeGain = GainNode & { gain: GainNode['gain'] & {
  setValueAtTime: ReturnType<typeof vi.fn>; linearRampToValueAtTime: ReturnType<typeof vi.fn>
} }

class FakeAudioContext {
  static last: FakeAudioContext
  state: AudioContextState = 'suspended'
  onstatechange: (() => void) | null = null
  currentTime = 10
  destination = {} as AudioDestinationNode
  oscillators: FakeOscillator[] = []
  gains: FakeGain[] = []
  resume = vi.fn<() => Promise<void>>(() => { this.state = 'running'; return Promise.resolve() })
  close = vi.fn<() => Promise<void>>(() => { this.state = 'closed'; return Promise.resolve() })
  createOscillator = vi.fn(() => {
    const oscillator = {
      type: 'sine', frequency: { value: 0 }, onended: null,
      connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
    } as unknown as FakeOscillator
    this.oscillators.push(oscillator)
    return oscillator
  })
  createGain = vi.fn(() => {
    const gain = {
      gain: { value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
      connect: vi.fn(), disconnect: vi.fn(),
    } as unknown as FakeGain
    this.gains.push(gain)
    return gain
  })
  constructor() { FakeAudioContext.last = this }
}

beforeEach(() => vi.stubGlobal('AudioContext', FakeAudioContext))
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

it('shares activation, handles rejected resume, and clears its timeout', async () => {
  const audio = createAudio()
  const first = audio.activate()
  const second = audio.activate()
  await expect(first).resolves.toBe(true)
  await expect(second).resolves.toBe(true)
  expect(FakeAudioContext.last.resume).toHaveBeenCalledTimes(1)
  expect(audio.ready).toBe(true)
  await expect(audio.activate()).resolves.toBe(true)
  expect(FakeAudioContext.last.resume).toHaveBeenCalledTimes(1)

  FakeAudioContext.last.state = 'suspended'
  FakeAudioContext.last.resume.mockRejectedValueOnce(new Error('unlock denied'))
  await expect(audio.activate()).resolves.toBe(false)
  expect(audio.ready).toBe(false)
})

it('returns false when resume stays pending past the unlock timeout', async () => {
  vi.useFakeTimers()
  const audio = createAudio()
  FakeAudioContext.last.resume.mockReturnValueOnce(new Promise<void>(() => {}))
  const activation = audio.activate()
  await vi.advanceTimersByTimeAsync(1500)
  await expect(activation).resolves.toBe(false)
  expect(vi.getTimerCount()).toBe(0)
})

it('reports a late resume and later suspension, then detaches on close', async () => {
  vi.useFakeTimers()
  const ready = vi.fn()
  const audio = createAudio(ready)
  const context = FakeAudioContext.last
  let resume!: () => void
  context.resume.mockReturnValueOnce(new Promise<void>(done => { resume = done }))
  const activation = audio.activate()
  await vi.advanceTimersByTimeAsync(1500)
  await expect(activation).resolves.toBe(false)
  expect(audio.ready).toBe(false)
  context.state = 'running'
  context.onstatechange?.()
  resume()
  expect(audio.ready).toBe(true)
  expect(ready).toHaveBeenLastCalledWith(true)
  context.state = 'suspended'
  context.onstatechange?.()
  expect(ready).toHaveBeenLastCalledWith(false)
  audio.close()
  expect(context.onstatechange).toBeNull()
})

it('replay stops and disconnects old voices; stop is idempotent', async () => {
  const audio = createAudio()
  await audio.activate()
  audio.play('Simple Beep')
  const first = FakeAudioContext.last.oscillators[0]
  expect(first.frequency.value).toBe(880)
  expect(first.start).toHaveBeenCalledWith(10.015)
  expect(first.stop.mock.calls[0]?.[0]).toBeCloseTo(10.335)

  audio.play('Staccato')
  expect(first.stop).toHaveBeenLastCalledWith()
  expect(first.disconnect).toHaveBeenCalledTimes(1)
  expect(FakeAudioContext.last.oscillators.slice(1).map(osc => osc.frequency.value)).toEqual([1046, 1046, 1318])
  const active = FakeAudioContext.last.oscillators.slice(1)
  audio.stop()
  for (const oscillator of active) {
    expect(oscillator.stop).toHaveBeenLastCalledWith()
    expect(oscillator.disconnect).toHaveBeenCalledTimes(1)
  }
  audio.stop()
  for (const oscillator of active) expect(oscillator.stop).toHaveBeenCalledTimes(2)
})

it('cleans voices after natural end and closes without leaking a rejection', async () => {
  const audio = createAudio()
  await audio.activate()
  audio.play('Pulsar')
  const oscillator = FakeAudioContext.last.oscillators[0]
  const onended = oscillator.onended as (() => void) | null
  onended?.()
  expect(oscillator.disconnect).toHaveBeenCalledTimes(1)
  audio.stop()
  expect(oscillator.stop).toHaveBeenCalledTimes(1)

  audio.play('Simple Beep')
  const active = FakeAudioContext.last.oscillators[3]
  FakeAudioContext.last.close.mockRejectedValueOnce(new Error('close failed'))
  audio.close()
  expect(audio.ready).toBe(false)
  expect(active.stop).toHaveBeenLastCalledWith()
  expect(active.disconnect).toHaveBeenCalledTimes(1)
  audio.play('Simple Beep')
  expect(FakeAudioContext.last.oscillators).toHaveLength(4)
  expect(FakeAudioContext.last.close).toHaveBeenCalledTimes(1)
})

it('stops already-created voices if scheduling a pattern fails partway through', async () => {
  const audio = createAudio()
  await audio.activate()
  FakeAudioContext.last.oscillators = []
  FakeAudioContext.last.createOscillator.mockImplementation(() => {
    const oscillator = {
      type: 'sine', frequency: { value: 0 }, onended: null,
      connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
    } as unknown as FakeOscillator
    FakeAudioContext.last.oscillators.push(oscillator)
    if (FakeAudioContext.last.oscillators.length === 2) oscillator.start.mockImplementation(() => { throw new Error('start failed') })
    return oscillator
  })
  expect(() => audio.play('Staccato')).toThrow('start failed')
  expect(FakeAudioContext.last.oscillators).toHaveLength(2)
  for (const oscillator of FakeAudioContext.last.oscillators) {
    expect(oscillator.stop).toHaveBeenLastCalledWith()
    expect(oscillator.disconnect).toHaveBeenCalledTimes(1)
  }
})
