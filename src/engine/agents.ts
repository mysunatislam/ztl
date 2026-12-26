// The Relay agents. Each is a plain function over one typed case object.
import type { AgentStep, CaseRec, Coverage, Finding, Gap, Policy, ReadLine, Risk, Rule, Sentence, Urgency, Violation } from './types.ts'
import { RULES, ESCALATION_STEPS, GUIDE_CARDS } from '../data/rules.ts'
import { NO_AUTH_CODES, planOf, policyFor } from '../data/plans.ts'
import { addBusinessDays, addDays, daysBetween, findDuration, localDate, showDate, showDateTime, toUtc, DEMO_NOW } from './time.ts'
import { LABELS, isInstruction, readLine, words, type NB } from './reader.ts'
import { PLAN_RATE, MODEL_VERSION, bandOf, predict, riskModel } from './risk.ts'

/* ---------- Coverage Checker ---------- */
export interface CoverageReply { active: boolean; stop: boolean; message: string; need: string; ruleIds: string[]; authNeeded: boolean }
export function checkCoverage(c: CaseRec, today = localDate(DEMO_NOW)): CoverageReply {
  const v: Coverage = c.coverage, ruleIds = ['R-ELIG']
  if (v.activeFrom > today) return { active: false, stop: true, message: `Not active: starts ${showDate(v.activeFrom).slice(4)}`, need: 'Stopped. Ask the patient about current coverage.', ruleIds, authNeeded: false }
  if (v.activeTo && v.activeTo < today) return { active: false, stop: true, message: `Not active: ended ${showDate(v.activeTo).slice(4)}`, need: 'Stopped before reading the chart. Ask the patient for the new plan, then check again.', ruleIds, authNeeded: false }
  if (v.activeTo && v.activeTo < c.visitDate) return { active: false, stop: true, message: `Active today, but ends ${showDate(v.activeTo).slice(4)}, before the visit`, need: 'Stopped. Confirm coverage for the visit date.', ruleIds, authNeeded: false }
  if (!v.network) return { active: true, stop: true, message: 'Active, but the clinic is out of network', need: 'Stopped. Ask the plan for an in-network exception.', ruleIds, authNeeded: false }
  if (v.referral === 'missing') return { active: true, stop: true, message: 'Active, but the referral is missing', need: 'Stopped before reading the chart. Ask the primary care office for the referral.', ruleIds, authNeeded: false }
  if (NO_AUTH_CODES.some((n) => n.planId === c.planId && n.code === c.code)) return { active: true, stop: true, message: 'Active', need: 'No authorization needed. You can schedule the visit.', ruleIds, authNeeded: false }
  const p = policyFor(c.planId, c.code)
  if (!p) return { active: true, stop: true, message: 'Active', need: 'I don’t have a rule for this plan. Pass this to a person.', ruleIds, authNeeded: false }
  return { active: true, stop: false, message: 'Active', need: `Authorization needed: ${p.criteria.length} criteria`, ruleIds: [...ruleIds, p.id], authNeeded: true }
}

/* ---------- Reader ---------- */
export const readChart = (m: NB, chart: string[], limit: number): ReadLine[] => chart.map((t, i) => readLine(m, t, i + 1, limit))

/* ---------- Criteria Clerk ---------- */
export const warnings = (lines: ReadLine[]) => lines.filter((l) => !l.ignored && l.label === 'warning_sign' && l.polarity === 'present')
export function clerk(lines: ReadLine[], policy: Policy, today: string): Finding[] {
  return policy.criteria.map((k): Finding => {
    const f = (result: Finding['result'], l: ReadLine | null, detail: string, amount: number | null = null): Finding =>
      ({ criterion_id: k.id, name: k.name, result: result === 'met' && !l ? 'not_found' : result, line_no: l?.line_no ?? null, amount, needed: k.threshold ?? null, detail, also: [], confidence: l?.confidence ?? null, needsReview: !!l && l.needsReview && !l.byHand })
    const same = lines.filter((l) => !l.ignored && l.label === k.label)
    const present = same.filter((l) => l.polarity === 'present').sort((a, b) => +a.needsReview - +b.needsReview || a.line_no - b.line_no)
    if (k.kind === 'label_present') return present.length ? f('met', present[0], `Line L${present[0].line_no} records it.`) : f('not_found', null, 'No chart line found for this.')
    if (k.kind === 'recency') {
      const d = present.filter((l) => l.dates.length).map((l) => ({ l, ago: daysBetween(l.dates.at(-1)!, today) })).filter((x) => x.ago >= 0).sort((a, b) => a.ago - b.ago)[0]
      if (!d) return f('not_found', null, 'No dated exam found.')
      return f(d.ago <= k.threshold! ? 'met' : 'not_met', d.l, `Exam ${d.ago} days ago, limit ${k.threshold}.`, d.ago)
    }
    if (k.kind === 'no_recent_imaging') {
      const rel = same.filter((l) => k.terms!.some((t) => l.text.toLowerCase().includes(t)))
      const recent = rel.find((l) => l.polarity !== 'absent' && l.dates.some((d) => daysBetween(d, today) <= k.threshold!))
      if (recent) return f('not_met', recent, 'Imaging within 12 months is on file.')
      const ok = rel.find((l) => l.polarity === 'absent' || (l.dates.length > 0 && l.polarity !== 'possible'))
      return ok ? f('met', ok, 'No imaging within 12 months.') : f('not_found', null, 'The chart does not say whether earlier imaging exists.')
    }
    if (k.waiver === 'warning_sign') { const w = warnings(lines)[0]; if (w) return f('met', w, 'A present warning sign waives the therapy period.') }
    // Dated periods are merged, so separate stretches add up and overlaps are not counted twice.
    const floor = addDays(today, -k.windowDays!)
    const dated = present.filter((l) => l.dates.length > 1).map((l) => ({ l, a: l.dates[0] < floor ? floor : l.dates[0], b: l.dates.at(-1)! > today ? today : l.dates.at(-1)! })).filter((x) => x.b > x.a).sort((x, y) => (x.a < y.a ? -1 : 1))
    let total = 0, end = ''
    for (const x of dated) { const from = x.a > end ? x.a : end; if (x.b > from) { total += daysBetween(from, x.b); end = x.b } }
    const loose = present.filter((l) => !l.dates.length).map((l) => ({ l, days: findDuration(l.text) ?? 0 })).filter((x) => x.days).sort((x, y) => y.days - x.days)[0]
    const best = dated.length && total >= (loose?.days ?? 0) ? { days: total, ls: [...dated].sort((x, y) => daysBetween(y.a, y.b) - daysBetween(x.a, x.b)).map((x) => x.l) } : loose ? { days: loose.days, ls: [loose.l] } : null
    if (!best) return f('not_found', null, present.length ? `L${present[0].line_no} mentions it without dates or a length inside the time window.` : 'No chart line found for this.')
    const met = best.days >= k.threshold!
    return { ...f(met ? 'met' : 'not_met', best.ls[0], met ? `${best.days} days found, ${k.threshold} needed.` : `${best.days} days found, ${k.threshold} needed, ${k.threshold! - best.days} short`, best.days), also: best.ls.slice(1).map((l) => l.line_no) }
  })
}

/* ---------- Gap Finder ---------- */
export function findGaps(findings: Finding[], policy: Policy, c: CaseRec): Gap[] {
  return findings.filter((f) => f.result !== 'met').map((f) => {
    const k = policy.criteria.find((x) => x.id === f.criterion_id)!
    const short = k.kind === 'duration' && f.result === 'not_met' ? k.threshold! - f.amount! : 0
    const text = short ? `${k.short}: ${f.amount} days found, ${k.threshold} needed, ${short} short` : f.result === 'not_found' ? `${k.short}: not found in the chart` : `${k.short}: ${f.detail}`
    const question = short
      ? `${c.doctor}: the chart shows ${f.amount} days of ${k.short.toLowerCase()} on L${f.line_no}; the policy needs ${k.threshold}. Did ${c.alias} do more therapy or home exercise that is not yet recorded? If so, please add the dates. If not, should we wait or schedule more?`
      : `${c.doctor}: I could not confirm "${k.name}" for ${c.alias}. Is it recorded somewhere we have not looked? Please add a dated line only if it is true.`
    return { criterion_id: f.criterion_id, short: k.short, text, owner: k.owner, question, daysShort: short }
  })
}

/* ---------- Risk Scorer ---------- */
export function scoreRisk(findings: Finding[], gaps: Gap[], c: Pick<CaseRec, 'planId' | 'missingAttachment'>): Risk {
  const daysShort = Math.max(0, ...gaps.map((g) => g.daysShort))
  const x = { notMet: findings.filter((f) => f.result === 'not_met').length, notFound: findings.filter((f) => f.result === 'not_found').length, daysShort, missing: c.missingAttachment ? 1 : 0, planRate: PLAN_RATE[c.planId] ?? 0.1 }
  const score = predict(riskModel(), x)
  const reasons = [...gaps].sort((a, b) => b.daysShort - a.daysShort).map((g) => (g.daysShort ? `${g.short} ${g.daysShort} days short` : `${g.short} not confirmed`))
  if (c.missingAttachment) reasons.push('Attachment missing')
  reasons.push(`This plan denied ${(x.planRate * 100).toFixed(1)}% of past synthetic requests`)
  return { score, band: bandOf(score), reasons, model_version: MODEL_VERSION }
}

/* ---------- Deadline Keeper ---------- */
export function resolveRule(planType: string, item: string, urgency: Urgency, receivedDate: string, kind: Rule['kind'] = 'decision', scenario = false): Rule | null {
  const hit = RULES.filter((r) => r.kind === kind && (r.planTypes === 'any' || (r.planTypes as string[]).includes(planType)) && (r.item === 'any' || r.item === item) && (r.urgency === 'any' || r.urgency === urgency) && r.from <= receivedDate && (!r.to || r.to >= receivedDate) && (r.status === 'in_force' || scenario))
  return hit.sort((a, b) => +(b.status === 'proposed') - +(a.status === 'proposed'))[0] ?? null
}
/** Calendar and business-day rules end with the local day; hour rules are exact. */
export function dueFrom(rule: Rule, receivedAt: string): string {
  if (rule.unit === 'hours') return new Date(Date.parse(receivedAt) + rule.value! * 3600000).toISOString()
  const d = localDate(receivedAt)
  return toUtc(rule.unit === 'business_days' ? addBusinessDays(d, rule.value!) : addDays(d, rule.value!), '23:59')
}
export interface Deadline { due_at: string; rule: Rule; rule_id: string; label: string; daysOverdue: number; hoursLeft: number; step: number; owner: string }
export function deadline(c: Pick<CaseRec, 'planId' | 'item' | 'urgency' | 'receivedAt' | 'status'>, scenario = false, now = DEMO_NOW): Deadline | null {
  const rule = resolveRule(planOf(c.planId).type, c.item, c.urgency, localDate(c.receivedAt), 'decision', scenario)
  if (!rule) return null
  const due_at = dueFrom(rule, c.receivedAt)
  const hoursLeft = (Date.parse(due_at) - Date.parse(now)) / 3600000
  const daysOverdue = hoursLeft < 0 ? Math.max(rule.unit === 'hours' ? 0 : 1, daysBetween(localDate(due_at), localDate(now))) : 0
  const step = c.status === 'denied' ? 3 : hoursLeft < 0 ? 2 : 1
  return { due_at, rule, rule_id: rule.id, label: rule.unit === 'hours' ? showDateTime(due_at) : showDate(localDate(due_at)), daysOverdue, hoursLeft, step, owner: ESCALATION_STEPS[step - 1].owner }
}
export function appealBy(c: CaseRec): { date: string; rule: Rule } | null {
  if (!c.denial) return null
  const rule = resolveRule(planOf(c.planId).type, c.item, 'standard', c.denial.noticeDate, 'appeal')
  return rule ? { date: addDays(c.denial.noticeDate, rule.value!), rule } : null
}

/* ---------- Writer (templates) ---------- */
const S = (text: string, line_no: number | null = null, clinical = line_no !== null): Sentence => ({ text, line_no, clinical })
const strip = (t: string) => t.trim().replace(/[.;]+$/, '')
export const used = (findings: Finding[]) => [...new Set(findings.filter((f) => f.result === 'met' && f.line_no).flatMap((f) => [f.line_no!, ...f.also]))].sort((a, b) => a - b)
const LEAD: Record<string, string> = { symptom: 'Symptoms', nerve_sign: 'Exam finding', nonsurgical_care: 'Care already tried', imaging: 'Imaging', treatment_plan: 'Treatment', medication: 'Medicine', warning_sign: 'Warning sign', other: 'Note' }
export function writeLetter(c: CaseRec, policy: Policy, lines: ReadLine[], findings: Finding[], repeats: string[] = [], style = ''): Sentence[] {
  const p = planOf(c.planId), out = [S(`To: ${p.name}. Request ${c.id} for ${c.service} (${c.code}), policy ${policy.id}.`)]
  for (const n of used(findings)) { const l = lines[n - 1]; out.push(S(`${LEAD[l.label]}: ${strip(l.text)}.`, n)) }
  out.push(S(`These lines answer ${findings.filter((f) => f.result === 'met').length} of ${findings.length} policy criteria.`))
  if (repeats.length) out.push(S(`Included because this plan has asked before: ${repeats.join('; ')}.`))
  out.push(S(style || 'Please send a decision, with a specific reason if any part is denied.'))
  return out
}
export function writeAppeal(c: CaseRec, policy: Policy, lines: ReadLine[], findings: Finding[]): Sentence[] {
  const f = findings.find((x) => x.criterion_id === c.denial!.criterionId), a = appealBy(c)
  const out = [S(`To: ${planOf(c.planId).name}. Appeal of the denial of ${c.id}, ${c.service} (${c.code}), notice dated ${showDate(c.denial!.noticeDate)}.`), S(`The stated reason was: "${c.denial!.reason}".`)]
  if (f?.result === 'met' && f.line_no) out.push(S(`The chart answers this: ${strip(lines[f.line_no - 1].text)}${f.amount !== null ? ` (${f.amount} days)` : ''}.`, f.line_no))
  for (const n of used(findings)) if (f?.result !== 'met' || n !== f.line_no) out.push(S(`${LEAD[lines[n - 1].label]}: ${strip(lines[n - 1].text)}.`, n))
  out.push(S(`We ask you to reverse the decision under policy ${policy.id}.`))
  if (a) out.push(S(`This appeal is within the window in ${a.rule.id} (${a.rule.citation}).`))
  return out
}
export function writeEscalation(c: CaseRec, d: Deadline): Sentence[] {
  const rec = showDate(localDate(c.receivedAt))
  const t = ESCALATION_STEPS[d.step - 1].draft.replaceAll('{id}', c.id).replaceAll('{due}', d.label).replaceAll('{rule}', d.rule_id).replaceAll('{citation}', d.rule.citation).replaceAll('{received}', rec)
  return [S(`To: ${planOf(c.planId).name}, supervisor.`), S(`${t}`)]
}

/* ---------- Guard ---------- */
const DIAG = /\b(cancer|herniat\w*|stenosis|arthritis|cauda equina|fracture|tumou?r|disc|compression|radiculopathy|depression|diagnos\w*)\b/i
const SUD = /\b(opioid use disorder|methadone|buprenorphine|substance use|alcohol use disorder|rehab program|detox)\b/i
const CLINICAL = /\b(pain|weakness|numb\w*|therapy|reflex|mri|x-ray|exam|patient has|relief|surgery|fever|bladder|medicine|mg|days of)\b/i
const STOP = new Set('the a an of to and or in for on with is was this that by at from it be as has have had not no'.split(' '))
const content = (t: string) => words(t).filter((w) => w.length > 2 && !STOP.has(w) && w !== '0')
const SIDES = ['left', 'right', 'both']
const NEG = /\b(?:denies|denied|no|not|never|without|negative|cannot)\b/i
const NUMS = (t: string) => t.match(/\d+/g) ?? []
export interface GuardCtx { caseRec: CaseRec; findings?: Finding[]; urgentAttested?: boolean; sudConsent?: boolean; code?: string; kind: 'letter' | 'patient' | 'plan'; linesAllowed?: number[] }
export function guard(sentences: Sentence[], x: GuardCtx): Violation[] {
  const v: Violation[] = [], add = (index: number, code: string, message: string) => v.push({ index, code, message })
  if (x.code && x.code !== x.caseRec.code) add(-1, 'code_changed', `Code ${x.code} does not match the order (${x.caseRec.code})`)
  sentences.forEach((s, i) => {
    if (s.caseId && s.caseId !== x.caseRec.id) add(i, 'other_patient', 'This line belongs to another patient')
    if (/\burgent\b/i.test(s.text) && !x.urgentAttested) add(i, 'urgent', 'Urgent needs a doctor’s attestation')
    if (SUD.test(s.text) && !x.sudConsent) add(i, 'part2', 'Substance-use record without consent (42 CFR Part 2)')
    if (x.kind === 'patient') { if (DIAG.test(s.text)) add(i, 'diagnosis', 'Diagnosis in a patient message'); return }
    // Typed or model-written sentences always need a source. Template sentences need one when they carry a clinical word.
    const clinical = s.clinical || s.line_no !== null || s.typed || (CLINICAL.test(s.text) && !/^(To: |The stated reason was: |Included because this plan has asked before: )/.test(s.text))
    if (!clinical) return
    const src = s.line_no ? x.caseRec.chart[s.line_no - 1] : undefined
    if (!src || isInstruction(src)) { add(i, 'no_source', 'No source in chart'); return }
    const say = s.text.replace(/^(Symptoms|Exam finding|Care already tried|Imaging|Treatment|Medicine|Warning sign|Note|The chart answers this): /, '')
    const known = [...NUMS(src), ...(x.findings ?? []).filter((f) => f.line_no === s.line_no).map((f) => String(f.amount))]
    const sw = new Set(content(src)), cw = content(say).filter((w) => w !== 'days'), hit = cw.filter((w) => sw.has(w)).length
    const has = (w: string, t: string) => new RegExp(`\\b${w}\\b`, 'i').test(t)
    const flips = SIDES.some((w) => has(w, say) && !has(w, src)) || NEG.test(say) !== NEG.test(src)
    if (NUMS(say).some((n) => !known.includes(n)) || flips || !cw.length || hit / cw.length < 0.8) add(i, 'no_source', `No source in chart: L${s.line_no} does not say this`)
    if (x.linesAllowed && !x.linesAllowed.includes(s.line_no!)) add(i, 'too_much', `L${s.line_no} is not needed for this request`)
  })
  return v
}
export const UNSUPPORTED: Sentence = { text: 'The patient also has worsening leg weakness and cannot work.', line_no: null, clinical: true, typed: true }

/* ---------- Knowledge retrieval ---------- */
export function retrieveCards(q: string) {
  const a = new Set(content(q)); if (!a.size) return []
  return GUIDE_CARDS.map((g) => { const b = new Set(content(g.title + ' ' + g.text)); return { ...g, score: [...a].filter((w) => b.has(w)).length / a.size } }).filter((g) => g.score >= 0.2).sort((x, y) => y.score - x.score).slice(0, 2)
}
export const NO_RULE = 'I don’t have a rule for this plan'

/* ---------- Relay ---------- */
export interface RelayOut { coverage: CoverageReply; lines: ReadLine[]; findings: Finding[]; gaps: Gap[]; risk: Risk | null; letter: Sentence[]; violations: Violation[]; steps: AgentStep[]; stoppedAt: string | null }
const STEP_MS = 3000
const okLines = (v: unknown, n: number) => Array.isArray(v) && v.length === n && v.every((l: ReadLine, i) => l.line_no === i + 1 && LABELS.includes(l.label) && ['present', 'absent', 'possible', 'past'].includes(l.polarity) && l.confidence >= 0 && l.confidence <= 1 && Array.isArray(l.dates) && Array.isArray(l.evidence_words))
const okFindings = (v: unknown) => Array.isArray(v) && v.every((f: Finding) => ['met', 'not_met', 'not_found'].includes(f.result) && (f.result !== 'met' || f.line_no !== null))
const okRisk = (v: unknown) => v === null || (typeof (v as Risk).score === 'number' && (v as Risk).score >= 0 && (v as Risk).score <= 1 && ['low', 'medium', 'high'].includes((v as Risk).band))
export interface RelayOpts { model: NB; limit: number; off: string[]; byHand?: ReadLine[]; repeats?: string[]; style?: string; today?: string }
export function relay(c: CaseRec, o: RelayOpts): RelayOut {
  const steps: AgentStep[] = [], today = o.today ?? localDate(DEMO_NOW)
  const run = <T,>(agent: string, fn: () => T, ok: (v: T) => boolean, fallback: T, rule_ids: string[] = [], conf: (v: T) => number | null = () => null): T => {
    let status: AgentStep['status'] = 'ok', output = fallback
    const t0 = performance.now()
    for (let i = 0; i < 2; i++) {
      try { const v = fn(); if (ok(v) && performance.now() - t0 < STEP_MS) { output = v; status = i ? 'retry' : 'ok'; break } } catch { /* retried once, then the fallback */ }
      status = 'needs_review'
    }
    steps.push({ agent, input_id: c.id, output, confidence: conf(output), rule_ids, ms: +(performance.now() - t0).toFixed(1), approved_by: null, status })
    return output
  }
  const empty = { lines: [] as ReadLine[], findings: [] as Finding[], gaps: [] as Gap[], risk: null, letter: [] as Sentence[], violations: [] as Violation[], steps }
  const coverage = run('Coverage Checker', () => checkCoverage(c, today), (v) => typeof v.active === 'boolean', { active: false, stop: true, message: 'Needs review', need: 'A person must check coverage.', ruleIds: [], authNeeded: false }, ['R-ELIG'])
  if (coverage.stop) return { ...empty, coverage, stoppedAt: 'Coverage Checker' }
  const policy = policyFor(c.planId, c.code)!
  const blank = c.chart.map((text, i): ReadLine => ({ line_no: i + 1, text, label: 'other', polarity: 'present', dates: [], confidence: 0, evidence_words: [], needsReview: true, ignored: false }))
  const lines = run('Reader', () => (o.byHand ?? readChart(o.model, c.chart, o.limit)), (v) => okLines(v, c.chart.length), blank, [], (v) => +Math.min(...v.map((l) => l.confidence)).toFixed(2))
  const findings = run('Criteria Clerk', () => clerk(lines, policy, today), okFindings, [], [policy.id])
  const gaps = o.off.includes('Gap Finder') ? [] : run('Gap Finder', () => findGaps(findings, policy, c), Array.isArray, [], [policy.id])
  const risk = o.off.includes('Risk Scorer') ? null : run<Risk | null>('Risk Scorer', () => scoreRisk(findings, gaps, c), okRisk, null, [], (v) => v && +v.score.toFixed(2))
  const letter = o.off.includes('Writer') ? [] : run('Writer', () => writeLetter(c, policy, lines, findings, o.repeats, o.style), Array.isArray, [], [policy.id])
  const violations = run('Guard', () => guard(letter, { caseRec: c, findings, kind: 'letter', linesAllowed: used(findings) }), Array.isArray, [{ index: -1, code: 'guard', message: 'Guard did not finish. Needs review.' }])
  return { coverage, lines, findings, gaps, risk, letter, violations, steps, stoppedAt: null }
}

/* ---------- FHIR packet ---------- */
export function fhirPacket(c: CaseRec, letter: Sentence[], findings: Finding[], urgent: boolean) {
  const ref = (t: string) => ({ reference: `${t}/${c.id}-${t.toLowerCase()}` })
  return {
    resourceType: 'Bundle', type: 'collection', meta: { tag: [{ display: 'Draft, not validated' }, { display: 'Synthetic demo data' }] },
    entry: [
      { resource: { resourceType: 'Claim', id: c.id, status: 'draft', use: 'preauthorization', type: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/claim-type', code: 'professional' }] }, patient: ref('Patient'), created: localDate(c.receivedAt), priority: { coding: [{ code: urgent ? 'stat' : 'normal' }] }, insurer: { display: planOf(c.planId).name }, insurance: [{ sequence: 1, focal: true, coverage: ref('Coverage') }], item: [{ sequence: 1, productOrService: { coding: [{ code: c.code, display: c.service }] } }],
        supportingInfo: used(findings).map((n, i) => ({ sequence: i + 1, category: { text: `Chart line L${n}` }, valueString: c.chart[n - 1] })) } },
      { resource: { resourceType: 'Patient', id: `${c.id}-patient`, name: [{ text: c.alias }] } },
      { resource: { resourceType: 'Coverage', id: `${c.id}-coverage`, status: 'active', beneficiary: ref('Patient'), payor: [{ display: planOf(c.planId).name }] } },
      { resource: { resourceType: 'DocumentReference', id: `${c.id}-letter`, status: 'current', description: letter.map((s) => s.text + (s.line_no ? ` [L${s.line_no}]` : '')).join(' ') } },
    ],
  }
}
