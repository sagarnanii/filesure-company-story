import {
  Building2,
  TrendingUp,
  Layers,
  TrendingDown,
  Users,
  FilePenLine,
  ChartNoAxesCombined,
  TriangleAlert,
  Flag,
  Files,
} from 'lucide-react'
import type { Year } from './report'

// Editorial copy describes the supplied example only. Use neutral, filing-derived
// headings if a replacement dataset has not been reviewed yet.
export function reviewedCopy(data: unknown) {
  // A content version for the reviewed article, including on HTTP phone previews.
  const input = JSON.stringify(data)
  if (!input || input.length !== 2423) return false
  let version = 0
  for (let i = 0; i < input.length; i++) {
    version = (Math.imul(version, 31) + input.charCodeAt(i)) >>> 0
  }
  return version === 537752525
}

export const intro =
  'Tarangini started with ₹1 lakh in capital in 2016. It first turned a profit in FY 2017–18, posted a loss in FY 2019–20 and earned over ₹1 crore in profit in FY 2024–25.'

const narrative: Record<number, [typeof Building2, string, string]> = {
  2016: [
    Building2,
    'The company starts with ₹1 lakh',
    'Meera Joshi and Arvind Rao were the first directors. The company incorporated on 11 July 2016 and reported two shareholders in its first annual return.',
  ],
  2017: [
    TrendingUp,
    'Tarangini turns its first profit',
    'Revenue rose from ₹18.4 lakh to ₹96.4 lakh. The company reported two shareholders again.',
  ],
  2018: [
    Layers,
    'A share allotment raises ₹45 lakh',
    'Tarangini allotted 15,000 shares. Revenue crossed ₹2 crore. We counted the duplicate accounts entry once.',
  ],
  2019: [
    TrendingDown,
    'Revenue slips and the company loses ₹22.6 lakh',
    'Two filings name Sample Bank and ₹1.2 crore. The repayment was filed on 30 June 2019, before the registration on 20 January 2020. They may refer to different loans.',
  ],
  2020: [
    Users,
    'The board changes. Accounts are missing.',
    'On 2 December 2020, filings record Arvind Rao leaving and Farah Khan joining the board. No accounts for this financial year appear in the supplied data.',
  ],
  2021: [
    FilePenLine,
    'Revised accounts show a ₹29.8 lakh profit',
    'The December revision raised revenue from ₹402.9 lakh to ₹412.9 lakh and lowered profit from ₹31.5 lakh to ₹29.8 lakh.',
  ],
  2022: [
    ChartNoAxesCombined,
    'Revenue crosses ₹6 crore',
    'The annual return lists five shareholders, up from two in the FY 2017–18 return.',
  ],
  2023: [
    TriangleAlert,
    'Reported figures need a closer look',
    'The filing gives revenue of ₹8.91 lakh and profit of ₹77,000. We kept the reported unit because the records do not confirm a correction.',
  ],
  2024: [
    Flag,
    'Profit passes ₹1 crore',
    'Revenue and profit were the highest in the available accounts. The company earned about ₹9.10 in profit for every ₹100 of revenue.',
  ],
}

export function chapter(y: Year, reviewed: boolean): [typeof Building2, string, string] {
  if (reviewed && narrative[y.year]) return narrative[y.year]
  const forms = new Set(y.filings.map((f) => f.form))
  return [Files, [...forms].join(' · ') || 'No filings to display', '']
}
