import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Check, CircleHelp, Clock, Copy, Info, X } from 'lucide-react'
import type { AgentStep, Result, Sentence, Violation } from './engine/types.ts'

export const BASE = import.meta.env.BASE_URL
export function Page({ title, lead, actions, children }: { title: string; lead?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div className="max-w-3xl"><h1>{title}</h1>{lead && <p className="mt-2 text-mute">{lead}</p>}</div>{actions && <div className="flex flex-wrap gap-2">{actions}</div>}</div>
    <div className="grid grid-cols-1 gap-5">{children}</div>
  </div>
}
export const Card = ({ title, children, className = '', id, aside }: { title?: ReactNode; children: ReactNode; className?: string; id?: string; aside?: ReactNode }) =>
  <section id={id} className={`card ${className}`}>{title && <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2>{title}</h2>{aside}</div>}{children}</section>
type Tone = 'ok' | 'warn' | 'bad' | 'plain'
const TONES: Record<Tone, string> = { ok: 'bg-okbg text-ok', warn: 'bg-warnbg text-warn', bad: 'bg-badbg text-bad', plain: 'bg-tint text-deep' }
const ICONS = { ok: Check, warn: Clock, bad: AlertTriangle, plain: Info }
export const Badge = ({ tone = 'plain', children, icon = true }: { tone?: Tone; children: ReactNode; icon?: boolean }) => { const I = ICONS[tone]; return <span className={`chip ${TONES[tone]}`}>{icon && <I size={14} aria-hidden className="shrink-0" />}{children}</span> }
export const RESULT: Record<Result, { text: string; tone: Tone }> = { met: { text: 'Met', tone: 'ok' }, not_met: { text: 'Not met', tone: 'bad' }, not_found: { text: 'Not found', tone: 'plain' } }
export const ResultBadge = ({ r }: { r: Result }) => r === 'not_found' ? <span className="chip border border-mute text-mute"><CircleHelp size={14} aria-hidden />Not found</span> : <Badge tone={RESULT[r].tone}>{RESULT[r].text}</Badge>
export const Cite = ({ n }: { n: number }) => <span className="cite">[L{n}]</span>
export const Note = ({ tone = 'plain', children, live }: { tone?: Tone; children: ReactNode; live?: boolean }) => { const I = ICONS[tone]; return <div role={live ? 'status' : undefined} className={`flex gap-3 rounded-lg p-3 ${TONES[tone]}`}><I size={20} aria-hidden className="mt-0.5 shrink-0" /><div className="min-w-0">{children}</div></div> }
export const Empty = ({ title, next }: { title: string; next: ReactNode }) => <div className="rounded-lg border border-dashed border-line p-5 text-center"><p className="font-semibold">{title}</p><p className="mt-1 text-mute">{next}</p></div>
export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [s, setS] = useState('')
  useEffect(() => { if (!s) return; const t = setTimeout(() => setS(''), 2500); return () => clearTimeout(t) }, [s])
  return <button className="btn" onClick={() => navigator.clipboard.writeText(text).then(() => setS('Copied'), () => setS('Could not copy. Select the text and copy it.'))}><Copy size={16} aria-hidden /><span aria-live="polite">{s || label}</span></button>
}
export function Table({ head, rows, caption }: { head: string[]; rows: ReactNode[][]; caption: string }) {
  return <table className="tbl"><caption className="sr-only">{caption}</caption><thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} data-label={head[j]}>{c}</td>)}</tr>)}</tbody></table>
}
/** "Why?" shows the exact step record that is also written to the audit log. */
export function Why({ step, approvedBy }: { step?: AgentStep; approvedBy?: string | null }) {
  const [open, setOpen] = useState(false)
  if (!step) return null
  return <div className="mt-3"><button className="btn" aria-expanded={open} onClick={() => setOpen(!open)}><CircleHelp size={16} aria-hidden />Why?</button>
    {open && <div className="mt-2 rounded-lg bg-soft p-3 text-sm"><p><b>{step.agent}</b> on {step.input_id} · {step.ms} ms · rules used: {step.rule_ids.join(', ') || 'none'} · confidence: {step.confidence ?? 'plain code, exact'} · approved by: {approvedBy ?? 'nobody yet'}</p><pre className="mt-2 max-h-72 overflow-auto text-xs" tabIndex={0} aria-label="Step output">{JSON.stringify(step.output, null, 1)}</pre></div>}</div>
}
export function Sentences({ items, bad, onRemove }: { items: Sentence[]; bad: Violation[]; onRemove?: (i: number) => void }) {
  return <ol className="grid gap-2">{items.map((s, i) => { const v = bad.filter((b) => b.index === i); return <li key={i} className={`rounded-lg p-2 ${v.length ? 'border-2 border-bad bg-badbg text-bad' : 'border border-transparent'}`}>
    <span>{s.text}</span> {s.line_no && <Cite n={s.line_no} />}
    {v.map((b) => <p key={b.code} className="mt-1 flex items-center gap-2 font-semibold"><AlertTriangle size={16} aria-hidden />{b.message}</p>)}
    {onRemove && (v.length > 0 || s.typed) && <button className="btn mt-2" onClick={() => onRemove(i)}><X size={16} aria-hidden />Remove sentence</button>}</li> })}</ol>
}
export const letterText = (s: Sentence[]) => s.map((x) => x.text + (x.line_no ? ` [L${x.line_no}]` : '')).join('\n')
export function useFile<T>(file: string, json = true) {
  const [r, setR] = useState<{ data?: T; error?: string }>({})
  const [n, setN] = useState(0)
  useEffect(() => { let on = true; setR({}); fetch(BASE + file, { cache: 'no-store' }).then((x) => { if (!x.ok) throw new Error(`HTTP ${x.status}`); return json ? x.json() : x.text() }).then((data) => on && setR({ data }), (e) => on && setR({ error: String(e.message ?? e) })); return () => { on = false } }, [file, json, n])
  return { ...r, loading: !r.data && !r.error, retry: () => setN(n + 1) }
}
export const Loading = ({ what }: { what: string }) => <p role="status" className="text-mute">Loading {what}…</p>
export const Failed = ({ what, retry }: { what: string; retry: () => void }) => <Note tone="bad"><p>Could not load {what}. Check your connection, then try again.</p><button className="btn mt-2" onClick={retry}>Try again</button></Note>
export const A = ({ to, children, main }: { to: string; children: ReactNode; main?: boolean }) => <Link to={to} className={`btn ${main ? 'btn-main' : ''}`}>{children}</Link>

/* ---------- test results: shown only when they belong to this exact version of the source ---------- */
declare const __SRC_HASH__: string
export interface Results {
  unit?: { source: string; ranAt: string; passed: number; total: number; tests: { name: string; pass: boolean }[] }
  ai?: { source: string; ranAt: string
    reader: { correct: number; total: number; polarityCorrect: number; falseWarnings: number; missedWarnings: number; pass: boolean; styles: { style: string; correct: number; total: number }[]; crossValidation: { correct: number; total: number } }
    risk: { correct: number; total: number; pass: boolean; bands: { band: string; n: number; predicted: number; actual: number }[] }
    redteam: { passed: number; total: number; attacks: { name: string; refused: boolean; how: string }[] } }
  smoke?: SmokeRun; live?: SmokeRun
}
export interface SmokeRun { source: string; ranAt: string; target: string; browser: string; routes: { total: number; ok: number }; consoleErrors: number; axe: { route: string; violations: number }[]; overflow: string[]; features: Record<string, Record<string, boolean>> }
export function useResults() {
  const r = useFile<Results>('test-results.json')
  const d: Results = {}
  if (r.data) for (const k of ['unit', 'ai', 'smoke', 'live'] as const) if (r.data[k]?.source === __SRC_HASH__) (d as Record<string, unknown>)[k] = r.data[k]
  return { ...r, data: r.data ? d : undefined }
}
