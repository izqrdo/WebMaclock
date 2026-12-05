import { expect, it } from 'vitest'
import { DEFAULTS, readSettings, saveSettings, stepField, STORAGE_KEY } from '../../src/lib/settings'

it('settings defaults and round trip', () => {
  expect(DEFAULTS).toEqual({
    alarmEnabled: false, alarmHour: 0, alarmMinute: 0, sound: 'Simple Beep',
    hour24: false, monthFirst: true, inverted: false, gray: false, seconds: false,
    flip: 0, live: false, zip: '', amber: false, roundedCorners: true, temperatureUnit: 'fahrenheit',
  })
  let stored = ''
  const saved = { ...DEFAULTS, zip: '00901', live: true, amber: true, flip: 60 as const, monthFirst: false, roundedCorners: false, temperatureUnit: 'celsius' as const }
  expect(saveSettings({ setItem: (key, value) => { expect(key).toBe(STORAGE_KEY); stored = value } }, saved)).toBe(true)
  expect(readSettings({ getItem: () => stored })).toEqual(saved)
  expect(stored).not.toContain('happy')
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
