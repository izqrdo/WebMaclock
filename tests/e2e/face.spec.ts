import { expect, test } from '@playwright/test'

for (const [width, height] of [[800, 600], [512, 342], [393, 852], [852, 393], [1024, 180], [1920, 1080], [3440, 1440], [3840, 2160]]) {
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
    expect(bl.x).toBeCloseTo(tl.x, 0)
    expect(br.x + br.width).toBeLessThan(f.x + f.width)
    expect(br.y + br.height).toBeLessThan(f.y + f.height)
    expect(bl.x + bl.width).toBeLessThan(br.x)
    expect(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth && document.documentElement.scrollHeight === innerHeight)).toBe(true)
  })
}
