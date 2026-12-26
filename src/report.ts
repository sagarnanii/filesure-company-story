const units = { rupees: 1, lakhs: 100_000, crores: 10_000_000 } as const
type Unit = keyof typeof units
export type Filing = {
  id: string
  form: string
  date: string
  dates: string[]
  year: number
  detail: string
  revised: boolean
  unit?: Unit
  revenue?: number
  profit?: number
  lender?: string
  amount?: number
}
export type Year = {
  year: number
  filings: Filing[]
  accounts?: Filing
  previous?: Filing
  unusual: boolean
  comparison?: { before: number; after: number }
}
export type Note = { title: string; text: string }
export type Report = {
  company: string
  total: number
  filings: Filing[]
  years: Year[]
  checks: Note[]
  method: Note[]
  sample: boolean
}

export const fy = (year: number) => `${year}–${String(year + 1).slice(-2)}`
const digits = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
export const money = (v?: number) =>
  v == null ? '—' : (v < 0 ? '−₹' : '₹') + digits.format(Math.abs(v))
export function fullAmount(v: number) {
  if (Math.abs(v) >= units.crores) return money(v / units.crores) + ' crore'
  if (Math.abs(v) >= units.lakhs) return money(v / units.lakhs) + ' lakh'
  return money(v)
}
export const compact = (v?: number) => {
  if (v == null) return 'Unavailable'
  const abs = Math.abs(v)
  const prefix = v < 0 ? '−₹' : '₹'
  if (abs >= units.crores) return prefix + (abs / units.crores).toFixed(2) + ' Cr'
  if (abs >= units.lakhs) return prefix + digits.format(abs / units.lakhs) + ' L'
  return money(v)
}
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
export const displayDate = (date: string) => dateFormat.format(new Date(date))
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)
const text = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
const number = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER
const count = (v: unknown): v is number => number(v) && Number.isInteger(v) && v >= 0

function parseDate(value: string) {
  const iso = value.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, '$3-$2-$1')
  if (
    !/^\d{4}-\d\d-\d\d$/.test(iso) ||
    !Number.isFinite(Date.parse(iso)) ||
    new Date(iso).toISOString().slice(0, 10) !== iso
  )
    throw Error('Invalid filing date.')
  return iso
}

function parseFiling(row: Record<string, unknown>, id: string): Filing {
  const { form, filed, financial_year: period } = row
  if (!text(form) || !text(filed)) throw Error('Missing form or filing date.')
  const date = parseDate(filed)
  let year = Number(date.slice(0, 4)) - (Number(date.slice(5, 7)) < 4 ? 1 : 0)
  if (period != null) {
    const start = text(period) ? Number(period.slice(0, 4)) : NaN
    if (
      !text(period) ||
      !Number.isInteger(start) ||
      start < 1000 ||
      fy(start) !== period.replace('-', '–')
    )
      throw Error('Invalid financial year.')
    year = start
  } else if (form === 'Accounts' || form === 'Annual return') throw Error('Missing financial year.')
  if (year < 1000) throw Error('Invalid filing year.')
  const f: Filing = {
    id,
    form,
    year,
    date,
    dates: [filed],
    detail: '',
    revised: row.note === 'Revised',
  }
  switch (form) {
    case 'Accounts': {
      const { unit, revenue, profit } = row
      if (!text(unit) || !Object.hasOwn(units, unit)) throw Error('Unknown currency unit.')
      f.unit = unit as Unit
      const factor = units[f.unit]
      if (
        !number(revenue) ||
        !number(profit) ||
        !number(revenue * factor) ||
        !number(profit * factor)
      )
        throw Error('Invalid revenue or profit.')
      // Round once to the nearest paise, before calculating margins.
      f.revenue = Math.round(revenue * factor * 100) / 100
      f.profit = Math.round(profit * factor * 100) / 100
      const shown = (n: number) =>
        money(n) + (unit === 'rupees' ? '' : unit === 'lakhs' ? ' lakh' : ' crore')
      f.detail = `Revenue ${shown(revenue)} · ${profit < 0 ? 'Loss' : 'Profit'} ${shown(Math.abs(profit))}`
      break
    }
    case 'Annual return':
      if (!count(row.shareholders)) throw Error('Invalid shareholder count.')
      f.detail = digits.format(row.shareholders) + ' shareholders'
      break
    case 'Incorporation':
      if (!Array.isArray(row.directors) || !row.directors.every(text) || !number(row.capital_inr))
        throw Error('Invalid directors or capital.')
      f.detail = row.directors.join(' and ') + ' · Capital ' + money(row.capital_inr)
      break
    case 'Share allotment':
      if (!count(row.shares) || !number(row.raised_inr))
        throw Error('Invalid shares or amount raised.')
      f.detail = digits.format(row.shares) + ' shares · ' + money(row.raised_inr) + ' raised'
      break
    case 'Loan registered':
    case 'Loan repaid':
      if (!text(row.lender) || !number(row.amount_inr))
        throw Error('Invalid loan amount or lender.')
      f.lender = row.lender
      f.amount = row.amount_inr
      f.detail = f.lender + ' · ' + money(f.amount)
      break
    case 'Director joined':
    case 'Director left':
      if (!text(row.name)) throw Error('Missing director name.')
      f.detail = row.name
      break
    default:
      f.detail = text(row.note) ? row.note : 'No additional details supplied.'
  }
  return f
}

export function makeReport(data: unknown): Report {
  if (!object(data) || !text(data.company) || !Array.isArray(data.filings))
    throw Error(
      'The supplied data has an invalid format. Check that the company record contains a list of filings.',
    )
  const checks: Note[] = [],
    method: Note[] = []
  const unique = new Map<string, Filing>()
  const conflicts = new Set<string>()
  const duplicates: string[] = []
  const originals = new Map<string, string>()
  for (const [index, row] of data.filings.entries()) {
    if (!object(row) || !text(row.id)) {
      checks.push({
        title: 'Row ' + (index + 1),
        text: 'Missing filing ID. This row was excluded.',
      })
      continue
    }
    const id = row.id
    if (conflicts.has(id)) continue
    try {
      const filing = parseFiling(row, id)
      const canonical = JSON.stringify({ ...row, filed: filing.date }, Object.keys(row).sort())
      const existing = unique.get(id)
      if (!existing) {
        unique.set(id, filing)
        originals.set(id, canonical)
      } else if (originals.get(id) === canonical) {
        existing.dates.push(filing.dates[0])
      } else {
        conflicts.add(id)
        unique.delete(id)
        checks.push({ title: id, text: 'Conflicting filings share this ID. Both were excluded.' })
      }
    } catch (error) {
      checks.push({ title: id, text: (error as Error).message + ' This row was excluded.' })
    }
  }
  const filings = [...unique.values()].sort((a, b) => a.date.localeCompare(b.date))
  const byYear = new Map<number, Filing[]>()
  for (const f of filings) {
    if (f.dates.length > 1) {
      duplicates.push(
        `We counted ${f.id} once. The entries match after reading ${f.dates.join(' and ')} as the same day.`,
      )
      f.detail +=
        ' · ' +
        (f.dates.length === 2 ? 'Two' : f.dates.length) +
        ' matching rows dated ' +
        f.dates.join(' and ')
    }
    if (!byYear.has(f.year)) byYear.set(f.year, [])
    byYear.get(f.year)!.push(f)
  }
  method.push({
    title: 'Dates and duplicates',
    text: [
      ...duplicates,
      'We used the stated financial year for accounts and annual returns, and the filing date for other events.',
    ].join(' '),
  })
  const keys = Array.from(byYear.keys()).sort((a, b) => a - b)
  const years: Year[] = []
  for (let year = keys[0]; year <= keys[keys.length - 1]; year++) {
    const rows = byYear.get(year) ?? []
    const statements = rows.filter((r) => r.form === 'Accounts')
    let accounts = statements.at(-1)
    const previous = statements.at(-2)
    if (previous && accounts) {
      if (accounts.revised && accounts.date > previous.date) {
        previous.detail += ' · Replaced by ' + accounts.id
        method.push({
          title: 'Revised accounts',
          text: `For FY ${fy(year)} we used ${accounts.id}, marked revised, in place of ${previous.id}. Both remain in the filing list.`,
        })
      } else {
        accounts = undefined
        checks.push({
          title: 'FY ' + fy(year),
          text: 'Multiple accounts without a clear revision. Figures withheld.',
        })
      }
    }
    years.push({ year, filings: rows, accounts, previous, unusual: false })
  }
  for (const [i, y] of years.entries()) {
    const before = years[i - 1]?.accounts?.revenue,
      after = years[i + 1]?.accounts?.revenue
    const a = y.accounts
    if (
      a &&
      a.revenue != null &&
      before &&
      after &&
      a.revenue > 0 &&
      a.revenue * 10 < Math.min(before, after)
    ) {
      y.unusual = true
      y.comparison = { before, after }
      a.detail += ' · Check unit'
      checks.unshift({
        title: 'FY ' + fy(y.year) + ' · Unusual figures',
        text: `${a.id} reports both values in ${a.unit}. We kept them as filed and left out year-on-year comparisons involving that year.`,
      })
    }
    if (!a && !y.previous) {
      const board = y.filings.some((f) => f.form.startsWith('Director '))
      checks.push({
        title: 'FY ' + fy(y.year) + ' · Accounts missing',
        text:
          (board
            ? 'The supplied records show a board change but no accounts.'
            : 'No accounts were supplied.') + ' A dashed gap means the figures are unknown.',
      })
    }
  }
  const paid = new Map<string, Filing>()
  for (const f of filings) {
    const key = JSON.stringify([f.lender, f.amount])
    if (f.form === 'Loan repaid') paid.set(key, f)
    const earlier = paid.get(key)
    if (f.form === 'Loan registered' && earlier && earlier.date < f.date) {
      checks.push({
        title: 'FY ' + fy(f.year) + ' · Loan dates',
        text: `${f.lender} appears in a repayment filing before a registration for the same ${fullAmount(f.amount!)}. There’s no loan ID to link ${earlier.id} and ${f.id}, so we show both dates and leave the balance unknown.`,
      })
    }
  }
  method.push({
    title: 'Currency and rounding',
    text: 'We converted all amounts to rupees before calculating profit margins. Charts round to lakhs or crores. The table shows exact amounts. Shareholder counts appear only where a return is available.',
  })
  return {
    company: data.company,
    total: data.filings.length,
    filings,
    years,
    checks,
    method,
    sample: data.note === 'This company and every figure are made up.',
  }
}
