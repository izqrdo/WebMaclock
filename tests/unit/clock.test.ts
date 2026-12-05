import { expect, it } from 'vitest'
import { clockText, palette, layout, stringWidth } from '../../src/lib/clock'
import { DEFAULTS } from '../../src/lib/settings'

const local = (h: number, m: number, s = 0) => new Date(2026, 11, 4, h, m, s)

it('clock measures visible date glyphs and their gaps in reference pixels', () => {
  expect(stringWidth('4.12', 10)).toBe(200)
  expect(stringWidth('4.12', 8)).toBe(160)
  expect(stringWidth('FRI', 10)).toBe(170)
  expect(stringWidth('', 10)).toBe(0)
})

it('clock text matches midnight, noon, and the classic unpadded date', () => {
  expect(clockText(local(0, 5), DEFAULTS)).toEqual({
    hour: '12', minute: '05', meridiem: 'AM', second: '00', blink: true, day: 'FRI', date: '12.4',
  })
  expect(clockText(local(12, 0, 1), DEFAULTS)).toMatchObject({ meridiem: 'PM', blink: false })
  expect(clockText(local(1, 0), DEFAULTS).hour).toBe(' 1')
  expect(clockText(local(1, 0), { ...DEFAULTS, hour24: true, monthFirst: false }))
    .toMatchObject({ hour: '01', meridiem: '', date: '4.12' })
})

it('clock palette layers amber and gray without breaking the exact shift sequence', () => {
  const p = { ...DEFAULTS, flip: 5 as const, gray: true }
  expect(palette(local(0, 4), p)).toEqual({ mode: 'gray', shift: [0, 0] })
  expect(palette(local(0, 5), p)).toEqual({ mode: 'inverted', shift: [4, 3] })
  expect(palette(local(0, 5), { ...p, amber: true })).toEqual({ mode: 'amber', shift: [4, 3] })
  expect(palette(local(0, 5), { ...p, inverted: true })).toEqual({ mode: 'gray', shift: [4, 3] })
  expect(palette(local(1, 59), { ...DEFAULTS, flip: 60 }).mode).toBe('inverted')
  expect(palette(local(2, 0), { ...DEFAULTS, flip: 60 }).mode).toBe('light')
  const shifts = [[0, 0], [4, 3], [-3, 5], [5, -3], [-5, -4], [2, -5], [-4, 2], [3, 4]]
  shifts.forEach((shift, step) => {
    expect(palette(local(0, step * 5), { ...DEFAULTS, flip: 5 }).shift).toEqual(shift)
  })
})

it('clock geometry centers the layout, preserves pitches, and fits viewport extremes', () => {
  expect(layout(800, 600, true)).toMatchObject({ scale: 1, pitch: 10, top: 210 })
  expect(layout(512, 342, false)).toMatchObject({ scale: 1, pitch: 8, top: 99 })
  for (const [w, h] of [[320, 568], [1024, 180], [1920, 1080], [3440, 1440], [3840, 2160]]) {
    const l = layout(w, h, true)
    expect((l.left + l.timeWidth * l.timeScale / 2) * l.scale).toBeCloseTo(w / 2)
    expect((l.top + 9 * l.pitch * l.timeScale) * l.scale).toBeCloseTo(h / 2)
    expect(l.width - 20 - 11 * l.pitch).toBeGreaterThan(20 + stringWidth('-130°F', l.pitch))
    expect(l.top).toBeGreaterThan(34 + 7 * l.pitch)
  }
})

it('small text width uses classic narrow punctuation and pitch scaling', () => {
  expect(stringWidth('3.5 °F', 10)).toBe(280)
  expect(stringWidth('3.5 °F', 5)).toBe(140)
})
