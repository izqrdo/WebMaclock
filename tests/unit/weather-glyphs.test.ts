import { expect, it } from 'vitest'
import { WEATHER_LABELS } from '../../src/lib/weather'
import { WEATHER_GLYPHS, WEATHER_PIXELS } from '../../src/lib/weather-glyphs'

it('every weather category has unique, nonempty 11-by-7 monochrome art', () => {
  expect(Object.keys(WEATHER_PIXELS).sort()).toEqual(Object.keys(WEATHER_LABELS).sort())
  for (const [kind, grid] of Object.entries(WEATHER_PIXELS)) {
    expect(grid).toHaveLength(7)
    expect(grid.join('')).toContain('#')
    for (const row of grid) expect(row, kind).toMatch(/^[.#]{11}$/)
  }
  const masks = Object.values(WEATHER_GLYPHS)
  expect(new Set(masks.map(mask => mask.join(','))).size).toBe(7)
  expect(masks.every(mask => mask.length === 7 && mask.every(bits => bits >= 0 && bits < 2048))).toBe(true)
  expect(WEATHER_GLYPHS.sunny[0]).toBe(32)
})
