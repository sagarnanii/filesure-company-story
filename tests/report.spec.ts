import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFileSync } from 'node:fs'

const data = JSON.parse(readFileSync('public/filings.json', 'utf8'))
const btn = (p: Page, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' })
async function checkWidth(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0)
  expect(
    await p.locator('button:visible, input:visible').evaluateAll((els) =>
      els
        .filter((e) => {
          const r = e.getBoundingClientRect()
          return !e.closest('[inert]') && (r.width < 44 || r.height < 44)
        })
        .map((e) => e.textContent),
    ),
  ).toEqual([])
}
async function access(p: Page) {
  const { violations } = await new AxeBuilder({ page: p })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])).toEqual(
    [],
  )
}
async function open(p: Page) {
  await p.goto('/')
  await expect(p.getByRole('heading', { level: 1 })).toHaveText(data.company)
}
test.beforeEach(({ page }) => {
  page.on('pageerror', (err) => {
    throw err
  })
})

test('summary, links to all filing evidence and expanded notes', async ({ page }) => {
  await open(page)
  await expect(page.locator('.amount')).toHaveText(['₹11.25 Cr', '₹1.02 Cr'])
  await expect(page.locator('.bar.loss')).toHaveCount(2)
  await access(page)
  await expect(page.locator('.gap-marker')).toHaveCount(2)
  await expect(page.locator('.flag')).toHaveCount(2)
  await btn(page, /Check FY/).click()
  await expect(page.getByText(/Filing S1239 uses/)).toBeVisible()
  await btn(page, 'Oldest first').click()
  await expect(page.locator('.headline').first()).toContainText('Profit passes')
  for (const entry of await page.locator('.entry').all()) {
    const toggle = entry.locator('>button')
    if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()
    await entry.getByRole('button', { name: /View filings/ }).click()
  }
  await expect(page.locator('.evidence li')).toHaveCount(18)
  await btn(page, '3 things to check').click()
  await btn(page, 'How we prepared the figures').click()
  await expect(page.getByText(/S1190 and S1102/)).toBeVisible()
  await expect(page.getByText(/S1171, marked revised/)).toBeVisible()
  await checkWidth(page)
  await access(page)
  await btn(page, '18 filings').click()
  const rows = page.getByRole('listitem')
  await expect(rows).toHaveCount(18)
  for (const id of new Set<string>(data.filings.map((f: { id: string }) => f.id)))
    await expect(rows.getByText(id, { exact: true })).toHaveCount(1)
  await expect(rows.first()).toContainText('S1266')
  await expect(rows.last()).toContainText('S1001')
  await checkWidth(page)
  await access(page)
  await btn(page, 'Back to story').click()
  await expect(btn(page, 'Newest first')).toBeVisible()
  await expect(page.locator('.evidence li')).toHaveCount(18)
})

test('chart selection, keyboard, table and return', async ({ page }) => {
  await open(page)
  const slider = page.getByRole('slider').first()
  await slider.press('ArrowLeft')
  await expect(page.locator('.amount')).toHaveText(['₹8.91 L', '₹77,000'])
  await expect(slider).toHaveAttribute('aria-valuetext', /check unit/)
  await slider.press('Home')
  await expect(page.locator('.amount')).toHaveText(['₹18.4 L', '−₹3.1 L'])
  await slider.press('End')
  await slider.press('Escape')
  await expect(page.locator('.tip')).toHaveCount(0)
  await btn(page, 'Table').click()
  await expect(page.locator('tbody tr')).toHaveCount(9)
  await expect(page.locator('tbody tr').nth(4).locator('td')).toHaveText(['—', '—', '—'])
  await expect(page.locator('tbody tr').nth(5).locator('td')).toHaveText([
    '₹4,12,90,000',
    '₹29,80,000',
    '7.22%',
  ])
  await expect(page.locator('tbody tr').nth(7).locator('td')).toHaveText([
    '₹8,91,000',
    '₹77,000',
    '8.64%',
  ])
  await expect(page.locator('tbody tr').last().locator('td')).toHaveText([
    '₹11,24,60,000',
    '₹1,02,30,000',
    '9.10%',
  ])
  await access(page)
  await btn(page, 'Chart').click()
  await expect(page.locator('.amount')).toHaveText(['₹11.25 Cr', '₹1.02 Cr'])
})

test('mouse and touch select the year under each column', async ({ page, hasTouch }) => {
  await open(page)
  const slider = page.getByRole('slider').first()
  await slider.scrollIntoViewIfNeeded()
  const box = (await slider.boundingBox())!
  for (let i = 0; i < 9; i++) {
    const position = { x: (box.width * (i + 0.5)) / 9, y: box.height / 2 }
    if (hasTouch) await slider.tap({ position })
    else {
      await slider.hover({ position })
      await expect(page.locator('.tip')).toContainText('FY ' + (2016 + i))
      if (i === 0) {
        await page.keyboard.press('Escape')
        await expect(page.locator('.tip')).toHaveCount(0)
      }
      await slider.click({ position })
      await page.mouse.move(1, 1)
    }
    await expect(slider).toHaveValue(String(i))
    await expect(page.locator('.metric .caption').last()).toContainText('FY ' + (2016 + i))
  }
})
test('layout, motion preferences and visible touch targets', async ({ page }) => {
  await open(page)
  for (const width of [320, 360, 390, 420, 510, 511, 640, 641, 768, 800, 960, 1024, 1440]) {
    await page.setViewportSize({ width, height: 820 })
    await checkWidth(page)
    const cards = await page
      .locator('.metric')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top))
    expect(cards[0] === cards[1]).toBe(width >= 800)
    expect(
      await page.locator('h1').evaluate((e) => {
        const name = e.getBoundingClientRect(),
          art = document.querySelector('.parcels')!.getBoundingClientRect()
        return name.right <= art.left || art.bottom <= name.top || name.bottom <= art.top
      }),
    ).toBeTruthy()
    await btn(page, 'Table').click()
    await checkWidth(page)
    await btn(page, 'Chart').click()
  }
  await expect(page.locator('.collapse-grid').first()).toHaveCSS('transition-duration', '0s')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('.collapse-grid').first()).toHaveCSS('transition-duration', /0.3s/)
})
test('invalid JSON, retry, empty and partially valid input', async ({ page }) => {
  let body = '{'
  await page.route('**/filings.json', (r) => r.fulfill({ contentType: 'application/json', body }))
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('invalid JSON')
  await access(page)
  body = JSON.stringify({ ...data, filings: [] })
  await btn(page, 'Try again').click()
  await expect(page.getByText('No filings to display')).toBeVisible()
  await expect(page.locator('.amount')).toHaveCount(0)
  await access(page)
  body = JSON.stringify({
    ...data,
    filings: [null, data.filings[1], { ...data.filings[2], filed: '??' }],
  })
  await page.reload()
  await expect(page.locator('.amount')).toHaveText(['₹18.4 L', '−₹3.1 L'])
  await btn(page, '2 things to check').click()
  await expect(page.getByText(/Invalid filing date/)).toBeVisible()
  await checkWidth(page)
})
test('long company names, large lists and multiple year ranges', async ({ page }) => {
  const filings = Array.from({ length: 5000 }, (_, i) => ({
    ...data.filings[1],
    id: 'F' + i,
    financial_year: 2010 + (i % 18) + '-' + (11 + (i % 18)),
  }))
  await page.route('**/filings.json', (r) =>
    r.fulfill({ json: { company: 'Packaging'.repeat(90), filings } }),
  )
  await page.goto('/')
  await expect(page.locator('h1')).toBeVisible()
  await checkWidth(page)
  await btn(page, '2010–2019').click()
  await expect(page.locator('.entry')).toHaveCount(9)
  await btn(page, '5000 filings').click()
  await expect(page.getByRole('listitem')).toHaveCount(20)
  await btn(page, 'Next page').click()
  await expect(page.getByText('2 / 250')).toBeVisible()
  await checkWidth(page)
})

test('unavailable data and recovery after a failed network request', async ({ page }) => {
  await page.route('**/filings.json', (r) => r.abort(), { times: 1 })
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('connection')
  await btn(page, 'Try again').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(data.company)
})

test('recent nine years stay together with a partial older page', async ({ page }) => {
  const old = { ...data.filings[1], id: 'older', financial_year: '2015-16' }
  await page.route('**/filings.json', (r) =>
    r.fulfill({ json: { ...data, filings: [old, ...data.filings] } }),
  )
  await page.goto('/')
  await expect(page.locator('.entry')).toHaveCount(9)
  await expect(page.locator('.amount')).toHaveText(['₹11.25 Cr', '₹1.02 Cr'])
  await btn(page, '2015–2016').click()
  await expect(page.locator('.entry')).toHaveCount(1)
  await expect(page.locator('.amount')).toHaveText(['₹18.4 L', '−₹3.1 L'])
})
