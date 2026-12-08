import { afterEach, expect, it, vi } from 'vitest'
import { fahrenheit, formatTemperature, parseWeather, watchWeather } from '../../src/lib/weather'
import type { Place } from '../../src/lib/zip'
const place: Place = { label: 'San Juan, PR', lat: 18.4663, lon: -66.1057 }
const payload = (value: unknown, unit = '°F') => ({ current: { temperature_2m: value }, current_units: { temperature_2m: unit } })
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

it('weather keeps raw Fahrenheit precision and rejects bad readings', () => {
  expect(fahrenheit(payload(80.5))).toBe(80.5)
  for (const input of [null, payload(null), payload('80'), payload(141), payload(20, '°C')]) expect(fahrenheit(input)).toBeNull()
})

it('weather formats whole degrees without double rounding or negative zero', () => {
  expect(formatTemperature(80.5, 'fahrenheit')).toBe('81°F')
  expect(formatTemperature(-1.5, 'fahrenheit')).toBe('-2°F')
  expect(formatTemperature(-0.1, 'fahrenheit')).toBe('0°F')
  expect(formatTemperature(32.8, 'celsius')).toBe('0°C')
  expect(formatTemperature(31.9, 'celsius')).toBe('0°C')
  expect(formatTemperature(31.1, 'celsius')).toBe('-1°C')
  expect(formatTemperature(32.9, 'celsius')).toBe('1°C')
})

it('weather refreshes in 15 min, retries in 60 s, and expires the good sample after an hour', async () => {
  vi.useFakeTimers()
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json(payload(80.5))).mockRejectedValue(Error('offline'))
  vi.stubGlobal('fetch', fetcher)
  const render = vi.fn()
  const stop = watchWeather(place, render)
  try {
    await vi.advanceTimersByTimeAsync(0)
    expect(render).toHaveBeenLastCalledWith(80.5)
    const request = new URL(String(fetcher.mock.calls[0][0]))
    expect(request.searchParams.get('latitude')).toBe('18.4663')
    expect(request.searchParams.get('longitude')).toBe('-66.1057')
    expect(request.searchParams.get('temperature_unit')).toBe('fahrenheit')
    expect(request.searchParams.has('zip')).toBe(false)
    await vi.advanceTimersByTimeAsync(899999)
    expect(fetcher).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(fetcher).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(60000)
    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(render).toHaveBeenLastCalledWith(80.5)
    await vi.advanceTimersByTimeAsync(3600000 - 960000)
    expect(render).toHaveBeenLastCalledWith(null)
  } finally { stop() }
})

it('weather aborts an in-flight read and ignores stale resolutions after stop', async () => {
  let signal: AbortSignal | undefined
  let resolve!: (value: Response) => void
  vi.stubGlobal('fetch', vi.fn((_url: string, options: RequestInit) => {
    signal = options.signal ?? undefined
    return new Promise<Response>(done => { resolve = done })
  }))
  const render = vi.fn()
  const stop = watchWeather(place, render)
  stop()
  expect(signal?.aborted).toBe(true)
  resolve(Response.json(payload(85)))
  await new Promise(done => setTimeout(done, 0))
  expect(render).not.toHaveBeenCalled()
})

const wttr = (temp_F: unknown, weatherCode: unknown = '113', cloudcover: unknown = '0', windspeedMiles: unknown = '0') =>
  ({ current_condition: [{ temp_F, weatherCode, cloudcover, windspeedMiles }] })

it('reads current wttr Fahrenheit without rounding or coercing invalid values', () => {
  expect(parseWeather(wttr('80.5'))).toEqual({ fahrenheit: 80.5, condition: 'sunny' })
  expect(parseWeather(wttr(-130))).toEqual({ fahrenheit: -130, condition: 'sunny' })
  expect(parseWeather(wttr('140'))?.fahrenheit).toBe(140)
  for (const bad of ['', ' ', '0x20', '1e2', false, null, [], Infinity, '141', '-131']) {
    expect(parseWeather(wttr(bad))).toBeNull()
  }
  for (const bad of [null, {}, { current_condition: [] }, { current_condition: [null] }, { current_condition: { temp_F: '80' } }]) {
    expect(parseWeather(bad)).toBeNull()
  }
  expect(parseWeather({ current_condition: [{ temp_F: '82' }], weather: [{ weatherCode: '113' }] }))
    .toEqual({ fahrenheit: 82, condition: null })
})

it('maps weather codes with predictable cloud, wind and unknown precedence', () => {
  const cases = [
    [113, '0', '24', 'sunny'], ['116', '49', '0', 'partly-sunny'], ['116', '50', '0', 'partly-cloudy'],
    ['116', '', '0', 'partly-cloudy'], ['116', '-1', '0', 'partly-cloudy'], ['116', '101', '0', 'partly-cloudy'],
    ['119', '30', '0', 'partly-cloudy'], ['122', '100', '0', 'partly-cloudy'], ['113', '0', '25', 'windy'],
    ['119', '80', '30', 'windy'], ['113', '0', '-1', 'sunny'], ['113', '0', '251', 'sunny'],
    ['176', '80', '30', 'rainy'], ['386', '80', '30', 'rainy'], ['260', '100', '30', 'foggy'],
    ['143', '100', '0', 'foggy'], ['371', '100', '35', 'snow'], ['317', '100', '30', 'snow'],
    ['230', '100', '60', 'snow'], ['999', '0', '60', null], ['113 Clear', '0', '30', null],
  ] as const
  for (const [code, cloud, wind, expected] of cases) {
    expect(parseWeather(wttr('80', code, cloud, wind))?.condition, String(code)).toBe(expected)
  }
})
