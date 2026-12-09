import { expect, it } from 'vitest'
import { DEFAULTS, readAlarmField, readSettings, saveSettings, stepField, STORAGE_KEY } from '../../src/lib/settings'

it('settings defaults and round trip', () => {
  expect(DEFAULTS).toEqual({
    alarmEnabled: false, alarmHour: 0, alarmMinute: 0, sound: 'Simple Beep',
    hour24: false, monthFirst: true, inverted: false, gray: false,
    flip: 0, live: false, zip: '', amber: false, roundedCorners: true, temperatureUnit: 'fahrenheit',
    complications: { 'top-left': 'temperature', 'top-right': 'none', 'bottom-left': 'day', 'bottom-right': 'date' },
  })
  let stored = ''
  const saved = { ...DEFAULTS, complications: { 'top-left': 'none', 'top-right': 'weather', 'bottom-left': 'seconds', 'bottom-right': 'none' } as const, zip: '00901', live: true, amber: true, flip: 60 as const, monthFirst: false, roundedCorners: false, temperatureUnit: 'celsius' as const }
  expect(saveSettings({ setItem: (key, value) => { expect(key).toBe(STORAGE_KEY); stored = value } }, saved)).toBe(true)
  expect(readSettings({ getItem: () => stored })).toEqual(saved)
  expect(stored).not.toContain('"seconds":')
  expect(stored).not.toContain('happy')
  expect(JSON.parse(stored)).toEqual({ v: 1, data: saved })
})

it('settings rejects corrupted fields without resetting good fields', () => {
  const read = (stored: string) => readSettings({ getItem: () => stored })
  expect(read('{')).toEqual(DEFAULTS)
  expect(read('{"v":2,"data":{"amber":true}}')).toEqual(DEFAULTS)
  expect(read('{"v":1,"data":{"monthFirst":false,"inverted":true}}'))
    .toEqual({ ...DEFAULTS, monthFirst: false, inverted: true, roundedCorners: true })
  expect(read('{"v":1,"data":{"temperatureUnit":"kelvin"}}')).toEqual(DEFAULTS)
  expect(read('{"v":1,"data":{"amber":true,"gray":"yes","alarmHour":25,"alarmMinute":1.5,"flip":2,"live":true,"zip":"x","sound":"test"}}'))
    .toEqual({ ...DEFAULTS, amber: true, live: true })
  expect(readSettings({ getItem: () => { throw Error('blocked') } })).toEqual(DEFAULTS)
  expect(saveSettings({ setItem: () => { throw Error('blocked') } }, DEFAULTS)).toBe(false)
})

it('settings steppers wrap without spilling into the other field', () => {
  expect(stepField('23', 1, 24)).toBe('00')
  expect(stepField('00', -1, 60)).toBe('59')
  expect(stepField('', 1, 60)).toBe('01')
})

it('12-hour alarm field accepts 1 through 12 and wraps without padding', () => {
  for (const value of ['', '0', '00', '13', '1.5', '-1', 'AM']) {
    expect(readAlarmField(value, 12)).toBeNull()
  }
  expect(readAlarmField('1', 12)).toBe(1)
  expect(readAlarmField('08', 12)).toBe(8)
  expect(readAlarmField('12', 12)).toBe(12)
  expect(stepField('12', 1, 12)).toBe('1')
  expect(stepField('1', -1, 12)).toBe('12')
  expect(stepField('', 1, 12)).toBe('2')
  expect(stepField('', -1, 12)).toBe('12')
})

it('migrates legacy seconds and preserves unrelated v1 preferences', () => {
  const read = (data: unknown) => readSettings({ getItem: () => JSON.stringify({ v: 1, data }) })
  expect(read({ seconds: true, zip: '00901', monthFirst: false, temperatureUnit: 'celsius' }))
    .toMatchObject({ zip: '00901', monthFirst: false, temperatureUnit: 'celsius',
      complications: { 'top-left': 'temperature', 'top-right': 'seconds', 'bottom-left': 'day', 'bottom-right': 'date' } })
  for (const seconds of [false, 'true', null, undefined]) {
    expect(read({ seconds }).complications['top-right']).toBe('none')
  }
})

it('decodes corners independently and explicit none wins', () => {
  const read = (complications: unknown) => readSettings({ getItem: () => JSON.stringify({ v: 1, data: { seconds: true, complications } }) })
  expect(read({ 'top-left': 'weather', 'top-right': 'none', 'bottom-left': 'bad', 'bottom-right': 'weather', middle: 'date' }).complications)
    .toEqual({ 'top-left': 'weather', 'top-right': 'none', 'bottom-left': 'day', 'bottom-right': 'weather' })
  for (const malformed of [null, [], 'none', { 'top-right': false }]) {
    expect(read(malformed).complications['top-right']).toBe('seconds')
  }
  const blank = { 'top-left': 'none', 'top-right': 'none', 'bottom-left': 'none', 'bottom-right': 'none' }
  expect(read(blank).complications).toEqual(blank)
})
