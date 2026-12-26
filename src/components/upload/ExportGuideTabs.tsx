import { Tabs } from '@base-ui/react/tabs';
import { Building2, FileCheck2, KeyRound, Smartphone } from 'lucide-react';

interface GuideItem {
  id: 'phonepe' | 'gpay' | 'paytm' | 'bank';
  label: string;
  format: string;
  passwordNote: string;
  steps: string[];
  tip: string;
}

const GUIDES: GuideItem[] = [
  {
    id: 'phonepe',
    label: 'PhonePe',
    format: 'PDF Statement',
    passwordNote: 'Usually unlocked with your 10-digit mobile number (if locked).',
    steps: [
      'Open PhonePe and tap History in the bottom navigation bar.',
      'Tap Download Statement at the top-right corner.',
      'Choose Last 1 Year or a custom date range (e.g., FY 2025–26).',
      'Tap Proceed to save the PDF, then drop it directly above.',
    ],
    tip: 'PhonePe PDFs include exact timestamps and 12-digit UTRs — ideal for late-night & peak-hour cards.',
  },
  {
    id: 'gpay',
    label: 'Google Pay',
    format: 'PDF Statement or Takeout HTML',
    passwordNote: 'In-app PDF statements are usually unlocked by default.',
    steps: [
      'Open Google Pay and scroll down to See transaction history.',
      'Tap the three-dot menu (⋮) next to the search bar and pick Get statement.',
      'Select your date range and download/share the generated PDF.',
      'Alternative: export Google Pay activity from takeout.google.com as My Activity.html.',
    ],
    tip: 'Google Pay PDFs exclude self-transfers automatically. Pair with a bank CSV to capture everything.',
  },
  {
    id: 'paytm',
    label: 'Paytm',
    format: 'PDF or Excel (.xlsx)',
    passwordNote: 'Occasionally protected with your registered mobile number or email.',
    steps: [
      'Open Paytm and go to Balance & History.',
      'Tap the Download statement option at the top-right.',
      'Pick your period (last 6 months, 1 year, or financial year).',
      'Choose Excel (.xlsx) for cleanest parsing or PDF, then drop it above.',
    ],
    tip: 'Paytm Excel statements include exact timestamps, tags, and UPI Ref No in structured columns.',
  },
  {
    id: 'bank',
    label: 'Banks (HDFC / SBI / ICICI)',
    format: 'CSV, Excel (.xls/.xlsx), or PDF',
    passwordNote: 'HDFC: Customer ID · ICICI: first4(name)+DDMM · SBI: last5(mobile)+DDMMYY',
    steps: [
      'Log in to NetBanking (HDFC, SBI, ICICI, Axis, or Kotak).',
      'Open Account Statement and choose your date range (up to 1 year).',
      'Export as CSV or Excel (.xlsx/.xls) — PDF works too.',
      'Drop alongside PhonePe/GPay PDFs; overlapping UPI Ref Nos auto-deduplicate.',
    ],
    tip: 'We automatically skip bank metadata preamble rows and parse UPI/DR/<UTR>/MERCHANT narrations.',
  },
];

export function ExportGuideTabs() {
  return (
    <Tabs.Root
      defaultValue="phonepe"
      className="rounded-[24px] border border-outline-variant bg-surface-container overflow-hidden"
    >
      <Tabs.List
        aria-label="Statement export guides by app"
        className="flex overflow-x-auto border-b border-outline-variant bg-surface-container-low px-3 pt-2 gap-1.5"
      >
        {GUIDES.map((g) => (
          <Tabs.Tab
            key={g.id}
            value={g.id}
            className="press-scale shrink-0 inline-flex items-center gap-1.5 rounded-t-xl px-4 py-2.5 text-xs font-semibold border-b-2 border-transparent text-on-surface-variant hover:text-white data-[active]:border-primary data-[active]:bg-surface-container data-[active]:text-on-surface focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
          >
            {g.id === 'bank' ? <Building2 className="h-3.5 w-3.5" /> : <Smartphone className="h-3.5 w-3.5" />}
            {g.label}
          </Tabs.Tab>
        ))}
      </Tabs.List>

      {GUIDES.map((active) => (
        <Tabs.Panel key={active.id} value={active.id} className="p-5 sm:p-6 focus:outline-none">
          <div className="flex flex-wrap items-center gap-3 pb-4 border-b border-outline-variant">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-container text-on-primary-container px-3 py-1 text-xs font-semibold">
              <FileCheck2 className="h-3.5 w-3.5" />
              {active.format}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-on-surface-variant">
              <KeyRound className="h-3.5 w-3.5 text-secondary" />
              {active.passwordNote}
            </span>
          </div>

          <ol className="mt-4 space-y-2.5">
            {active.steps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-on-surface leading-relaxed">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-[11px] font-bold font-mono text-primary tabular-nums">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <p className="mt-4 text-xs text-on-surface-variant leading-relaxed bg-surface-container-low rounded-xl px-3.5 py-2.5 border border-outline-variant">
            {active.tip}
          </p>
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
