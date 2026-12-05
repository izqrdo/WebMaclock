import { expect, test, type Page } from '@playwright/test'

export async function openConfiguration(page: Page) {
  await page.getByTestId('clock-stage').click({ button: 'right', position: { x: 55, y: 80 } })
  await page.getByRole('menuitem', { name: 'Configuration' }).click()
  const dialog = page.getByRole('dialog', { name: 'Configuration' })
  await expect(dialog).toBeVisible()
  return dialog
}

test('menu and About show exactly two icon actions and a dismissible modal', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('readable-time')).toBeAttached()
  await page.getByTestId('clock-stage').click({ button: 'right', position: { x: 55, y: 80 } })
  await expect(page.getByRole('menuitem')).toHaveText(['Configuration', 'About WebMaclock'])
  await expect(page.getByRole('menu').locator('[role="menuitem"] svg')).toHaveCount(2)
  await page.getByRole('menuitem', { name: 'About WebMaclock' }).click()
  const about = page.getByRole('dialog', { name: 'About WebMaclock' })
  await expect(about.locator('kbd')).toHaveText(['I', 'H', 'G', 'A', 'F'])
  const fullscreenRow = about.locator('dl > div').filter({ has: page.locator('kbd').filter({ hasText: /^F$/ }) })
  await expect(fullscreenRow.locator('dd')).toHaveText('Full Screen')
  await expect(about.getByRole('link', { name: 'WebMaclock on GitHub' })).toHaveAttribute('href', 'https://github.com/izqrdo/WebMaclock')
  await expect(about.getByRole('img', { name: 'BigMaclock Plus icon' })).toHaveJSProperty('complete', true)
  expect(await about.getByRole('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(32)
  await expect(page.locator('[data-slot="dialog-overlay"]')).toHaveCSS('backdrop-filter', 'blur(5px)')
  await about.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(about).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Clock options' })).toBeFocused()
  await page.keyboard.press('Shift+F10')
  await expect(page.getByRole('menuitem')).toHaveCount(2)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menuitem')).toHaveCount(0)
})

test('palette shortcuts persist except Happy Mac; amber restores the underlying palette', async ({ page }) => {
  await page.goto('/')
  const face = page.getByTestId('clock-face')
  await expect(page.getByTestId('time-slot')).toBeVisible()
  await page.keyboard.press('a')
  await expect(face).toHaveAttribute('data-palette', 'amber')
  await expect(face).toHaveCSS('color', 'rgb(232, 154, 35)')
  await expect(face).toHaveCSS('background-color', 'rgb(0, 0, 0)')
  await page.keyboard.press('g')
  await expect(face).toHaveAttribute('data-palette', 'amber')
  await page.keyboard.press('a')
  await expect(face).toHaveAttribute('data-palette', 'gray')
  await page.keyboard.press('i')
  await expect(face).toHaveAttribute('data-palette', 'inverted')
  await page.keyboard.press('i')
  await expect(face).toHaveAttribute('data-palette', 'gray')
  await page.keyboard.press('a')
  await page.keyboard.press('h')
  await expect(page.getByTestId('happy-slot')).toBeVisible()
  await expect(page.getByTestId('time-slot')).toHaveCount(0)
  await page.reload()
  await expect(page.getByTestId('time-slot')).toBeVisible()
  await expect(face).toHaveAttribute('data-palette', 'amber')
  await page.keyboard.press('a')
  await expect(face).toHaveAttribute('data-palette', 'gray')
})

test('F toggles Full Screen from the document state without persisting it', async ({ page }) => {
  await page.addInitScript(() => {
    let active: Element | null = null
    let requests = 0
    Object.defineProperties(document, {
      fullscreenEnabled: { get: () => true },
      fullscreenElement: { get: () => active },
      exitFullscreen: { value: async () => { active = null } },
    })
    Object.defineProperty(Element.prototype, 'requestFullscreen', { value: async function (this: Element) {
      if (++requests === 3) throw new Error('Fullscreen blocked by test')
      active = document.documentElement
    } })
  })
  await page.goto('/')
  await expect(page.getByTestId('time-slot')).toBeVisible()
  const full = () => page.evaluate(() => document.fullscreenElement === document.documentElement)
  const unavailable = page.getByRole('status').filter({ hasText: 'Full Screen is unavailable in this browser or view.' })
  await page.keyboard.press('f')
  await expect.poll(full).toBe(true)
  const dialog = await openConfiguration(page)
  await page.keyboard.press('f')
  await expect.poll(full).toBe(true)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await page.keyboard.press('Shift+F')
  await expect.poll(full).toBe(false)
  await page.keyboard.press('f')
  await expect.poll(full).toBe(true)
  await page.evaluate(() => document.exitFullscreen())
  await expect.poll(full).toBe(false)
  await page.keyboard.press('f')
  await expect(unavailable).toBeVisible()
  await expect(page.getByTestId('time-slot')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('webmaclock.settings'))).toBeNull()
})

test.describe('touch Options', () => {
  test.use({ hasTouch: true, viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 })
  test('touch Options opens the two-item menu', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('time-slot')).toBeVisible()
    await page.getByRole('button', { name: 'Clock options' }).tap()
    await expect(page.getByRole('menuitem')).toHaveText(['Configuration', 'About WebMaclock'])
  })
})
