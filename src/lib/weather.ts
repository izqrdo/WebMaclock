import type { TemperatureUnit } from './settings'
import type { Place } from './zip'

export const WEATHER_LABELS = {
  sunny: 'Sunny / clear', rainy: 'Rainy', 'partly-cloudy': 'Partly cloudy', 'partly-sunny': 'Partly sunny',
  windy: 'Windy', foggy: 'Foggy', snow: 'Snow',
} as const
export type WeatherKind = keyof typeof WEATHER_LABELS
export type WeatherReading = { fahrenheit: number; condition: WeatherKind | null }

const rain = new Set([176, 185, 200, 263, 266, 281, 284, 293, 296, 299, 302, 305, 308, 311, 314, 353, 356, 359, 386, 389])
const snow = new Set([179, 182, 227, 230, 317, 320, 323, 326, 329, 332, 335, 338, 350, 362, 365, 368, 371, 374, 377, 392, 395])
const fog = new Set([143, 248, 260])

function decimal(value: unknown, min: number, max: number) {
  const number = typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value) ? Number(value) : value
  return typeof number === 'number' && Number.isFinite(number) && number >= min && number <= max ? number : null
}

export function parseWeather(payload: unknown): WeatherReading | null {
  if (!payload || typeof payload !== 'object' || !('current_condition' in payload) || !Array.isArray(payload.current_condition)) return null
  const current: unknown = payload.current_condition[0]
  if (!current || typeof current !== 'object' || Array.isArray(current)) return null
  const row = current as Record<string, unknown>
  const fahrenheit = decimal(row.temp_F, -130, 140)
  if (fahrenheit === null) return null
  const code = decimal(row.weatherCode, 100, 999)
  const cloud = decimal(row.cloudcover, 0, 100)
  const wind = decimal(row.windspeedMiles, 0, 250)
  let condition: WeatherKind | null = null
  if (code !== null) {
    if (rain.has(code)) condition = 'rainy'
    else if (snow.has(code)) condition = 'snow'
    else if (fog.has(code)) condition = 'foggy'
    else if (code === 113 || code === 116 || code === 119 || code === 122) {
      condition = wind !== null && wind >= 25 ? 'windy'
        : code === 113 ? 'sunny'
          : code === 116 && cloud !== null && cloud < 50 ? 'partly-sunny' : 'partly-cloudy'
    }
  }
  return { fahrenheit, condition }
}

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
