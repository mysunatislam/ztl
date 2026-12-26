import { useSyncExternalStore } from 'react'
import { CASES } from './data/cases.ts'
import { planOf, policyFor } from './data/plans.ts'
import { TRAINING } from './data/training.ts'
import { appendRow } from './engine/audit.ts'
import { can, ROLE_NAMES, type Action } from './engine/access.ts'
import { appealBy, checkCoverage, deadline, guard, relay, used, writeAppeal, writeEscalation, writeLetter, type CoverageReply, type RelayOut } from './engine/agents.ts'
import { evalReader } from './engine/evaluate.ts'
import { polarityOf, trainNB, type NB } from './engine/reader.ts'
import { DEMO_NOW, findDates, showDate } from './engine/time.ts'
import type { AiLevel, AuditRow, CaseRec, Label, ReadLine, Role, Sentence, Urgency } from './engine/types.ts'

export type Lang = 'en' | 'es' | 'bn'
export interface Letter { sentences: Sentence[]; approved: boolean; source: 'template' | 'on-device model' }
export interface CaseState {
  chart?: string[]; urgency?: Urgency; status?: CaseRec['status']; receivedAt?: string
  coverage?: CoverageReply; read?: RelayOut; hand?: Record<number, Label>
  riskShown?: boolean; whatIf?: boolean; attested?: boolean; signed?: { by: string; at: string }
  letter?: Letter; appeal?: Letter; escalated?: boolean
}
export interface Message { id: string; caseId: string; to: 'plan' | 'patient'; subject: string; text: string; status: 'Not sent' | 'Sent (simulated)'; ruleIds: string[] }
export interface ModelRun { at: string; text: string; label: Label; before: number; after: number; falseWarnings: number; kept: boolean }
export interface State {
  v: 3; role: Role; lang: Lang; tour: { kind: 'user' | 'admin'; step: number } | null; notice: string
  cases: Record<string, CaseState>; messages: Message[]; scenario: boolean; scenarioDecision: 'open' | 'approved' | 'rejected'
  extra: { text: string; label: Label }[]; runs: ModelRun[]
  aiLevel: AiLevel; limit: number; off: string[]
  style: string; repeats: Record<string, string[]>; patientLang: Record<string, Lang>
  audit: AuditRow[]
}
export const DEFAULT_STYLE = 'Please send a decision, with a specific reason if any part is denied.'
const fresh = (): State => ({
  v: 3, role: 'coordinator', lang: 'en', tour: null, notice: '', cases: {}, messages: [], scenario: false, scenarioDecision: 'open',
  extra: [], runs: [], aiLevel: 'suggest', limit: 0.7, off: [], style: DEFAULT_STYLE,
  repeats: { harbor: ['therapy visit list'], hudson: ['imaging report'] },
  patientLang: Object.fromEntries(CASES.map((c) => [c.id, c.lang])),
  audit: appendRow([], 'System', 'Demo data loaded', '', '14 synthetic cases, 15 rule records'),
})

/** The one storage interface. A Postgres version implements the same three methods. */
export interface Repository { load(): State | null; save(s: State): boolean; clear(): void }
const KEY = 'firstpass-demo'
const localRepo: Repository = {
  load() { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as State | null; return s?.v === 3 ? s : null } catch { return null } },
  save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true } catch { return false } },
  clear() { try { localStorage.removeItem(KEY) } catch { /* storage blocked: the demo still runs in memory */ } },
}
let state: State = localRepo.load() ?? fresh()
const subs = new Set<() => void>()
export const getState = () => state
export function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  if (!localRepo.save(state)) state = { ...state, notice: 'This browser could not save the demo. It will keep working until you close the tab.' }
  subs.forEach((f) => f())
}
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, getState)
window.addEventListener('storage', (e) => { if (e.key === KEY) { state = localRepo.load() ?? fresh(); subs.forEach((f) => f()) } })

export const resetDemo = () => { const { lang } = state; localRepo.clear(); state = fresh(); set({ lang, notice: 'Demo restored to its starting point.' }) }
export const eraseAll = () => { localRepo.clear(); state = fresh(); subs.forEach((f) => f()) }
export const notify = (notice: string) => set({ notice })

/* ---------- audit and access ---------- */
export const log = (actor: string, action: string, before: unknown, after: unknown) => set({ audit: appendRow(state.audit, actor, action, typeof before === 'string' ? before : JSON.stringify(before), typeof after === 'string' ? after : JSON.stringify(after)) })
/** Every action passes here: checked by can(), and a refusal is logged. */
export function allowed(action: Action, role: Role = state.role): boolean {
  if (can(role, action)) return true
  log(ROLE_NAMES[role], `Denied: ${action}`, '', `${role} is not allowed to ${action}`)
  notify(`${ROLE_NAMES[role]} is not allowed to do this. The attempt was logged.`)
  return false
}

/* ---------- case access ---------- */
export const seedOf = (id: string) => CASES.find((c) => c.id === id)
export function caseOf(id: string, s: State = state): CaseRec {
  const c = seedOf(id)!, x = s.cases[id] ?? {}
  return { ...c, chart: x.chart ?? c.chart, urgency: x.urgency ?? c.urgency, status: x.status ?? c.status, receivedAt: x.receivedAt ?? c.receivedAt }
}
export const cs = (id: string, s: State = state): CaseState => s.cases[id] ?? {}
export const patch = (id: string, p: Partial<CaseState>) => set({ cases: { ...state.cases, [id]: { ...cs(id), ...p } } })
export const policyOf = (c: CaseRec) => policyFor(c.planId, c.code)
export const dueOf = (c: CaseRec, s: State = state) => deadline(c, s.scenario)

let model: NB | null = null, modelSize = -1
export function readerModel(): NB {
  if (!model || modelSize !== state.extra.length) { model = trainNB([...TRAINING, ...state.extra]); modelSize = state.extra.length }
  return model
}
export const offAgents = (s: State = state) => [...new Set([...s.off, ...(s.aiLevel === 'off' ? ['Reader', 'Risk Scorer'] : [])])]
export const HAND_ONLY = (s: State = state) => offAgents(s).includes('Reader')

/* ---------- actions ---------- */
export function runCoverage(id: string) {
  if (!allowed('view_cases')) return
  const r = checkCoverage(caseOf(id))
  patch(id, { coverage: r })
  log('Coverage Checker', `Coverage check ${id}`, '', { agent: 'Coverage Checker', input_id: id, output: r, rule_ids: r.ruleIds, approved_by: null })
}
export function handLines(id: string): ReadLine[] {
  const c = caseOf(id), h = cs(id).hand ?? {}
  return c.chart.map((text, i) => { const label = h[i + 1] ?? 'other'; return { line_no: i + 1, text, label, polarity: polarityOf(text, label), dates: findDates(text), confidence: 1, evidence_words: [], needsReview: false, ignored: false, byHand: true } })
}
export function readCase(id: string, note = ''): RelayOut | null {
  if (!allowed('read_chart')) return null
  const c = caseOf(id), hand = cs(id).hand
  const m = readerModel()
  let byHand: ReadLine[] | undefined
  if (HAND_ONLY()) byHand = handLines(id)
  else if (hand && Object.keys(hand).length) {
    const auto = relay(c, { model: m, limit: state.limit, off: offAgents() }).lines
    byHand = auto.map((l) => (hand[l.line_no] && !l.ignored ? { ...l, label: hand[l.line_no], polarity: polarityOf(l.text, hand[l.line_no]), needsReview: false, byHand: true } : l))
  }
  const out = relay(c, { model: m, limit: state.limit, off: offAgents(), byHand, repeats: state.repeats[c.planId], style: state.style })
  // Clinical findings changed, so anything signed or approved on the old findings is cleared unless the case was already sent.
  patch(id, { read: out, coverage: out.coverage, ...(c.status === 'new' ? { signed: undefined, letter: undefined } : {}) })
  let audit = state.audit
  for (const s of out.steps) audit = appendRow(audit, s.agent, `${s.agent} on ${id}${note}`, '', JSON.stringify(s))
  set({ audit })
  return out
}
/** Runs an earlier step when a page needs it, and says so. */
export function ensureRead(id: string): RelayOut | null {
  const r = cs(id).read
  if (r) return r
  const out = readCase(id, ' (run first, because this page needs it)')
  if (out) notify(`Read the chart of ${id} first, because this step needs it.`)
  return out
}
export function correctLabel(id: string, line_no: number, label: Label) {
  if (!allowed('correct_label')) return
  const c = caseOf(id), text = c.chart[line_no - 1], before = cs(id).read?.lines[line_no - 1]?.label ?? 'other'
  patch(id, { hand: { ...cs(id).hand, [line_no]: label } })
  log(ROLE_NAMES[state.role], `Corrected label on ${id} L${line_no}`, before, label)
  if (HAND_ONLY()) return
  if (before !== label) {
    const was = evalReader([...TRAINING, ...state.extra]), next = [...state.extra.filter((e) => e.text !== text), { text, label }], now = evalReader([...TRAINING, ...next])
    const kept = now.correct >= was.correct && now.falseWarnings === 0
    const run: ModelRun = { at: new Date().toISOString(), text, label, before: was.correct, after: now.correct, falseWarnings: now.falseWarnings, kept }
    if (kept) modelSize = -1
    set({ extra: kept ? next : state.extra, runs: [...state.runs, run] })
    log('Reader training', 'Retrained after a correction', `${was.correct}/40`, `${now.correct}/40, ${now.falseWarnings} false warnings: ${kept ? 'new model kept' : 'old model kept'}`)
    notify(`Label saved. Retrained reader scored ${now.correct}/40 (before: ${was.correct}/40): ${kept ? 'new model kept' : 'old model kept'}.`)
  }
  readCase(id, ' (after a correction)')
}
export function addAddendum(id: string, text: string) {
  if (!allowed('add_addendum', 'doctor')) return
  const c = caseOf(id)
  patch(id, { chart: [...c.chart, text] })
  log(ROLE_NAMES.doctor, `Added chart line to ${id}`, '', text)
  readCase(id, ' (after an addendum)')
}
export function attest(id: string) {
  if (!allowed('attest_urgent', 'doctor')) return
  patch(id, { attested: true })
  log(ROLE_NAMES.doctor, `Attested urgency on ${id}`, '', 'Waiting could seriously harm life, health or function')
}
export function setUrgency(id: string, urgency: Urgency) {
  const c = caseOf(id)
  if (urgency === 'urgent' && !cs(id).attested) { notify('Urgent needs a doctor’s attestation first.'); return }
  patch(id, { urgency })
  log(ROLE_NAMES[state.role], `Urgency of ${id}`, c.urgency, urgency)
}
export function sign(id: string) {
  if (!allowed('sign', 'doctor')) return
  const r = ensureRead(id); if (!r || r.coverage.stop) return
  const c = caseOf(id), policy = policyOf(c)!
  const letter = cs(id).letter ?? { sentences: writeLetter(c, policy, r.lines, r.findings, state.repeats[c.planId], state.style), approved: false, source: 'template' as const }
  const bad = guard(letter.sentences, { caseRec: c, findings: r.findings, urgentAttested: cs(id).attested, kind: 'letter', linesAllowed: used(r.findings) })
  if (bad.length) { patch(id, { letter }); notify('The letter has a blocked sentence. Fix it at Letters, then sign.'); return }
  patch(id, { signed: { by: c.doctor, at: DEMO_NOW }, letter: { ...letter, approved: true } })
  log(ROLE_NAMES.doctor, `Signed ${id}`, 'Not signed', `${c.doctor} confirmed ${r.findings.length} findings and the letter`)
}
export function sendLock(id: string, s: State = state): string | null {
  const c = caseOf(id, s), x = cs(id, s)
  if (c.status !== 'new') return 'Already sent. A late case is escalated, never sent again as new.'
  if (!x.read) return 'Read the chart first.'
  if (x.read.coverage.stop) return x.read.coverage.need
  const open = x.read.findings.filter((f) => f.result !== 'met').length
  if (open) return `Send locked: ${open} ${open === 1 ? 'criterion is' : 'criteria are'} not met or not found.`
  if (c.urgency === 'urgent' && !x.attested) return 'Send locked: urgent needs a doctor’s attestation.'
  if (!x.signed) return 'Send locked: a doctor must sign first.'
  return null
}
export function send(id: string) {
  if (!allowed('send')) return
  const why = sendLock(id); if (why) { notify(why); return }
  patch(id, { status: 'sent', receivedAt: DEMO_NOW })
  const d = dueOf(caseOf(id))
  log(ROLE_NAMES[state.role], `Sent ${id} (simulated)`, 'Signed', d ? `Sent (simulated), due ${d.label} under ${d.rule_id}` : 'Sent (simulated), no deadline rule for this plan')
}
export function escalate(id: string) {
  if (!allowed('escalate')) return
  const c = caseOf(id), d = dueOf(c); if (!d) return
  const text = writeEscalation(c, d).map((x) => x.text).join(' ')
  const msg: Message = { id: `${id}-esc-${d.step}`, caseId: id, to: 'plan', subject: `Step ${d.step} of 4: ${id}`, text, status: 'Not sent', ruleIds: [d.rule_id] }
  patch(id, { escalated: true })
  if (!state.messages.some((m) => m.id === msg.id)) set({ messages: [...state.messages, msg] })
  log('Deadline Keeper', `Escalated ${id}`, '', { agent: 'Deadline Keeper', input_id: id, output: { due_at: d.due_at, step: d.step, owner: d.owner }, rule_ids: [d.rule_id], approved_by: null })
}
export function draftMessage(m: Message) {
  if (!allowed('create_letter')) return
  set({ messages: [...state.messages.filter((x) => x.id !== m.id), m] })
  log('Writer', `Drafted message ${m.id}`, '', m.text)
}
export function approveMessage(id: string) {
  if (!allowed('approve_message')) return
  set({ messages: state.messages.map((m) => (m.id === id ? { ...m, status: 'Sent (simulated)' } : m)) })
  log(ROLE_NAMES[state.role], `Approved message ${id}`, 'Not sent', 'Sent (simulated)')
}
export function setLetter(id: string, kind: 'letter' | 'appeal', letter: Letter, action: string) {
  if (!allowed(kind === 'letter' ? 'create_letter' : 'build_appeal')) return
  patch(id, { [kind]: letter })
  log(letter.approved ? ROLE_NAMES[state.role] : 'Writer', `${action} ${id}`, '', letter.sentences.map((s) => s.text + (s.line_no ? ` [L${s.line_no}]` : '')).join(' '))
}
export function buildAppeal(id: string) {
  const r = ensureRead(id); if (!r) return
  const c = caseOf(id)
  setLetter(id, 'appeal', { sentences: writeAppeal(c, policyOf(c)!, r.lines, r.findings), approved: false, source: 'template' }, 'Built appeal for')
  const a = appealBy(c)
  if (a) log('Deadline Keeper', `Appeal date for ${id}`, '', `${showDate(a.date)} under ${a.rule.id}`)
}
export function decideScenario(on: boolean) {
  if (!allowed('approve_rule', 'steward')) return
  const before = dueOf(caseOf('PA-105'))!.label
  set({ scenario: on, scenarioDecision: on ? 'approved' : state.scenario ? 'open' : 'rejected' })
  log(ROLE_NAMES.steward, on ? 'Approved scenario R-DRUG-PROP' : 'Scenario R-DRUG-PROP not in use', `PA-105 due ${before}`, `PA-105 due ${dueOf(caseOf('PA-105'))!.label}${on ? ' (Scenario)' : ''}`)
}
export function setAi(p: Partial<Pick<State, 'aiLevel' | 'limit' | 'off'>>, what: string) {
  const role: Role = state.role === 'admin' ? 'admin' : 'steward'
  if (!allowed('set_ai_level', role)) return
  const before = { aiLevel: state.aiLevel, limit: state.limit, off: state.off }
  set(p); log(ROLE_NAMES[role], what, before, p)
}
export const planName = (c: CaseRec) => planOf(c.planId).name
