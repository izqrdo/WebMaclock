import { expect, test } from '@playwright/test'

for (const [width, height] of [[800, 600], [512, 342], [393, 852], [852, 393], [1024, 180], [1920, 1080], [1920, 1200], [3440, 1440], [3840, 2160]]) {
  test(`face geometry ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.clock.setFixedTime(new Date('2026-12-05T02:03:02Z'))
    await page.goto('/')
    const svg = page.getByTestId('clock-svg')
    const time = page.getByTestId('time-slot')
    const temperature = page.getByTestId('temp-slot')
    const day = page.getByTestId('day-slot')
    const date = page.getByTestId('date-slot')
    await expect(time).toBeVisible()
    await expect(page.getByTestId('readable-time')).toHaveText('10:03 PM')
    await expect(page.getByTestId('readable-temperature')).toHaveText('20.5°C')
    const [f, t, tl, bl, br] = await Promise.all([svg, time, temperature, day, date].map(x => x.boundingBox()))
    if (!f || !t || !tl || !bl || !br) throw Error('missing face geometry')
    expect(Math.abs(t.x + t.width / 2 - (f.x + f.width / 2))).toBeLessThan(1)
    expect(Math.abs(t.y + t.height / 2 - (f.y + f.height / 2))).toBeLessThan(1)
    expect(tl.x).toBeGreaterThan(f.x)
    expect(tl.y + tl.height).toBeLessThan(t.y)
    expect(bl.y).toBeGreaterThan(t.y + t.height)
    if (width >= 1920 && width / height >= 1.6) {
      expect(t.y - (tl.y + tl.height)).toBeGreaterThanOrEqual(height * 0.055)
      expect(bl.y - (t.y + t.height)).toBeGreaterThanOrEqual(height * 0.055)
      expect(tl.height).toBeCloseTo(56 * height / 342, 1)
      const timeInk = await time.locator('..').locator('path').boundingBox()
      if (!timeInk) throw Error('missing time glyphs')
      expect(timeInk.y).toBeGreaterThanOrEqual(t.y - 1)
      expect(timeInk.y + timeInk.height).toBeLessThanOrEqual(t.y + t.height + 1)
    }
    expect(bl.x).toBeCloseTo(tl.x, 0)
    expect(br.x + br.width).toBeLessThan(f.x + f.width)
    expect(br.y + br.height).toBeLessThan(f.y + f.height)
    expect(bl.x + bl.width).toBeLessThan(br.x)
    const ink = await date.locator('..').locator('path').boundingBox()
    if (!ink) throw Error('missing date glyphs')
    expect(ink.x).toBeGreaterThanOrEqual(br.x - 1)
    expect(ink.x + ink.width).toBeLessThanOrEqual(br.x + br.width + 1)
    expect(ink.x + ink.width).toBeLessThan(f.x + f.width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth && document.documentElement.scrollHeight === innerHeight)).toBe(true)
  })
}

test('Happy Mac blinks both eyes top-to-bottom and reopens in reverse', async ({ page }) => {
  await page.clock.install()
  await page.addInitScript(() => { Math.random = () => 0.5 })
  await page.goto('/')
  await expect(page.getByTestId('time-slot')).toBeVisible()
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1000))
  await page.keyboard.press('h')
  const drawing = page.getByTestId('happy-slot').locator('..').locator('path')
  await expect(drawing).toBeVisible()
  const eyeRows = () => drawing.evaluate(el => [4, 5, 6, 7].filter(row => {
    const path = el.getAttribute('d') ?? ''
    return [49, 61, 205, 217].every(x => path.includes(`M${x} ${row * 12 + 1}h`))
  }))
  const open = await drawing.getAttribute('d')
  if (!open) throw Error('missing Happy Mac artwork')
  // Keep the four nose pixels in the same rows, even when the eyes are closed.
  const nose = () => drawing.evaluate(el => [4, 5, 6, 7].every(row =>
    [133, 145].every(x => el.getAttribute('d')?.includes(`M${x} ${row * 12 + 1}h`))))
  await page.clock.runFor(6499)
  expect(await eyeRows()).toEqual([4, 5, 6, 7])
  await page.evaluate(() => { Math.random = () => 0.9 })
  for (const [delay, rows] of [[1, [5, 6, 7]], [35, [6, 7]], [35, [7]], [35, [6, 7]], [35, [5, 6, 7]], [35, [4, 5, 6, 7]]] as const) {
    await page.clock.runFor(delay)
    await expect.poll(eyeRows).toEqual(rows)
    expect(await nose()).toBe(true)
  }
  await expect(drawing).toHaveAttribute('d', open)
  await page.clock.runFor(7524) // The next start is 7700 ms after the prior start, not after the prior end.
  expect(await eyeRows()).toEqual([4, 5, 6, 7])
  await page.clock.runFor(1)
  await expect.poll(eyeRows).toEqual([5, 6, 7])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(drawing).toHaveAttribute('d', open)
  await page.keyboard.press('h')
  await expect(page.getByTestId('happy-slot')).toHaveCount(0)
})
