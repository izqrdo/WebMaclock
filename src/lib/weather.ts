import type { TemperatureUnit } from './settings'
import type { Place } from './zip'

export function fahrenheit(payload: unknown) {
  if (!payload || typeof payload !== 'object') return null
  const record = payload as { current?: { temperature_2m?: unknown }; current_units?: { temperature_2m?: unknown } }
  const value = record.current?.temperature_2m
  if (record.current_units?.temperature_2m !== '°F' || typeof value !== 'number' || !Number.isFinite(value) || value < -130 || value > 140) return null
  return value
}

export function formatTemperature(fahrenheit: number, unit: TemperatureUnit) {
  const celsius = unit === 'celsius'
  const value = celsius ? (fahrenheit * 5 - 160) / 9 : fahrenheit
  const rounded = Math.round(Math.abs(value))
  return `${value < 0 && rounded ? -rounded : rounded}°${celsius ? 'C' : 'F'}`
}

export function watchWeather(place: Place, publish: (fahrenheit: number | null) => void) {
  const lifetime = new AbortController()
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({ latitude: place.lat.toFixed(4), longitude: place.lon.toFixed(4),
    current: 'temperature_2m', temperature_unit: 'fahrenheit', forecast_days: '1' }).toString()
  let poll: ReturnType<typeof setTimeout> | undefined, expiry: ReturnType<typeof setTimeout> | undefined
  async function sample() {
    let next = 60000
    try {
      const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(12000)])
      const response = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store' })
      const value = response.ok ? fahrenheit(await response.json()) : null
      if (value !== null && !lifetime.signal.aborted && !signal.aborted) {
        publish(value)
        clearTimeout(expiry)
        expiry = setTimeout(() => publish(null), 3600000)
        next = 900000
      }
    } catch { /* Keep the last good value until expiry; the next poll can recover. */ }
    if (!lifetime.signal.aborted) poll = setTimeout(sample, next)
  }
  void sample()
  return () => { lifetime.abort(); clearTimeout(poll); clearTimeout(expiry) }
}
