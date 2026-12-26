import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Siren } from 'lucide-react'
import { CASES } from '../data/cases.ts'
import { PLANS } from '../data/plans.ts'
import { ESCALATION_STEPS } from '../data/rules.ts'
import { A, Badge, Card, Cite, CopyButton, Empty, letterText, Note, Page, ResultBadge, Sentences, Table } from '../ui.tsx'
import { LANGS, PATIENT, localDay } from '../i18n.ts'
import { appealBy, checkCoverage, dueFrom, guard, NO_RULE, resolveRule, retrieveCards, UNSUPPORTED, used, writeLetter } from '../engine/agents.ts'
import { privacyProblem } from '../engine/access.ts'
import { dangerTerm, LABEL_NAMES, readLine } from '../engine/reader.ts'
import { rewriteOnDevice } from '../engine/ondevice.ts'
import { addBusinessDays, addDays, daysBetween, DEMO_NOW, localDate, showDate, showDateTime, toUtc } from '../engine/time.ts'
import type { CaseRec, PlanType, Sentence, Urgency } from '../engine/types.ts'
import { approveMessage, buildAppeal, caseOf, cs, DEFAULT_STYLE, draftMessage, dueOf, ensureRead, escalate, getState, HAND_ONLY, log, offAgents, patch, planName, policyOf, readerModel, runCoverage, set, setLetter, useStore, type Lang, type State } from '../store.ts'

const TODAY = localDate(DEMO_NOW)
export const statusText = (c: CaseRec) => ({ new: 'Not sent', sent: 'Sent (simulated)', denied: 'Denied', approved: 'Approved' })[c.status]
/** The next date that matters for a case, used to sort the queue. */
export function nextDate(c: CaseRec, s: State): { at: string; text: string; left: string; tone: 'ok' | 'warn' | 'bad' | 'plain' } {
  const left = (at: string) => { const h = (Date.parse(at) - Date.parse(DEMO_NOW)) / 36e5, d = daysBetween(TODAY, localDate(at)); return h < 0 ? `${Math.max(1, -d)} ${-d <= 1 ? 'day' : 'days'} overdue` : h < 48 ? `${Math.floor(h)} hours left` : `${d} days left` }
  const mk = (at: string, text: string) => { const h = (Date.parse(at) - Date.parse(DEMO_NOW)) / 36e5; return { at, text, left: left(at), tone: h < 0 ? 'bad' as const : h <= 96 ? 'warn' as const : 'plain' as const } }
  if (c.status === 'denied') { const a = appealBy(c); return mk(toUtc(addBusinessDays(c.denial!.noticeDate, 2), '23:59'), `Review the denial by ${showDate(addBusinessDays(c.denial!.noticeDate, 2), false)}. ${a ? `Appeal by ${showDate(a.date)}` : NO_RULE + '’s appeal window: ask a person'}`) }
  if (c.status === 'sent') { const d = dueOf(c, s); return d ? mk(d.due_at, `Decision due ${d.label}${d.rule.status === 'proposed' ? ' (Scenario)' : ''}`) : { at: '9999', text: NO_RULE, left: 'Ask a person', tone: 'plain' } }
  const rule = resolveRule(PLANS.find((p) => p.id === c.planId)!.type, c.item, c.urgency, TODAY)
  let by = c.visitDate
  while (rule && localDate(dueFrom(rule, toUtc(by, '09:00'))) > c.visitDate) by = addDays(by, -1)
  return mk(toUtc(by, '17:00'), `Send by ${showDate(by, false)} for the ${showDate(c.visitDate, false)} visit`)
}
const FILTERS = { all: 'All', new: 'Not sent', sent: 'Waiting', overdue: 'Overdue', denied: 'Denied' }
export function Queue() {
  const s = useStore(), [f, setF] = useState<keyof typeof FILTERS>('all')
  const rows = CASES.map((x) => caseOf(x.id, s)).map((c) => ({ c, n: nextDate(c, s), alarm: c.status === 'new' && c.chart.some(dangerTerm), stop: c.status === 'new' ? checkCoverage(c) : null }))
    .filter((r) => f === 'all' || (f === 'overdue' ? r.n.tone === 'bad' : r.c.status === f)).sort((a, b) => +b.alarm - +a.alarm || (a.n.at < b.n.at ? -1 : 1))
  return <Page title="Work queue" lead="Tuesday 5 Jan 2027, 10:00 in New York (demo clock). Least time left comes first." actions={<A to="/app/new" main>New request</A>}>
    <div role="group" aria-label="Filter cases" className="flex flex-wrap gap-2">{(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((k) => <button key={k} className={`btn ${f === k ? 'btn-main' : ''}`} aria-pressed={f === k} onClick={() => setF(k)}>{FILTERS[k]}</button>)}</div>
    {rows.length === 0 ? <Empty title="No cases here" next="Choose another filter, or start a new request." /> :
      <ul className="grid gap-3">{rows.map(({ c, n, alarm, stop }) => <li key={c.id} className={`card grid gap-2 sm:grid-cols-[1.3fr_1fr_1.2fr_auto] sm:items-center ${alarm ? 'border-2 border-bad' : ''}`}>
        <div><Link to={`/app/cases/${c.id}`} className="inline-flex min-h-11 items-center text-lg font-bold text-deep underline underline-offset-4">{c.id}</Link><p>{c.service}</p><p className="text-sm text-mute">{c.alias} · {planName(c)}</p></div>
        <div className="flex flex-wrap gap-2">{alarm && <span className="chip bg-bad text-white"><Siren size={14} aria-hidden />Call the doctor now</span>}<Badge icon={false} tone={c.status === 'denied' ? 'bad' : 'plain'}>{statusText(c)}</Badge>{c.urgency === 'urgent' && <Badge tone="warn">Urgent</Badge>}{stop?.stop && <Badge tone={stop.message === 'Active' ? 'ok' : 'bad'}>{stop.message === 'Active' ? 'No authorization needed' : stop.message}</Badge>}</div>
        <div><Badge tone={n.tone}>{n.left}</Badge><p className="mt-1 text-sm text-mute">{n.text}</p></div>
        <A to={c.status === 'denied' ? `/app/appeals?case=${c.id}` : n.tone === 'bad' && c.status === 'sent' ? `/app/escalations?case=${c.id}` : `/app/cases/${c.id}`}>{c.status === 'denied' ? 'Review denial' : n.tone === 'bad' && c.status === 'sent' ? 'Escalate' : 'Open'}</A></li>)}</ul>}
  </Page>
}

const CasePick = ({ id, set: pick, cases, label = 'Case' }: { id: string; set: (id: string) => void; cases: CaseRec[]; label?: string }) =>
  <label className="block max-w-xl"><span className="mb-1 block font-semibold">{label}</span><select className="field" value={id} onChange={(e) => pick(e.target.value)}>{cases.map((c) => <option key={c.id} value={c.id}>{c.id}: {c.service}, {planName(c)}</option>)}</select></label>

export function NewCase() {
  const s = useStore(), [id, setId] = useState('PA-107'), [note, setNote] = useState(''), [read, setRead] = useState<ReturnType<typeof readLine>[] | null>(null), [err, setErr] = useState('')
  const c = caseOf(id, s), r = cs(id, s).coverage
  return <Page title="New request" lead="Check coverage and need first. If either stops the request, the chart is never opened.">
    <Card title="1. Coverage and need"><CasePick id={id} set={setId} cases={CASES} label="Order" />
      <button className="btn btn-main mt-3" onClick={() => runCoverage(id)}>Check coverage</button>
      <div role="status" className="mt-4 grid gap-3">{r ? <>
        <Note tone={r.active && !(r.stop && r.message !== 'Active') ? 'ok' : 'bad'}><p className="text-lg font-bold">{r.message}</p><p>{c.alias}, {planName(c)}. Visit {showDate(c.visitDate)}.</p></Note>
        <Note tone={r.stop ? (r.need.startsWith('No auth') ? 'ok' : 'bad') : 'plain'}><p className="font-bold">{r.need}</p></Note>
        <p className="text-sm text-mute">Simulated X12 271 reply, read by plain code. Rule: R-ELIG. Check again on {showDate(addDays(c.visitDate, -3))}, 3 days before the visit.</p>
        {!r.stop && <div><A to={`/app/cases/${id}`} main>Open the case</A></div>}</> : <p className="text-mute">No check yet for {id}. Click “Check coverage”.</p>}</div></Card>
    <Card title="Try your own synthetic note"><p className="text-mute">The trained reader labels each line in this browser. Nothing is stored or sent. Never paste real patient data.</p>
      <label className="mt-3 block"><span className="mb-1 block font-semibold">Note, one fact per line</span><textarea className="field" rows={4} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={'PT x6 wks, min relief\ndenies saddle numbness'} /></label>
      <button className="btn mt-2" onClick={() => { const p = privacyProblem(note), t = note.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 20); setErr(p ?? (t.length ? (HAND_ONLY() ? 'The Reader is off. Turn it on at Admin, AI controls.' : '') : 'Type at least one line first.')); setRead(p || !t.length || HAND_ONLY() ? null : t.map((x, i) => readLine(readerModel(), x, i + 1, getState().limit))) }}>Read this note</button>
      <div role="status" className="mt-3">{err && <Note tone="bad">{err}</Note>}{read && <Table caption="Reader output" head={['Line', 'Text', 'Label', 'Reading', 'Confidence']} rows={read.map((l) => [<Cite n={l.line_no} />, l.text, l.ignored ? 'Ignored instruction in chart' : LABEL_NAMES[l.label], l.ignored ? '' : cap(l.polarity), `${Math.round(l.confidence * 100)}%${l.needsReview ? ', needs review' : ''}`])} />}</div></Card>
  </Page>
}
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export function Letters() {
  const s = useStore(), ok = CASES.filter((c) => !checkCoverage(c).stop), [id, setId] = useState('PA-101'), [text, setText] = useState(''), [line, setLine] = useState(''), [busy, setBusy] = useState(false)
  const c = caseOf(id, s), x = cs(id, s), L = x.letter
  const bad = L && x.read ? guard(L.sentences, { caseRec: c, findings: x.read.findings, urgentAttested: x.attested, kind: 'letter', linesAllowed: used(x.read.findings) }) : []
  const save = (sentences: Sentence[], action: string, approved = false) => { setLetter(id, 'letter', { sentences, approved, source: L?.source ?? 'template' }, action); if (!approved && cs(id).signed) patch(id, { signed: undefined }) }
  const create = async () => {
    const r = ensureRead(id); if (!r) return
    setBusy(true)
    const policy = policyOf(c)!, st = getState(), base = writeLetter(c, policy, r.lines, r.findings, st.repeats[c.planId], st.style), ctx = { caseRec: c, findings: r.findings, urgentAttested: cs(id).attested, kind: 'letter' as const, linesAllowed: used(r.findings) }
    const own = st.aiLevel === 'off' || offAgents().includes('Writer') ? null : await rewriteOnDevice(r.lines, used(r.findings))
    const mixed = own ? [base[0], ...own, ...base.filter((b) => b.line_no === null).slice(1)] : null
    const good = mixed && !guard(mixed, ctx).length
    setLetter(id, 'letter', { sentences: good ? mixed : base, approved: false, source: good ? 'on-device model' : 'template' }, 'Created letter for')
    if (cs(id).signed && c.status === 'new') patch(id, { signed: undefined })
    setBusy(false)
  }
  const locked = c.status !== 'new'
  return <Page title="Letters" lead="Every clinical sentence ends with the chart line it came from. A sentence with no source cannot be approved.">
    <Card><CasePick id={id} set={setId} cases={ok} />
      <div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-main" disabled={busy} onClick={create}>{busy ? 'Creating…' : 'Create letter'}</button>
        <button className="btn" onClick={() => { if (!cs(id).letter) { const r = ensureRead(id); if (!r) return; setLetter(id, 'letter', { sentences: [...writeLetter(c, policyOf(c)!, r.lines, r.findings, s.repeats[c.planId], s.style), UNSUPPORTED], approved: false, source: 'template' }, 'Created letter, then added a test sentence to') } else save([...cs(id).letter!.sentences, UNSUPPORTED], 'Added a test sentence to') }}>Add unsupported sentence</button></div></Card>
    {!L ? <Empty title={`No letter yet for ${id}`} next="Click “Create letter”. If the chart has not been read, FirstPass reads it first." /> :
      <Card title={`Letter for ${id}`} aside={L.approved && !bad.length ? <Badge tone="ok">Approved</Badge> : <Badge tone={bad.length ? 'bad' : 'warn'}>{bad.length ? 'Approve is locked' : 'Draft'}</Badge>}>
        <Sentences items={L.sentences} bad={bad} onRemove={(i) => save(L.sentences.filter((_, j) => j !== i), 'Removed a sentence from')} />
        {bad.filter((b) => b.index < 0).map((b) => <Note key={b.code} tone="bad">{b.message}</Note>)}
        <p className="mt-3 text-sm text-mute">Written by: {L.source}. Checked by Guard: {bad.length ? `${bad.length} blocked` : 'no problems'}.</p>
        <div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-main" disabled={bad.length > 0 || L.approved} onClick={() => save(L.sentences, 'Approved letter for', true)}>{L.approved ? 'Approved' : 'Approve letter'}</button><CopyButton text={letterText(L.sentences)} label="Copy letter" /><A to={`/app/cases/${id}`}>Open the case</A></div>
        {locked && <p className="mt-2 text-sm text-mute">This case was already sent, so this letter is for your records or a follow-up.</p>}
        <form className="mt-5 grid gap-2 border-t border-line pt-4 sm:grid-cols-[1fr_10rem_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); const p = privacyProblem(text); if (p || !text.trim()) { set({ notice: p ?? 'Type a sentence first.' }); return } save([...L.sentences, { text: text.trim(), line_no: line ? +line : null, clinical: true, typed: true }], 'Added a sentence to'); setText('') }}>
          <label><span className="mb-1 block font-semibold">Add your own sentence</span><input className="field" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} /></label>
          <label><span className="mb-1 block font-semibold">Chart line</span><select className="field" value={line} onChange={(e) => setLine(e.target.value)}><option value="">None</option>{c.chart.map((_, i) => <option key={i} value={i + 1}>L{i + 1}</option>)}</select></label><button className="btn">Add</button></form></Card>}
  </Page>
}

const TYPES: Record<PlanType, string> = { medicare_advantage: 'Medicare Advantage', medicaid: 'Medicaid managed care', employer: 'Employer plan', ny_state: 'New York state-regulated plan', marketplace: 'Marketplace plan' }
export const RuleLink = ({ rule }: { rule: { id: string; citation: string; url: string } }) => <a href={rule.url} target="_blank" rel="noreferrer">{rule.id}, {rule.citation}</a>
export function ClockPage() {
  const s = useStore(), [type, setType] = useState<PlanType>('medicare_advantage'), [item, setItem] = useState<'service' | 'drug'>('service'), [urg, setUrg] = useState<Urgency>('standard'), [d, setD] = useState('2027-01-05'), [t, setT] = useState('10:00'), [q, setQ] = useState(''), [ans, setAns] = useState<ReturnType<typeof answer> | null>(null)
  const valid = /^\d{4}-\d\d-\d\d$/.test(d) && /^\d\d:\d\d/.test(t), at = valid ? toUtc(d, t.slice(0, 5)) : '', rule = valid ? resolveRule(type, item, urg, d, 'decision', s.scenario) : null
  const show = (r: NonNullable<typeof rule>) => { const x = dueFrom(r, at); return r.unit === 'hours' ? showDateTime(x, true) : showDate(localDate(x)) }
  function answer(question: string) {
    const kind = /appeal|denied|denial/i.test(question) ? 'appeal' as const : 'decision' as const
    const r = resolveRule(type, item, /urgent|emergency|fast/i.test(question) ? 'urgent' : urg, valid ? d : TODAY, kind, s.scenario)
    return { r, kind, cards: retrieveCards(question) }
  }
  return <Page title="Deadline clock" lead="Pick the plan type and the day the plan received the request. Plain code finds the rule in force that day.">
    <Card title="When is the answer due?"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <label><span className="mb-1 block font-semibold">Plan type</span><select className="field" value={type} onChange={(e) => setType(e.target.value as PlanType)}>{(Object.keys(TYPES) as PlanType[]).map((k) => <option key={k} value={k}>{TYPES[k]}</option>)}</select></label>
      <label><span className="mb-1 block font-semibold">Item</span><select className="field" value={item} onChange={(e) => setItem(e.target.value as 'service')}><option value="service">Service</option><option value="drug">Drug</option></select></label>
      <label><span className="mb-1 block font-semibold">Urgency</span><select className="field" value={urg} onChange={(e) => setUrg(e.target.value as Urgency)}><option value="standard">Standard</option><option value="urgent">Urgent</option></select></label>
      <label><span className="mb-1 block font-semibold">Received on</span><input className="field" type="date" value={d} min="2020-01-01" max="2030-12-31" onChange={(e) => setD(e.target.value)} /></label>
      <label><span className="mb-1 block font-semibold">New York time</span><input className="field" type="time" value={t} onChange={(e) => setT(e.target.value)} /></label></div>
      <div role="status" className="mt-4">{!valid ? <Note tone="warn">Enter a date and a time.</Note> : rule ? <Note tone="warn"><p className="text-xl font-bold">Due {show(rule)}{rule.status === 'proposed' && ' (Scenario)'}</p><p>{rule.text} Source: <RuleLink rule={rule} />.</p></Note> : <Note tone="plain"><p className="font-bold">{NO_RULE}</p><p>Pass this to a person. Call the plan and write down what they say.</p></Note>}</div></Card>
    <Card title="All plan types for this date"><Table caption="Due dates by plan type" head={['Plan type', 'Standard', 'Urgent']} rows={(Object.keys(TYPES) as PlanType[]).map((k) => [TYPES[k], ...(['standard', 'urgent'] as const).map((u) => { const r = valid ? resolveRule(k, item, u, d, 'decision', s.scenario) : null; return r ? <>{show(r)} <span className="text-sm text-mute">({r.id}{r.status === 'proposed' ? ', Scenario' : ''})</span></> : 'No rule: ask a person' })])} />
      <p className="mt-3 text-sm text-mute">Calendar-day rules end at 23:59 clinic time on the due day. Business days skip weekends and federal holidays. Hour rules are exact, even over a clock change.</p></Card>
    <Card title="Ask the rules"><form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (q.trim()) setAns(answer(q)) }}><label className="min-w-0 flex-1 basis-64"><span className="mb-1 block font-semibold">Question about a {TYPES[type]} {item}</span><input className="field" maxLength={200} value={q} onChange={(e) => setQ(e.target.value)} placeholder="What do I do when the due date passes?" /></label><button className="btn btn-main">Ask</button></form>
      <div role="status" className="mt-3 grid gap-2">{ans && <><Note>{ans.r ? <><b>{ans.r.id}:</b> {ans.r.text} (<RuleLink rule={ans.r} />)</> : <><b>{NO_RULE}.</b> Passed to a person.</>}</Note>{ans.cards.map((g) => <Note key={g.id}><b>{g.id}, {g.title}:</b> {g.text} <span className="text-sm">(match {g.score.toFixed(2)})</span></Note>)}</>}</div></Card>
  </Page>
}

const param = (k: string) => new URLSearchParams(location.search).get(k)
export function Escalations() {
  const s = useStore(), open0 = param('case'), [id, setId] = useState<string | null>(open0 && caseIds.has(open0) ? open0 : null)
  const list = CASES.map((x) => caseOf(x.id, s)).filter((c) => c.status === 'sent').map((c) => ({ c, d: dueOf(c, s) })).sort((a, b) => ((a.d?.due_at ?? '9') < (b.d?.due_at ?? '9') ? -1 : 1))
  const cur = list.find((x) => x.c.id === id), msg = cur && s.messages.find((m) => m.id === `${id}-esc-${cur.d?.step}`)
  return <Page title="Escalations" lead="A late answer is escalated. It is never sent again as a new request.">
    <Card title="Waiting for the plan">{list.length === 0 ? <Empty title="Nothing is waiting" next="Sent requests appear here with their due time." /> : <ul className="grid gap-2">{list.map(({ c, d }) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-2 last:border-0"><div><p className="font-bold">{c.id}: {c.service}</p><p className="text-sm text-mute">{planName(c)}. Due {d?.label ?? 'unknown'}{d?.rule.status === 'proposed' && ' (Scenario)'}</p></div><div className="flex items-center gap-2"><Badge tone={d && d.hoursLeft < 0 ? 'bad' : 'warn'}>{d ? overdue(d.daysOverdue, d.hoursLeft) : 'Ask a person'}</Badge><button className="btn" aria-pressed={id === c.id} onClick={() => setId(c.id)}>Open {c.id}</button></div></li>)}</ul>}</Card>
    {cur?.d && <Card title={`${cur.c.id}: Step ${cur.d.step} of 4`} aside={<Badge tone={cur.d.hoursLeft < 0 ? 'bad' : 'warn'}>{overdue(cur.d.daysOverdue, cur.d.hoursLeft)}</Badge>}>
      <ol className="grid gap-2 sm:grid-cols-4">{ESCALATION_STEPS.map((e) => <li key={e.step} aria-current={e.step === cur.d!.step ? 'step' : undefined} className={`rounded-lg border p-3 ${e.step === cur.d!.step ? 'border-2 border-deep bg-tint' : 'border-line'}`}><p className="font-bold">{e.step}. {e.name}{e.step === cur.d!.step && ' (now)'}</p><p className="text-sm text-mute">{e.when}. Owner: {e.owner}</p></li>)}</ol>
      {!msg && <button className="btn btn-main mt-4" onClick={() => escalate(cur.c.id)}>Escalate</button>}
      {msg && <div className="mt-4 rounded-lg border border-line p-4" role="status"><div className="flex flex-wrap items-center justify-between gap-2"><h3>Message to the plan</h3><Badge tone={msg.status === 'Not sent' ? 'warn' : 'ok'}>{msg.status}</Badge></div><p className="mt-2">{msg.text}</p><p className="mt-2 text-sm text-mute">Rule: <RuleLink rule={cur.d.rule} />. Left out on purpose: patient name and chart lines, because the plan does not need them for this step.</p>
        {msg.status === 'Not sent' && <button className="btn btn-main mt-3" onClick={() => approveMessage(msg.id)}>Approve</button>}</div>}</Card>}
  </Page>
}
const caseIds = new Set(CASES.map((c) => c.id))
export const overdue = (days: number, hours: number) => hours < 0 ? (days ? `${days} ${days === 1 ? 'day' : 'days'} overdue` : 'Overdue today') : hours < 48 ? `${Math.floor(hours)} hours left` : `${Math.ceil(hours / 24) - 1} days left`

const PT = (c: CaseRec, l: Lang, s: State) => { const d = dueOf(c, s), k = c.status === 'sent' && d && d.hoursLeft < 0 ? 'late' : c.status; return `${PATIENT[k][l]}${c.status === 'sent' && d && d.hoursLeft >= 0 ? ` ${PATIENT.due[l]} ${localDay(localDate(d.due_at), l)}.` : ''} ${PATIENT.todoText[l]} ${PATIENT.emergency[l]}` }
export function Messages() {
  const s = useStore(), [id, setId] = useState('PA-108'), c = caseOf(id, s), lang = s.patientLang[id] ?? 'en'
  const draft = () => { const text = PT(c, lang, s), bad = guard([{ text, line_no: null, clinical: false }], { caseRec: c, kind: 'patient' }); if (bad.length) { set({ notice: bad[0].message }); return } draftMessage({ id: `${id}-patient-${lang}-${c.status}`, caseId: id, to: 'patient', subject: `Update for ${c.alias} (${LANGS[lang]})`, text, status: 'Not sent', ruleIds: [] }) }
  return <Page title="Messages" lead="Messages to plans and patients. Nothing leaves until a person approves, and in this demo sending is simulated.">
    <Card title="Write a patient update"><CasePick id={id} set={setId} cases={CASES} /><p className="mt-2 text-mute">Language for this patient: {LANGS[lang]}. Change it in <Link to="/app/settings">Settings</Link>. Patient messages never contain a diagnosis or a risk score.</p><button className="btn btn-main mt-3" onClick={draft}>Draft patient update</button></Card>
    {s.messages.length === 0 ? <Empty title="No messages yet" next="Draft a patient update above, or escalate a late case." /> : <ul className="grid gap-3">{[...s.messages].reverse().map((m) => <li key={m.id} className="card"><div className="flex flex-wrap items-center justify-between gap-2"><h2>{m.subject}</h2><Badge tone={m.status === 'Not sent' ? 'warn' : 'ok'}>{m.status}</Badge></div><p className="text-sm text-mute">To the {m.to}. {m.ruleIds.length ? `Rule used: ${m.ruleIds.join(', ')}` : 'No rule needed.'}</p><p className="mt-2">{m.text}</p><div className="mt-3 flex flex-wrap gap-2">{m.status === 'Not sent' && <button className="btn btn-main" onClick={() => approveMessage(m.id)}>Approve</button>}<CopyButton text={m.text} /></div></li>)}</ul>}
  </Page>
}

export function Appeals() {
  const s = useStore(), p0 = param('case'), [id, setId] = useState<string | null>(p0 && caseIds.has(p0) ? p0 : null)
  const list = CASES.filter((c) => caseOf(c.id, s).status === 'denied'), c = id && list.some((x) => x.id === id) ? caseOf(id, s) : null
  const x = c ? cs(c.id, s) : null, a = c && appealBy(c), f = x?.read?.findings.find((k) => k.criterion_id === c!.denial!.criterionId)
  const bad = c && x?.appeal && x.read ? guard(x.appeal.sentences, { caseRec: c, findings: x.read.findings, urgentAttested: x.attested, kind: 'letter', linesAllowed: used(x.read.findings) }) : []
  return <Page title="Appeals" lead="Put the plan’s reason beside the chart line that answers it. Review every denial within 2 working days.">
    <Card title="Denied requests"><ul className="grid gap-2">{list.map((d) => { const by = appealBy(d); return <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-2 last:border-0"><div><p className="font-bold">{d.id}: {d.service}</p><p className="text-sm text-mute">“{d.denial!.reason}”. {by ? `Appeal by ${showDate(by.date)}` : NO_RULE}</p></div><button className="btn" aria-pressed={id === d.id} onClick={() => setId(d.id)}>Open {d.id}</button></li> })}</ul></Card>
    {c && x && <Card title={`${c.id}: ${c.service}, ${planName(c)}`} aside={a ? <Badge tone="warn">Appeal by {showDate(a.date)}</Badge> : <Badge>{NO_RULE}</Badge>}>
      {a ? <p className="text-mute">Notice dated {showDate(c.denial!.noticeDate)}. {a.rule.text} Source: <RuleLink rule={a.rule} />.</p> : <p className="text-mute">The records hold no appeal window for this plan type. A person must read the denial notice for the date.</p>}
      <button className="btn btn-main mt-3" onClick={() => buildAppeal(c.id)}>Build appeal</button>
      {x.appeal && f && <div className="mt-4 grid gap-4" role="status"><div className="grid gap-3 sm:grid-cols-2"><div className="rounded-lg border border-bad p-3"><h3>The plan said</h3><p className="mt-1">“{c.denial!.reason}”</p></div><div className={`rounded-lg border p-3 ${f.result === 'met' ? 'border-ok' : 'border-bad'}`}><h3>The chart says</h3>{f.line_no ? <p className="mt-1"><Cite n={f.line_no} /> {c.chart[f.line_no - 1]} {f.amount !== null && <b>{f.amount} days.</b>}</p> : <p className="mt-1">Not found in the chart.</p>}<div className="mt-2"><ResultBadge r={f.result} /></div></div></div>
        {f.result !== 'met' && <Note tone="warn"><b>The chart does not answer this reason: {f.detail}.</b> An appeal is likely to be weak. Ask the doctor about a call with the plan, or finish the missing care and send a new request.</Note>}
        {c.missingAttachment && f.result === 'met' && <Note tone="warn">Attach the report behind L{f.line_no}. The plan said it was missing.</Note>}
        <div><h3 className="mb-2">Draft appeal</h3><Sentences items={x.appeal.sentences} bad={bad} /></div>
        <div className="flex flex-wrap items-center gap-2"><button className="btn btn-main" disabled={bad.length > 0 || f.result !== 'met' || x.appeal.approved} onClick={() => setLetter(c.id, 'appeal', { ...x.appeal!, approved: true }, 'Approved appeal for')}>{x.appeal.approved ? 'Approved' : 'Approve appeal'}</button><CopyButton text={letterText(x.appeal.sentences)} label="Copy appeal" /><Badge tone={x.appeal.approved ? 'ok' : 'warn'}>{x.appeal.approved ? 'Approved, filing is simulated' : 'Not sent'}</Badge></div></div>}</Card>}
  </Page>
}

export function SettingsPage() {
  const s = useStore(), [style, setStyle] = useState(s.style), [err, setErr] = useState('')
  const saveStyle = (v: string) => { const p = privacyProblem(v), g = guard([{ text: v, line_no: null, clinical: false }], { caseRec: CASES[0], kind: 'letter' }); if (p || g.length) { setErr(p ?? 'A closing line cannot carry clinical facts or the word “urgent”.'); return } setErr(''); set({ style: v || DEFAULT_STYLE, notice: 'Letter style saved.' }); log('Coordinator (Rosa)', 'Changed letter style', s.style, v) }
  const saveRepeats = (id: string, v: string[]) => { set({ repeats: { ...s.repeats, [id]: v } }); log('Coordinator (Rosa)', `Changed memory for ${id}`, s.repeats[id] ?? [], v) }
  return <Page title="Settings and memory" lead="This is everything FirstPass remembers. Facts about one patient are never carried to another case.">
    <Card title="Letter style"><label><span className="mb-1 block font-semibold">Closing line for every letter</span><input className="field" maxLength={200} value={style} onChange={(e) => setStyle(e.target.value)} /></label>{err && <p role="alert" className="mt-2 font-semibold text-bad">{err}</p>}<div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-main" onClick={() => saveStyle(style)}>Save style</button><button className="btn" onClick={() => { setStyle(DEFAULT_STYLE); saveStyle(DEFAULT_STYLE) }}>Erase my style</button></div></Card>
    <Card title="What each plan keeps asking for"><p className="mb-3 text-mute">Kept for 12 months. The next request to that plan includes these items. Separate items with a comma.</p><div className="grid gap-3">{PLANS.map((p) => <div key={p.id} className="flex flex-wrap items-end gap-2"><label className="min-w-0 flex-1 basis-60"><span className="mb-1 block font-semibold">{p.name}</span><input key={(s.repeats[p.id] ?? []).join()} className="field" maxLength={160} defaultValue={(s.repeats[p.id] ?? []).join(', ')} placeholder="Nothing remembered" onBlur={(e) => { const v = e.target.value.split(',').map((x) => x.trim()).filter(Boolean); if (privacyProblem(e.target.value)) { set({ notice: privacyProblem(e.target.value)! }); e.target.value = (s.repeats[p.id] ?? []).join(', ') } else if (v.join() !== (s.repeats[p.id] ?? []).join()) saveRepeats(p.id, v) }} /></label><button className="btn" onClick={() => saveRepeats(p.id, [])} aria-label={`Erase memory for ${p.name}`}>Erase</button></div>)}</div></Card>
    <Card title="Patient language"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{CASES.map((c) => <label key={c.id}><span className="mb-1 block font-semibold">{c.alias} ({c.id})</span><select className="field" value={s.patientLang[c.id] ?? 'en'} onChange={(e) => { set({ patientLang: { ...s.patientLang, [c.id]: e.target.value as Lang } }); log('Coordinator (Rosa)', `Changed language for ${c.id}`, s.patientLang[c.id] ?? 'en', e.target.value) }}>{(Object.keys(LANGS) as Lang[]).map((l) => <option key={l} value={l}>{LANGS[l]}</option>)}</select></label>)}</div>
      <p className="mt-3 text-sm text-mute">Language is used only to write messages. It is never used in a finding or a score.</p></Card>
    <Card title="Erase all memory"><p className="text-mute">Clears the style, plan requests, patient languages and corrected labels. Cases and the audit log stay.</p><button className="btn mt-3" onClick={() => { set({ style: DEFAULT_STYLE, repeats: {}, patientLang: {}, extra: [], notice: 'Memory erased.' }); setStyle(DEFAULT_STYLE); log('Coordinator (Rosa)', 'Erased all memory', '', '') }}>Erase memory</button></Card>
  </Page>
}

export function Patient() {
  const s = useStore(), l = s.lang, [code, setCode] = useState('PA-108'), [shown, setShown] = useState('PA-108')
  const known = caseIds.has(shown), c = known ? caseOf(shown, s) : null, d = c && dueOf(c, s), k = c ? (c.status === 'sent' && d && d.hoursLeft < 0 ? 'late' : c.status) : null
  return <Page title={PATIENT.title[l]} lead={PATIENT.lead[l]}>
    <div role="group" aria-label="Language" className="flex flex-wrap gap-2">{(Object.keys(LANGS) as Lang[]).map((x) => <button key={x} lang={x} className={`btn ${x === l ? 'btn-main' : ''}`} aria-pressed={x === l} onClick={() => set({ lang: x })}>{LANGS[x]}</button>)}</div>
    <Card><form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); setShown(code.trim().toUpperCase()) }}><label className="min-w-0 flex-1 basis-48"><span className="mb-1 block font-semibold">{PATIENT.code[l]}</span><input className="field" maxLength={10} value={code} onChange={(e) => setCode(e.target.value)} /></label><button className="btn btn-main">{PATIENT.show[l]}</button></form><p className="mt-2 text-sm text-mute">{PATIENT.sample[l]}: PA-101, PA-104, PA-105, PA-108</p></Card>
    <div role="status">{!c || !k ? <Note tone="bad">{PATIENT.wrong[l]}</Note> : <Card><p className="text-sm text-mute">{PATIENT.service[l]} {c.id}</p><p className="mt-1 text-2xl font-bold">{PATIENT[k][l]}</p>{c.status === 'sent' && d && <p className="mt-3"><b>{PATIENT.due[l]}:</b> {localDay(localDate(d.due_at), l)}</p>}<h2 className="mt-5">{PATIENT.todo[l]}</h2><p className="mt-1">{PATIENT.todoText[l]}</p></Card>}</div>
    <Note tone="bad">{PATIENT.emergency[l]}</Note>
  </Page>
}
