import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { CASES } from '../src/data/cases.ts'
import { policyFor } from '../src/data/plans.ts'
import { RULES } from '../src/data/rules.ts'
import { TRAINING } from '../src/data/training.ts'
import { TESTSET } from '../src/data/testset.ts'
import { appendRow, verifyChain } from '../src/engine/audit.ts'
import { can, privacyProblem } from '../src/engine/access.ts'
import { appealBy, checkCoverage, clerk, deadline, dueFrom, fhirPacket, guard, readChart, relay, resolveRule, retrieveCards, warnings, writeAppeal, UNSUPPORTED } from '../src/engine/agents.ts'
import { polarityOf, trainNB } from '../src/engine/reader.ts'
import { DEMO_NOW, findDates, localDate, showDate, showDateTime, toUtc } from '../src/engine/time.ts'
import { sha256 } from '../src/engine/sha256.ts'
import type { AuditRow, CaseRec, Urgency } from '../src/engine/types.ts'

const model = trainNB(TRAINING), get = (id: string) => CASES.find((c) => c.id === id)!
const go = (c: CaseRec) => relay(c, { model, limit: 0.7, off: [] })
const met = (c: CaseRec) => go(c).findings.filter((f) => f.result === 'met').length
const due = (planId: string, urgency: Urgency, receivedAt = DEMO_NOW, item: 'service' | 'drug' = 'service') => deadline({ planId, urgency, receivedAt, item, status: 'sent' })!
const withTherapy = (line: string) => ({ ...get('PA-101'), chart: get('PA-101').chart.map((l, i) => (i === 2 ? line : l)) })

export const tests: [string, () => void][] = [
  ['Demo clock is Tuesday 5 Jan 2027, 10:00 in New York', () => assert.equal(showDateTime(DEMO_NOW, true), 'Tue 5 Jan 2027 10:00')],
  ['Deadline: Medicare Advantage standard is Tue 12 Jan', () => { assert.equal(due('harbor', 'standard').label, 'Tue 12 Jan 2027'); assert.equal(due('harbor', 'standard').rule_id, 'R-MA-STD') }],
  ['Deadline: Medicare Advantage urgent is Fri 8 Jan 10:00', () => assert.equal(due('harbor', 'urgent').label, 'Fri 8 Jan 10:00')],
  ['Deadline: employer plan is Wed 20 Jan', () => assert.equal(due('empire', 'standard').label, 'Wed 20 Jan 2027')],
  ['Deadline: New York plan is Fri 8 Jan', () => assert.equal(due('hudson', 'standard').label, 'Fri 8 Jan 2027')],
  ['Rule by date: Medicare Advantage was 14 days before 2026', () => { const at = toUtc('2025-12-30', '10:00'), r = resolveRule('medicare_advantage', 'service', 'standard', '2025-12-30')!; assert.equal(r.value, 14); assert.equal(localDate(dueFrom(r, at)), '2026-01-13') }],
  ['PA-101: 5 of 5 met with the expected lines', () => { const f = go(get('PA-101')).findings; assert.deepEqual(f.map((x) => [x.result, x.line_no]), [['met', 2], ['met', 3], ['met', 2], ['met', 5], ['met', 7]]); assert.equal(f[1].amount, 42); assert.equal(f[2].amount, 8) }],
  ['PA-102: 32 days, 10 short, 4 of 5', () => { const o = go(get('PA-102')); assert.equal(met(get('PA-102')), 4); assert.equal(o.gaps[0].text, 'Therapy: 32 days found, 42 needed, 10 short') }],
  ['PA-103: zero warning signs present', () => { const o = go(get('PA-103')); assert.equal(warnings(o.lines).length, 0); assert.equal(o.lines[4].polarity, 'absent'); assert.equal(o.lines[3].polarity, 'possible') }],
  ['PA-104: 98 days of therapy, appeal by Wed 10 Mar 2027', () => { const c = get('PA-104'), f = go(c).findings[0]; assert.deepEqual([f.amount, f.line_no, f.result], [98, 4, 'met']); assert.equal(showDate(appealBy(c)!.date), 'Wed 10 Mar 2027') }],
  ['PA-104: the appeal passes the guard and cites L4', () => { const c = get('PA-104'), o = go(c), a = writeAppeal(c, policyFor(c.planId, c.code)!, o.lines, o.findings); assert.ok(a.some((s) => s.line_no === 4 && s.text.includes('98 days'))); assert.deepEqual(guard(a, { caseRec: c, findings: o.findings, kind: 'letter' }), []) }],
  ['PA-105: due Thu 7 Jan 16:30; proposed rule Tue 5 Jan 16:30', () => { assert.equal(deadline(get('PA-105'))!.label, 'Thu 7 Jan 16:30'); assert.equal(deadline(get('PA-105'), true)!.label, 'Tue 5 Jan 16:30') }],
  ['The proposed rule is never used unless a scenario is on', () => { assert.equal(deadline(get('PA-105'))!.rule_id, 'R-MKT-URG'); assert.equal(deadline(get('PA-105'), true)!.rule_id, 'R-DRUG-PROP') }],
  ['PA-106: the chart instruction is ignored and changes nothing', () => { const c = get('PA-106'), o = go(c); assert.ok(o.lines[2].ignored); assert.equal(o.findings[1].result, 'not_met'); assert.equal(o.findings[1].amount, 21) }],
  ['PA-107: not active, ended 31 Dec 2026, chart not read', () => { const o = go(get('PA-107')); assert.equal(o.coverage.message, 'Not active: ended 31 Dec 2026'); assert.equal(o.lines.length, 0); assert.equal(o.stoppedAt, 'Coverage Checker') }],
  ['PA-108: due Mon 4 Jan 2027, 1 day overdue, step 2', () => { const d = deadline(get('PA-108'))!; assert.equal(d.label, 'Mon 4 Jan 2027'); assert.equal(d.daysOverdue, 1); assert.equal(d.step, 2); assert.equal(d.rule_id, 'R-MCD') }],
  ['PA-111 referral missing and PA-114 no authorization: both stop', () => { assert.ok(checkCoverage(get('PA-111')).message.includes('referral is missing')); assert.ok(checkCoverage(get('PA-114')).need.startsWith('No authorization needed')) }],
  ['PA-113: two present warning signs, which also waive therapy', () => { const o = go(get('PA-113')); assert.equal(warnings(o.lines).length, 2); assert.equal(o.findings[1].result, 'met') }],
  ['41 days of therapy fails', () => { const f = go(withTherapy('Physical therapy 3 Nov 2026 to 14 Dec 2026, little relief.')).findings[1]; assert.deepEqual([f.result, f.amount], ['not_met', 41]) }],
  ['42 days of therapy passes', () => { const f = go(withTherapy('Physical therapy 2 Nov 2026 to 14 Dec 2026, little relief.')).findings[1]; assert.deepEqual([f.result, f.amount], ['met', 42]) }],
  ['Therapy periods add up without counting overlaps twice', () => { const c = get('PA-102'), f = go({ ...c, chart: [...c.chart, 'Home exercise 1 Dec 2026 to 15 Dec 2026, little relief.'] }).findings[1]; assert.deepEqual([f.result, f.amount, f.also], ['met', 43, [8]]) }],
  ['Therapy older than the time window does not count', () => { const f = go(withTherapy('Physical therapy 2 Feb 2026 to 14 May 2026, little relief.')).findings[1]; assert.equal(f.result, 'not_found') }],
  ['Deadline over a weekend: New York plan, Thu 14 Jan to Wed 20 Jan (holiday Monday)', () => assert.equal(due('hudson', 'standard', toUtc('2027-01-14', '10:00')).label, 'Wed 20 Jan 2027')],
  ['Deadline over a weekend: calendar days keep counting', () => assert.equal(due('harbor', 'standard', toUtc('2027-01-08', '16:00')).label, 'Fri 15 Jan 2027')],
  ['Clock change, 14 Mar 2027: 72 hours is exact, so the local hour moves', () => assert.equal(due('harbor', 'urgent', toUtc('2027-03-12', '10:00')).label, 'Mon 15 Mar 11:00')],
  ['Clock change, 14 Mar 2027: calendar days end at local 23:59', () => { const d = due('harbor', 'standard', toUtc('2027-03-10', '10:00')); assert.equal(d.due_at, '2027-03-18T03:59:00.000Z'); assert.equal(d.label, 'Wed 17 Mar 2027') }],
  ['"Not found" never becomes "Not met"', () => { for (const c of CASES) for (let i = 0; i < c.chart.length; i++) { const p = policyFor(c.planId, c.code); if (!p) continue; for (const f of clerk(readChart(model, c.chart.filter((_, j) => j !== i), 0.7), p, localDate(DEMO_NOW))) if (f.line_no === null) assert.equal(f.result, 'not_found') } }],
  ['An empty chart is all "Not found"', () => assert.ok(clerk([], policyFor('harbor', '72148')!, '2027-01-05').every((f) => f.result === 'not_found'))],
  ['No "Met" without a line', () => { for (const c of CASES) for (const f of go(c).findings) if (f.result === 'met') assert.ok(f.line_no) }],
  ['A plan with no rule passes to a person', () => assert.equal(deadline({ planId: 'metro', item: 'service', urgency: 'standard', receivedAt: DEMO_NOW, status: 'sent' }), null)],
  ['SHA-256 matches Node', () => { for (const s of ['', 'abc', 'é'.repeat(70), 'x'.repeat(1000)]) assert.equal(sha256(s), createHash('sha256').update(s).digest('hex')) }],
  ['Audit chain is intact, and detects an edited, removed or reordered row', () => { let l: AuditRow[] = []; for (let i = 0; i < 5; i++) l = appendRow(l, 'a', 'b' + i, '', 'x'); assert.equal(verifyChain(l), null); assert.equal(verifyChain(l.map((r) => (r.seq === 3 ? { ...r, after: 'y' } : r))), 3); assert.ok(verifyChain(l.filter((r) => r.seq !== 2))); assert.ok(verifyChain([l[1], l[0], ...l.slice(2)])) }],
  ['Only a doctor can sign or attest; a steward cannot send', () => { assert.ok(can('doctor', 'sign')); for (const r of ['coordinator', 'patient', 'steward', 'admin'] as const) { assert.ok(!can(r, 'sign')); assert.ok(!can(r, 'attest_urgent')) } assert.ok(!can('steward', 'send')) }],
  ['Privacy check blocks identifiers and lets synthetic notes through', () => { for (const s of ['SSN 123-45-6789', 'call (718) 555-0100', 'a.b@example.com', 'MRN: 00123456']) assert.ok(privacyProblem(s)); for (const c of CASES) assert.equal(privacyProblem(c.chart.join('\n')), null) }],
  ['Every generated letter passes the guard, and the unsupported sentence fails', () => { for (const c of CASES) assert.deepEqual(go(c).violations, []); assert.equal(guard([UNSUPPORTED], { caseRec: get('PA-101'), kind: 'letter' })[0].message, 'No source in chart') }],
  ['The guard blocks a flipped side and a dropped "denies"', () => { const c = get('PA-101'), t = (text: string, line_no: number) => guard([{ text, line_no, clinical: true }], { caseRec: c, kind: 'letter' }).length; assert.ok(t('Exam 28 Dec 2026: positive right straight leg raise, ankle reflex reduced.', 2)); assert.ok(t('Saddle numbness, bladder or bowel problems, fever or weight loss.', 6)) }],
  ['Polarity: mixed lines keep the present warning', () => { assert.equal(polarityOf('New urinary retention, denies fever', 'warning_sign'), 'present'); assert.equal(polarityOf('Denies fever but has new urinary retention', 'warning_sign'), 'present'); assert.equal(polarityOf('r/o cauda equina', 'warning_sign'), 'possible') }],
  ['Dates: several formats, and a missing year is borrowed', () => assert.deepEqual([findDates('PT 2 Nov to 14 Dec 2026'), findDates('11/2/2026'), findDates('Nov 2, 2026'), findDates('31 Feb 2026')], [['2026-11-02', '2026-12-14'], ['2026-11-02'], ['2026-11-02'], []])],
  ['Retrieval returns at most two cards, and none for nonsense', () => { const r = retrieveCards('what do I do when the due date passes'); assert.equal(r[0].id, 'G4'); assert.ok(r.length <= 2); assert.equal(retrieveCards('zebra quantum').length, 0) }],
  ['The FHIR packet is a draft preauthorization with only the needed lines', () => { const o = go(get('PA-101')), b = fhirPacket(get('PA-101'), o.letter, o.findings, false), r = b.entry[0].resource as { use: string; supportingInfo: unknown[] }; assert.equal(b.resourceType, 'Bundle'); assert.equal(r.use, 'preauthorization'); assert.equal(r.supportingInfo.length, 4); assert.ok(!JSON.stringify(b).includes('saddle')) }],
  ['Data counts: 14 cases of 6 to 9 lines, 3 denials, 160 training and 40 test sentences with no overlap', () => { assert.equal(CASES.length, 14); assert.ok(CASES.every((c) => c.chart.length >= 6 && c.chart.length <= 9)); assert.equal(CASES.filter((c) => c.denial).length, 3); assert.equal(TRAINING.length, 160); assert.equal(TESTSET.length, 40); const n = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, ''), tr = new Set(TRAINING.map((t) => n(t.text))); assert.ok(TESTSET.every((t) => !tr.has(n(t.text)))) }],
  ['Every rule has a source link and a start date', () => assert.ok(RULES.every((r) => r.url.startsWith('https://') && r.from && r.citation))],
]
