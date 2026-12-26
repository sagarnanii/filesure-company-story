import { useEffect, useState, type PointerEvent } from 'react'
import { ChartColumn, Table2, CircleAlert, TriangleAlert } from 'lucide-react'
import { compact, fullAmount, fy, money, type Year } from './report'
import { Disclosure } from './Disclosure'

type Metric = 'revenue' | 'profit'
const labels = { revenue: 'Revenue', profit: 'Profit' }
const lakh = 100000

function axis(years: Year[], metric: Metric) {
  const values = years.map((y) => y.accounts?.[metric] ?? 0)
  const max = Math.max(...values, 0)
  const min = Math.min(...values, 0)
  // Keep the reviewed tick intervals for this scale, expand for other files.
  if (metric === 'revenue' && max >= 800 * lakh && max <= 1200 * lakh && min === 0)
    return { top: 1200 * lakh, bottom: 0, ticks: [1200, 800, 400, 0].map((n) => n * lakh) }
  if (metric === 'profit' && max >= 100 * lakh && max <= 110 * lakh && min >= -25 * lakh)
    return { top: 110 * lakh, bottom: -30 * lakh, ticks: [100, 50, 0, -25].map((n) => n * lakh) }
  const step = Math.max(1, Math.ceil((max - min) / 3))
  const top = Math.max(step, Math.ceil(max / step) * step)
  const bottom = Math.floor(min / step) * step
  return {
    top,
    bottom,
    ticks: Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, i) => top - i * step),
  }
}

type PlotProps = {
  metric: Metric
  years: Year[]
  selection: number
  hover: { metric: Metric; index: number } | null
  select: (index: number) => void
  preview: (hover: PlotProps['hover']) => void
}

function Plot({ metric, years, selection, hover, select, preview }: PlotProps) {
  const [keyboard, setKeyboard] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  // A mouse hover can open a tooltip even while focus is elsewhere.
  const hovering = hover?.metric === metric
  useEffect(() => {
    if (!hovering) return
    const dismiss = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDismissed(true)
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [hovering])
  const index = hover?.index ?? selection
  const year = years[index]
  const title = labels[metric]
  const value = year.accounts?.[metric]
  const { top, bottom, ticks } = axis(years, metric)
  const pos = (v: number) => ((top - v) / (top - bottom)) * 100
  const description = (y: Year) => {
    const v = y.accounts?.[metric]
    return `FY ${fy(y.year)}, ${v == null ? 'No accounts' : money(v)}${y.unusual ? ', check unit' : ''}`
  }
  function pointerIndex(event: PointerEvent<HTMLInputElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    return Math.max(
      0,
      Math.min(
        years.length - 1,
        Math.floor(((event.clientX - rect.left) / rect.width) * years.length),
      ),
    )
  }

  return (
    <article className={'card metric ' + metric} aria-label={title}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-medium">
          <span className="key" />
          {title}
        </h3>
        <span className="caption">FY {fy(year.year)}</span>
      </div>
      <div className={'amount ' + (value != null && value < 0 ? 'negative' : '')}>
        {compact(value)}
      </div>
      <div className="plot">
        <div aria-hidden="true" className="plot-area">
          {ticks.map((v) => (
            <div
              key={v}
              className={'gridline ' + (v === 0 ? 'baseline' : '')}
              style={{ top: pos(v) + '%' }}
            >
              <span>{v === 0 ? '0' : compact(v).replace('.00 Cr', ' Cr')}</span>
            </div>
          ))}
          <div className="absolute inset-0 flex">
            {years.map((y, i) => {
              const val = y.accounts?.[metric]
              const height = (Math.abs(val ?? 0) / (top - bottom)) * 100
              return (
                <div
                  key={y.year}
                  className={
                    'slot ' +
                    (i === index ? 'active ' : '') +
                    (i === years.length - 1 ? 'latest' : '')
                  }
                >
                  {val == null ? (
                    <div className="gap-marker">
                      <span>No accounts</span>
                    </div>
                  ) : (
                    <>
                      {val !== 0 && (
                        <div
                          className={'bar ' + (val < 0 ? 'loss' : '')}
                          style={{ top: pos(Math.max(val, 0)) + '%', height: height + '%' }}
                        />
                      )}
                      {y.unusual && (
                        <CircleAlert
                          className="flag"
                          size={16}
                          style={{ bottom: 100 - pos(Math.max(val, 0)) + '%' }}
                        />
                      )}
                    </>
                  )}
                  <span className="tick">’{fy(y.year).slice(-2)}</span>
                </div>
              )
            })}
          </div>
          {!dismissed && (hovering || (!hover && keyboard)) && (
            <div
              className="tip"
              style={{
                left: 'clamp(55px, ' + ((index + 0.5) / years.length) * 100 + '%, 100% - 55px)',
                bottom:
                  'calc(' +
                  Math.max(0, 100 - pos(Math.max(0, value ?? 0))) +
                  '% + ' +
                  (year.unusual ? 36 : 12) +
                  'px)',
              }}
            >
              <span>FY {fy(year.year)}</span>
              <strong>{value == null ? 'No accounts' : money(value)}</strong>
              {year.unusual && <span className="warning-text">Check unit</span>}
            </div>
          )}
        </div>
        {/* A single chart-sized scrubber gives each plot a large touch surface and native arrow-key controls. */}
        <input
          type="range"
          className="scrubber"
          min="0"
          max={years.length - 1}
          step="1"
          value={selection}
          style={{ '--slots': years.length } as React.CSSProperties}
          aria-label={title + ' by financial year'}
          aria-valuetext={description(years[selection])}
          onChange={(e) => select(Number(e.target.value))}
          onFocus={(e) => setKeyboard(e.currentTarget.matches(':focus-visible'))}
          onBlur={() => {
            setKeyboard(false)
            setDismissed(false)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setDismissed(true)
              preview(null)
            } else {
              setKeyboard(true)
              setDismissed(false)
              preview(null)
            }
          }}
          onPointerDown={(e) => {
            setKeyboard(false)
            setDismissed(false)
            select(pointerIndex(e))
          }}
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse') {
              const i = pointerIndex(e)
              if (hover?.index !== i) setDismissed(false)
              preview({ metric, index: i })
            }
          }}
          onPointerLeave={() => {
            preview(null)
            setDismissed(false)
          }}
        />
      </div>
    </article>
  )
}

function ExactTable({ years }: { years: Year[] }) {
  return (
    <div className="card data-table">
      <table className="w-full text-right">
        <caption className="sr-only">
          Annual revenue and profit in rupees, and profit margin
        </caption>
        <thead>
          <tr>
            <th scope="col">FY</th>
            <th scope="col">Revenue</th>
            <th scope="col">Profit</th>
            <th scope="col">Margin</th>
          </tr>
        </thead>
        <tbody>
          {years.map(({ year, accounts: a, unusual }) => (
            <tr key={year}>
              <th scope="row">
                <span>
                  {fy(year)}
                  {unusual && (
                    <CircleAlert
                      size={15}
                      className="inline ml-1 warning-text"
                      aria-label="Check unit"
                      role="img"
                    />
                  )}
                </span>
              </th>
              <td data-label="Revenue">{money(a?.revenue)}</td>
              <td data-label="Profit" className={(a?.profit ?? 0) < 0 ? 'negative' : ''}>
                {money(a?.profit)}
              </td>
              <td data-label="Margin">
                {a?.revenue && a.profit != null
                  ? ((a.profit / a.revenue) * 100).toFixed(2) + '%'
                  : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Warning({ item }: { item: Year }) {
  const { accounts: a, year, comparison } = item
  if (!a || !comparison || a.revenue == null || a.profit == null) return null
  return (
    <Disclosure
      variant="warning"
      label={
        <>
          <TriangleAlert className="warning-text" aria-hidden size={22} />
          <span>
            <strong>Check FY {fy(year)}.</strong> The filing lists {fullAmount(a.revenue)} in
            revenue and {fullAmount(a.profit)} in profit. Both figures are unusually low.
          </span>
        </>
      }
    >
      <p>
        Filing {a.id} uses {a.unit}. Revenue in the years either side was{' '}
        {fullAmount(comparison.before)} and {fullAmount(comparison.after)}. The unit may be wrong,
        so we’ve kept both amounts as filed and omitted growth rates that depend on them.
      </p>
    </Disclosure>
  )
}

export function Financials({ years }: { years: Year[] }) {
  const [table, setTable] = useState(false)
  const [selection, setSelection] = useState(years.length - 1)
  const [hover, preview] = useState<PlotProps['hover']>(null)
  const gap = years.filter((y) => !y.accounts)
  return (
    <section aria-labelledby="financials">
      <div className="section-head">
        <h2 id="financials">Financials</h2>
        <div className="segmented" role="group" aria-label="Financial view" data-table={table}>
          <button aria-pressed={!table} onClick={() => setTable(false)}>
            <ChartColumn size={16} aria-hidden />
            Chart
          </button>
          <button
            aria-pressed={table}
            onClick={() => {
              preview(null)
              setTable(true)
            }}
          >
            <Table2 size={16} aria-hidden />
            Table
          </button>
        </div>
      </div>
      {table ? (
        <ExactTable years={years} />
      ) : (
        <div className="plots grid grid-cols-1 gap-4 min-[800px]:grid-cols-2 min-[960px]:gap-6">
          {(['revenue', 'profit'] as const).map((metric) => (
            <Plot
              key={metric}
              {...{ metric, years, selection, hover, select: setSelection, preview }}
            />
          ))}
        </div>
      )}
      <div className="caption flex flex-wrap items-center justify-between gap-2 mt-4">
        <span>Financial year ending in March</span>
        {!!gap.length &&
          (table ? (
            <span>— No accounts supplied for {gap.map((y) => 'FY ' + fy(y.year)).join(', ')}</span>
          ) : (
            <span className="flex items-center gap-2">
              <i className="dash-key" />
              Missing accounts
            </span>
          ))}
      </div>
      {years.map((y) => y.unusual && <Warning key={y.year} item={y} />)}
    </section>
  )
}
