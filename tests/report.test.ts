import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { compact, makeReport, money } from '../src/report.ts'
import { reviewedCopy } from '../src/story.ts'

const input = JSON.parse(readFileSync(new URL('../public/filings.json', import.meta.url), 'utf8'))
const report = makeReport(input)
const replace = (filings: unknown[]) => ({ ...input, filings })

test('reviewed narrative only appears for the supplied report', () => {
  assert.equal(reviewedCopy(input), true)
  assert.equal(reviewedCopy(replace([])), false)
})

test('identical dates canonicalise before deduplication', () => {
  assert.equal(report.total, 19)
  assert.equal(report.filings.length, 18)
  assert.deepEqual(report.filings.find((f) => f.id === 'S1081')?.dates, [
    '29/10/2019',
    '2019-10-29',
  ])
  assert.equal(report.years[2].filings.length, 2)
})

test('all financial years have correct rupee totals, including losses and the gap', () => {
  assert.deepEqual(
    report.years.map((y) => [y.year, y.accounts?.revenue, y.accounts?.profit]),
    [
      [2016, 1840000, -310000],
      [2017, 9640000, 410000],
      [2018, 21470000, 1820000],
      [2019, 19830000, -2260000],
      [2020, undefined, undefined],
      [2021, 41290000, 2980000],
      [2022, 63800000, 5400000],
      [2023, 891000, 77000],
      [2024, 112460000, 10230000],
    ],
  )
  assert.equal(money(-2260000), '−₹22,60,000')
  assert.equal(compact(112460000), '₹11.25 Cr')
  assert.equal(compact(10230000), '₹1.02 Cr')
  assert.equal(compact(77000), '₹77,000')
})

test('revision, uncertainty and event grouping survive out-of-order input', () => {
  const r = makeReport(replace([...input.filings].reverse()))
  assert.equal(r.years[5].accounts?.id, 'S1171')
  assert.equal(r.years[5].previous?.id, 'S1166')
  assert.equal(r.checks.length, 3)
  assert.equal(r.years[7].unusual, true)
  assert.equal(r.years[4].filings.length, 2)
  assert.deepEqual(
    r.years[3].filings.map((f) => f.id),
    ['S1190', 'S1102', 'S1129'],
  )
  assert.match(r.checks[2].text, /S1190 and S1102/)
})

test('empty, malformed and partial inputs stay distinct', () => {
  assert.throws(() => makeReport(null), /invalid format/)
  assert.throws(() => makeReport({ company: '', filings: [] }))
  assert.deepEqual(makeReport(replace([])).years, [])
  const valid = input.filings[1]
  const r = makeReport(
    replace([
      null,
      {},
      valid,
      { ...valid, id: 'bad', filed: '2024-02-31' },
      { ...valid, id: 'currency', unit: 'unknown' },
      { ...valid, id: 'missing', profit: null },
    ]),
  )
  assert.equal(r.filings.length, 1)
  assert.equal(r.checks.length, 5)
})

test('conflicting IDs are excluded and disclosed', () => {
  const a = input.filings[1]
  const r = makeReport(replace([a, { ...a, profit: 0 }]))
  assert.equal(r.filings.length, 0)
  assert.match(r.checks[0].text, /Conflicting/)
})

test('long lists preserve all distinct records without fabricating years', () => {
  const r = makeReport(
    replace(Array.from({ length: 5000 }, (_, i) => ({ ...input.filings[2], id: String(i) }))),
  )
  assert.equal(r.filings.length, 5000)
  assert.equal(r.years.length, 1)
  assert.equal(r.years[0].accounts, undefined)
})

test('March and April events use distinct financial years, accounts use stated period', () => {
  const records = [
    { ...input.filings[0], id: 'march', filed: '2020-03-31' },
    { ...input.filings[0], id: 'april', filed: '2020-04-01' },
    { ...input.filings[1], filed: '2021-07-01', financial_year: '2019-20', revenue: 0, profit: 0 },
  ]
  const r = makeReport(replace(records))
  assert.deepEqual(
    r.years.map((y) => y.filings.map((f) => f.id)),
    [['march', 'S1014'], ['april']],
  )
  assert.equal(r.years[0].accounts?.revenue, 0)
  assert.equal(compact(r.years[0].accounts?.profit), '₹0')
})

test('two conflicting accounts without a revision are never silently merged', () => {
  const base = input.filings[1]
  const r = makeReport(replace([base, { ...base, id: 'second', filed: '2017-12-30', profit: 0 }]))
  assert.equal(r.filings.length, 2)
  assert.equal(r.years[0].accounts, undefined)
  assert.match(r.checks[0].text, /Figures withheld/)
})

test('a normal neighbouring year does not trigger a false unit warning', () => {
  const rows = structuredClone(input.filings)
  rows.at(-2).unit = 'crores'
  const r = makeReport(replace(rows))
  assert.equal(r.years[7].unusual, false)
  assert.equal(r.checks.length, 2)
})
