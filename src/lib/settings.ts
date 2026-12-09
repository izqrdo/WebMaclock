export const FLIPS = [0, 1, 5, 10, 30, 60] as const
export const SOUNDS = ['Simple Beep', 'Staccato', 'Pulsar'] as const
export type Flip = typeof FLIPS[number]
export type Sound = typeof SOUNDS[number]
export type TemperatureUnit = 'fahrenheit' | 'celsius'
export const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const
export const COMPLICATIONS = ['none', 'temperature', 'weather', 'seconds', 'day', 'date'] as const
export type Corner = typeof CORNERS[number]
export type Complication = typeof COMPLICATIONS[number]
export type Settings = {
  alarmEnabled: boolean; alarmHour: number; alarmMinute: number; sound: Sound;
  hour24: boolean; monthFirst: boolean; inverted: boolean; gray: boolean;
  flip: Flip; live: boolean; zip: string; amber: boolean; roundedCorners: boolean;
  temperatureUnit: TemperatureUnit;
  complications: Record<Corner, Complication>;
}
export const STORAGE_KEY = 'webmaclock.settings'
export const ZIP_PATTERN = /^[0-9]{5}$/
export const DEFAULTS: Settings = {
  alarmEnabled: false, alarmHour: 0, alarmMinute: 0, sound: 'Simple Beep',
  hour24: false, monthFirst: true, inverted: false, gray: false,
  flip: 0, live: false, zip: '', amber: false, roundedCorners: true,
  temperatureUnit: 'fahrenheit',
  complications: { 'top-left': 'temperature', 'top-right': 'none', 'bottom-left': 'day', 'bottom-right': 'date' },
}

export function readSettings(storage: Pick<Storage, 'getItem'>): Settings {
  try {
    const record: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null')
    if (!record || typeof record !== 'object' || !('v' in record) || record.v !== 1 || !('data' in record)) return DEFAULTS
    const data = record.data
    if (!data || typeof data !== 'object' || Array.isArray(data)) return DEFAULTS
    const value = data as Record<string, unknown>
    const result = { ...DEFAULTS }
    for (const key of ['alarmEnabled', 'hour24', 'monthFirst', 'inverted', 'gray', 'live', 'amber', 'roundedCorners'] as const) {
      const flag = value[key]
      if (typeof flag === 'boolean') result[key] = flag
    }
    for (const [key, max] of [['alarmHour', 23], ['alarmMinute', 59]] as const) {
      const number = value[key]
      if (typeof number === 'number' && Number.isInteger(number) && number >= 0 && number <= max) result[key] = number
    }
    result.sound = SOUNDS.find(s => s === value.sound) ?? DEFAULTS.sound
    result.flip = FLIPS.find(f => f === value.flip) ?? DEFAULTS.flip
    if (value.temperatureUnit === 'celsius' || value.temperatureUnit === 'fahrenheit') result.temperatureUnit = value.temperatureUnit
    if (typeof value.zip === 'string' && ZIP_PATTERN.test(value.zip)) result.zip = value.zip
    const stored = value.complications
    const complications = stored && typeof stored === 'object' && !Array.isArray(stored)
      ? stored as Record<string, unknown> : {}
    result.complications = { ...DEFAULTS.complications }
    for (const corner of CORNERS) {
      const choice = COMPLICATIONS.find(option => option === complications[corner])
      if (choice !== undefined) result.complications[corner] = choice
      else if (corner === 'top-right' && value.seconds === true) result.complications[corner] = 'seconds'
    }
    return result
  } catch { return DEFAULTS }
}

export function saveSettings(storage: Pick<Storage, 'setItem'>, data: Settings): boolean {
  try { storage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, data })); return true }
  catch { return false }
}

export const pad = (number: number) => String(number).padStart(2, '0')
export type AlarmFieldLimit = 12 | 24 | 60

export function readAlarmField(value: string, limit: AlarmFieldLimit) {
  const min = limit === 12 ? 1 : 0
  const number = Number(value)
  return /^[0-9]{1,2}$/.test(value) && number >= min && number < min + limit ? number : null
}

export function stepField(value: string, delta: -1 | 1, limit: AlarmFieldLimit) {
  const min = limit === 12 ? 1 : 0
  const current = readAlarmField(value, limit) ?? min
  const next = min + (current - min + delta + limit) % limit
  return limit === 12 ? String(next) : pad(next)
}