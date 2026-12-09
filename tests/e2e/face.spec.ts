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

test('clock renders the chosen corners, duplicates and accessible text only in clock mode', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T02:03:02Z'))
  await page.addInitScript(() => localStorage.setItem('webmaclock.settings', JSON.stringify({ v: 1, data: {
    complications: { 'top-left': 'none', 'top-right': 'day', 'bottom-left': 'seconds', 'bottom-right': 'day' },
  } })))
  await page.goto('/')
  const at = (position: string) => page.locator(`[data-complication-corner="${position}"]`)
  await expect(at('top-right')).toHaveAttribute('data-testid', 'day-slot')
  await expect(at('bottom-right')).toHaveAttribute('data-testid', 'day-slot')
  await expect(at('bottom-left')).toHaveAttribute('data-testid', 'seconds-slot')
  await expect(at('top-left')).toHaveCount(0)
  await expect(page.getByTestId('readable-time')).toHaveText('10:03:02 PM')
  await expect(page.getByTestId('readable-day')).toHaveText('FRI')
  await expect(page.getByTestId('readable-temperature')).toHaveCount(0)
  await expect(page.getByTestId('readable-date')).toHaveCount(0)
  await page.keyboard.press('h')
  await expect(page.getByTestId('happy-slot')).toBeVisible()
  await expect(page.locator('[data-complication-corner]')).toHaveCount(0)
  await expect(page.getByTestId('readable-day')).toHaveCount(0)
  await expect(page.getByTestId('readable-time')).toHaveCount(0)
  await page.keyboard.press('h')
  await expect(at('bottom-left')).toHaveAttribute('data-testid', 'seconds-slot')
})

test('clock reserves room for the bell and long pairs of pixel readouts', async ({ page }) => {
  await page.setViewportSize({ width: 512, height: 342 })
  await page.route('https://wttr.in/**', route => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: { current_condition: [{ temp_F: '-130', weatherCode: '113' }] },
  }))
  await page.addInitScript(() => localStorage.setItem('webmaclock.settings', JSON.stringify({ v: 1, data: {
    alarmEnabled: true, alarmHour: 13, live: true, zip: '00901',
    complications: { 'top-left': 'temperature', 'top-right': 'temperature', 'bottom-left': 'date', 'bottom-right': 'weather' },
  } })))
  await page.clock.setFixedTime(new Date('2026-12-05T02:03:02Z'))
  await page.goto('/')
  await expect(page.getByTestId('readable-temperature')).toHaveText('-130°F')
  await expect(page.getByTestId('readable-weather')).toHaveText('Weather: Sunny / clear')
  const at = (position: string) => page.locator(`[data-complication-corner="${position}"]`)
  const weather = at('bottom-right')
  await expect(weather).toHaveAttribute('width', '88')
  await expect(weather).toHaveAttribute('height', '56')
  const slots = [at('top-left'), page.getByTestId('bell-slot'), at('top-right'),
    at('bottom-left'), weather, page.getByTestId('time-slot')]
  const [left, bell, right, date, icon, time] = await Promise.all(slots.map(x => x.locator('..').locator('path').boundingBox()))
  if (!left || !bell || !right || !date || !icon || !time) throw Error('missing painted paths')
  expect(left.x).toBeGreaterThan(0)
  expect(left.x + left.width).toBeLessThan(right.x)
  expect(right.x + right.width).toBeLessThan(bell.x)
  expect(bell.x + bell.width).toBeCloseTo(491, 0) // 512 canvas minus 20 inset minus 1 pixel padding.
  expect(Math.max(right.y + right.height, bell.y + bell.height)).toBeLessThan(time.y)
  expect(date.x + date.width).toBeLessThan(icon.x)
  expect(icon.y).toBeGreaterThan(time.y + time.height)
  expect(icon.x + icon.width).toBeLessThan(512)
  expect(icon.y + icon.height).toBeLessThan(342)
})

test('bell stays at the right inset with an empty or unpainted corner', async ({ page }) => {
  await page.setViewportSize({ width: 512, height: 342 })
  await page.clock.setFixedTime(new Date('2026-12-05T02:03:02Z'))
  await page.addInitScript(() => {
    const query = new URLSearchParams(location.search)
    localStorage.setItem('webmaclock.settings', JSON.stringify({ v: 1, data: {
      alarmEnabled: !query.has('off'), alarmHour: 13,
      complications: { 'top-right': query.has('weather') ? 'weather' : 'none' },
    } }))
  })
  const bell = page.getByTestId('bell-slot')
  const announcement = page.getByText('Alarm enabled.', { exact: true })
  for (const url of ['/', '/?weather']) {
    await page.goto(url)
    await expect(bell).toBeVisible()
    await expect(page.locator('[data-complication-corner="top-right"]')).toHaveCount(0)
    await expect(announcement).toBeAttached()
    const ink = await bell.locator('..').locator('path').boundingBox()
    if (!ink) throw Error('missing bell ink')
    expect(ink.x + ink.width).toBeCloseTo(491, 0)
  }
  await page.keyboard.press('h')
  await expect(page.getByTestId('happy-slot')).toBeVisible()
  await expect(bell).toHaveCount(0)
  await expect(announcement).toHaveCount(0)
  await page.keyboard.press('h')
  await expect(bell).toBeVisible()
  await page.goto('/?off')
  await expect(page.getByTestId('time-slot')).toBeVisible()
  await expect(bell).toHaveCount(0)
  await expect(announcement).toHaveCount(0)
})

test('clock selects seven distinct weather sprites from current conditions', async ({ page }, testInfo) => {
  const cases = [
    ['113', '0', '0', 'Sunny / clear'], ['176', '82', '40', 'Rainy'],
    ['116', '60', '0', 'Partly cloudy'], ['116', '30', '0', 'Partly sunny'],
    ['113', '0', '25', 'Windy'], ['248', '100', '0', 'Foggy'], ['371', '100', '0', 'Snow'],
  ] as const
  await page.setViewportSize({ width: 512, height: 342 })
  await page.clock.setFixedTime(new Date('2026-12-05T02:03:02Z'))
  await page.addInitScript(() => localStorage.setItem('webmaclock.settings', JSON.stringify({ v: 1, data: {
    live: true, zip: '00901', complications: { 'top-left': 'weather', 'top-right': 'seconds' },
  } })))
  let index = 0
  await page.route('https://wttr.in/**', route => {
    const [weatherCode, cloudcover, windspeedMiles] = cases[index]
    return route.fulfill({ headers: { 'access-control-allow-origin': '*' },
      json: { current_condition: [{ temp_F: '83', weatherCode, cloudcover, windspeedMiles }] } })
  })
  const paths = new Set<string>()
  for (const [i, [, , , label]] of cases.entries()) {
    index = i
    if (i === 0) await page.goto('/')
    else await page.reload()
    await expect(page.getByTestId('readable-weather')).toHaveText(`Weather: ${label}`)
    const weather = page.getByTestId('weather-slot')
    await expect(weather).toHaveAttribute('width', '88')
    await expect(weather).toHaveAttribute('height', '56')
    const d = await weather.locator('..').locator('path').getAttribute('d')
    if (!d) throw Error(`missing artwork: ${label}`)
    paths.add(d)
    if (process.env.PW_WEATHER_ART === '1') await page.screenshot({ path: testInfo.outputPath(`sprite-${i}.png`) })
  }
  expect(paths.size).toBe(cases.length)
})
