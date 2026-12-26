import { useEffect, useRef, useState } from 'react'
import {
  ArrowDownUp,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Files,
  CircleAlert,
  ListChecks,
} from 'lucide-react'
import {
  displayDate,
  fy,
  makeReport,
  money,
  type Filing,
  type Note,
  type Report,
  type Year,
} from './report'
import { chapter, intro, reviewedCopy } from './story'
import { Disclosure } from './Disclosure'
import { Financials } from './Financials'

function Records({ rows, years }: { rows: Filing[]; years: Year[] }) {
  const [page, setPage] = useState(0)
  const size = 20
  const start = page * size
  const originals = new Set(years.map((y) => y.previous))
  return (
    <>
      <ul className="record-list">
        {rows.slice(start, start + size).map((f) => {
          const statement = f.revised
            ? 'Revised accounts'
            : originals.has(f)
              ? 'Original accounts'
              : f.form
          return (
            <li key={f.id}>
              <div className="flex flex-wrap gap-x-4 gap-y-1 items-baseline justify-between">
                <strong>
                  {statement}
                  {(f.form === 'Accounts' || f.form === 'Annual return') && ' · FY ' + fy(f.year)}
                </strong>
                <span className="caption">{f.id}</span>
              </div>
              <p>
                {displayDate(f.date)} · {f.detail}
              </p>
            </li>
          )
        })}
      </ul>
      {rows.length > size && (
        <Pages page={page} pages={Math.ceil(rows.length / size)} change={setPage} />
      )}
    </>
  )
}

function Pages({
  page,
  pages,
  change,
}: {
  page: number
  pages: number
  change: (page: number) => void
}) {
  return (
    <div className="pager flex items-center gap-4 justify-center mt-4">
      <button disabled={!page} aria-label="Previous page" onClick={() => change(page - 1)}>
        <ChevronLeft />
      </button>
      <span className="caption">
        {page + 1} / {pages}
      </span>
      <button disabled={page === pages - 1} aria-label="Next page" onClick={() => change(page + 1)}>
        <ChevronRight />
      </button>
    </div>
  )
}

function Timeline({ years, reviewed }: { years: Year[]; reviewed: boolean }) {
  const [reverse, setReverse] = useState(false)
  return (
    <section aria-labelledby="timeline">
      <div className="section-head">
        <h2 id="timeline">Year by year</h2>
        <button className="action" onClick={() => setReverse(!reverse)}>
          <ArrowDownUp size={17} aria-hidden />
          {reverse ? 'Newest first' : 'Oldest first'}
        </button>
      </div>
      <div className="card group-list">
        {(reverse ? [...years].reverse() : years).map((y) => {
          const [Icon, title, copy] = chapter(y, reviewed)
          const account = y.accounts
          const loss = (account?.profit ?? 0) < 0
          return (
            <Disclosure
              key={y.year}
              variant="entry"
              initial={y === years[0]}
              label={
                <>
                  <span className="year">FY {fy(y.year)}</span>
                  <Icon className={y.unusual ? 'warning-text' : 'symbol'} size={22} aria-hidden />
                  <span className="headline">{title}</span>
                </>
              }
            >
              <div className="story-body">
                {copy && <p>{copy}</p>}
                <p className="figures">
                  {account ? (
                    <>
                      Revenue {money(account.revenue)} · {loss ? 'Loss' : 'Profit'}{' '}
                      {money(Math.abs(account.profit!))}
                    </>
                  ) : (
                    'Revenue and profit unavailable'
                  )}
                </p>
                {y.filings.length > 0 && (
                  <Disclosure
                    variant="evidence"
                    label={
                      <span>
                        View filings ·{' '}
                        {y.filings
                          .map((f) => f.id)
                          .slice(0, 8)
                          .join(', ')}
                        {y.filings.length > 8 && '…'}
                      </span>
                    }
                  >
                    <Records rows={y.filings} years={[y]} />
                  </Disclosure>
                )}
              </div>
            </Disclosure>
          )
        })}
      </div>
    </section>
  )
}

function Notes({ report }: { report: Report }) {
  const content = (notes: Note[]) => (
    <div className="note-content">
      {notes.map((n, i) => (
        <div key={i}>
          <strong>{n.title}</strong>
          <p>{n.text}</p>
        </div>
      ))}
    </div>
  )
  return (
    <section aria-labelledby="notes">
      <h2 id="notes" className="mb-6">
        Data notes
      </h2>
      <div className="card group-list">
        {!!report.checks.length && (
          <Disclosure
            variant="note"
            label={
              <>
                <CircleAlert size={22} className="warning-text" aria-hidden />
                <span>
                  {report.checks.length} {report.checks.length === 1 ? 'thing' : 'things'} to check
                </span>
              </>
            }
          >
            {content(report.checks)}
          </Disclosure>
        )}
        <Disclosure
          variant="note"
          label={
            <>
              <ListChecks size={22} className="symbol" aria-hidden />
              <span>How we prepared the figures</span>
            </>
          }
        >
          {content(report.method)}
        </Disclosure>
      </div>
    </section>
  )
}

function Story({ report, reviewed }: { report: Report; reviewed: boolean }) {
  const { company, years, filings, total, sample } = report
  const [sources, setSources] = useState(false)
  const [page, setPage] = useState(Math.max(0, Math.ceil(years.length / 9) - 1))
  const pageCount = Math.ceil(years.length / 9)
  // Keep the most recent nine years together if the oldest page is partial.
  const pageStart = (i: number) => Math.max(0, years.length - (pageCount - i) * 9)
  const range = years.slice(pageStart(page), pageStart(page + 1))
  const offset = useRef(0)
  const trigger = useRef<HTMLButtonElement>(null)
  const sourceTitle = useRef<HTMLHeadingElement>(null)
  function switchView() {
    if (!sources) offset.current = window.scrollY
    setSources(!sources)
    requestAnimationFrame(() => {
      if (!sources) {
        sourceTitle.current?.focus({ preventScroll: true })
        if (
          sourceTitle.current &&
          sourceTitle.current.getBoundingClientRect().bottom > window.innerHeight - 100
        ) {
          sourceTitle.current.scrollIntoView()
        } else window.scrollTo(0, 0)
      } else {
        trigger.current?.focus({ preventScroll: true })
        window.scrollTo(0, offset.current)
      }
    })
  }
  return (
    <>
      <header>
        <div className="shell flex items-center justify-between gap-2">
          <div className="brand flex items-center">
            <div className="wordmark">
              <img width="20" height="22" src={import.meta.env.BASE_URL + 'mark.svg'} alt="" />
              FILESURE
            </div>
            {sample && <span className="caption">Sample report</span>}
          </div>
          {!!filings.length && (
            <button
              ref={trigger}
              className="pill"
              aria-expanded={sources}
              aria-controls="sources"
              onClick={switchView}
            >
              {sources ? <ArrowLeft size={17} aria-hidden /> : <Files size={17} aria-hidden />}
              {sources
                ? 'Company story'
                : filings.length + (filings.length === 1 ? ' filing' : ' filings')}
            </button>
          )}
        </div>
      </header>
      <main className="shell">
        <div className="hero">
          <div className="eyebrow">Company story</div>
          <h1>{company}</h1>
          {reviewed && (
            <p>
              {intro.split(/(FY \d{4}–\d{2})/).map((part, i) =>
                i % 2 ? (
                  <span key={i} className="whitespace-nowrap">
                    {part}
                  </span>
                ) : (
                  part
                ),
              )}
            </p>
          )}
          <img
            className="parcels"
            width="352"
            height="272"
            src={import.meta.env.BASE_URL + 'parcels.svg'}
            alt=""
          />
        </div>
        <section hidden={!sources} id="sources">
          <div className="section-head">
            <h2 ref={sourceTitle} tabIndex={-1}>
              Source filings
            </h2>
            <button className="action" onClick={switchView}>
              <ArrowLeft size={17} aria-hidden />
              Back to story
            </button>
          </div>
          <p className="caption mb-6">
            {total} input rows · {filings.length} distinct filings · Filing dates shown
          </p>
          {sources && (
            <div className="card">
              <Records rows={[...filings].reverse()} years={years} />
            </div>
          )}
        </section>
        <div hidden={sources} className="story">
          {!filings.length && (
            <section className="card empty">
              <h2>No filings to display</h2>
              <p>
                {total
                  ? 'No usable filings were found. See Data notes for details.'
                  : 'The company record contains no filings. Revenue, profit and company events are unavailable.'}
              </p>
            </section>
          )}
          {years.length > 9 && (
            <nav className="ranges" aria-label="Financial years">
              {Array.from({ length: pageCount }, (_, i) => (
                <button
                  className="pill"
                  key={i}
                  aria-pressed={page === i}
                  onClick={() => setPage(i)}
                >
                  {years[pageStart(i)].year}–{years[pageStart(i + 1) - 1].year + 1}
                </button>
              ))}
            </nav>
          )}
          {!!range.length && (
            <>
              <Financials key={page} years={range} />
              <Timeline years={range} reviewed={reviewed} />
            </>
          )}
          {!!total && <Notes report={report} />}
        </div>
        <footer className="caption">
          {sample && 'This example uses a fictional company and figures. '}
          {!!filings.length && 'Latest filing dated ' + displayDate(filings.at(-1)!.date) + '.'}
        </footer>
      </main>
    </>
  )
}

export default function App() {
  const [data, setData] = useState<{ report: Report; reviewed: boolean }>()
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      const response = await fetch(import.meta.env.BASE_URL + 'filings.json', {
        signal: controller.signal,
      })
      if (!response.ok) throw Error('The filings file is unavailable. Please try again.')
      const json: unknown = JSON.parse(await response.text())
      const report = makeReport(json)
      const reviewed = reviewedCopy(json)
      document.title = report.company + ' · Company story · FileSure'
      setData({ report, reviewed })
    }
    load().catch((e) => {
      if (controller.signal.aborted) return
      if (e instanceof SyntaxError) setError('The supplied file contains invalid JSON.')
      else if (e instanceof TypeError)
        setError('We couldn’t load the filings. Check your connection and try again.')
      else setError(e.message)
    })
    return () => controller.abort()
  }, [attempt])
  if (data) return <Story {...data} />
  if (error)
    return (
      <main className="shell py-16">
        <div className="card empty" role="alert">
          <h1>We couldn’t read the filings</h1>
          <p>{error}</p>
          <button
            className="pill mt-4"
            onClick={() => {
              setError('')
              retry(attempt + 1)
            }}
          >
            Try again
          </button>
        </div>
      </main>
    )
  return (
    <main className="shell py-16" role="status">
      Loading filings…
    </main>
  )
}
