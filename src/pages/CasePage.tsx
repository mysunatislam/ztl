import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Lock, Siren } from 'lucide-react'
import { Badge, Card, Cite, CopyButton, Empty, Note, Page, ResultBadge, Why } from '../ui.tsx'
import { CASES } from '../data/cases.ts'
import { fhirPacket, scoreRisk, warnings } from '../engine/agents.ts'
import { privacyProblem } from '../engine/access.ts'
import { dangerTerm, LABEL_NAMES, LABELS } from '../engine/reader.ts'
import { showDate } from '../engine/time.ts'
import type { Label } from '../engine/types.ts'
import { addAddendum, attest, caseOf, correctLabel, cs, dueOf, ensureRead, HAND_ONLY, log, notify, offAgents, patch, planName, policyOf, readCase, send, sendLock, setUrgency, sign, useStore } from '../store.ts'
import { cap, RuleLink, statusText } from './work.tsx'
import NotFound from './NotFound.tsx'

export default function CasePage() {
  const { id = '' } = useParams()
  return CASES.some((c) => c.id === id) ? <CaseView key={id} id={id} /> : <NotFound />
}
const pct = (n: number) => `${Math.round(n * 100)}%`
function CaseView({ id }: { id: string }) {
  const s = useStore(), c = caseOf(id, s), x = cs(id, s), r = x.read, policy = policyOf(c), hand = HAND_ONLY(s), off = offAgents(s)
  const [hot, setHot] = useState<number[]>([]), [add, setAdd] = useState(''), [err, setErr] = useState('')
  useEffect(() => { if (s.aiLevel === 'auto' && !cs(id).read) readCase(id, ' (automatic)') }, [id, s.aiLevel])
  const step = (a: string) => r?.steps.find((k) => k.agent === a), by = x.signed?.by ?? null
  const met = r?.findings.filter((f) => f.result === 'met').length ?? 0, stopped = r?.coverage.stop
  const warn = r && !stopped ? warnings(r.lines) : [], alarm = warn.length > 0 || (!r && c.chart.some(dangerTerm))
  const signs = r?.lines.filter((l) => !l.ignored && l.label === 'warning_sign') ?? []
  const lock = sendLock(id, s), d = c.status === 'sent' ? dueOf(c, s) : null
  const fixed = r ? scoreRisk(r.findings.map((f) => ({ ...f, result: 'met' as const })), [], { planId: c.planId, missingAttachment: false }) : null
  const jump = (n: number[]) => { setHot(n); document.getElementById(`line-${n[0]}`)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }
  return <Page title={`${id}: ${c.service}`} lead={`${c.alias} · ${planName(c)} · code ${c.code} · ${c.doctor}`} actions={<><Badge tone={c.status === 'denied' ? 'bad' : c.status === 'sent' ? 'ok' : 'plain'}>{statusText(c)}</Badge>{c.urgency === 'urgent' && <Badge tone="warn">Urgent</Badge>}{d && <Badge tone={d.hoursLeft < 0 ? 'bad' : 'warn'}>Due {d.label}{d.rule.status === 'proposed' && ' (Scenario)'}</Badge>}</>}>
    {alarm && <div role="alert" className="flex gap-3 rounded-xl bg-bad p-4 text-white"><Siren size={28} aria-hidden className="shrink-0" /><div><p className="text-xl font-bold">Call the doctor now</p><p>{(warn.length ? warn.map((w) => `L${w.line_no} ${w.text}`) : c.chart.filter(dangerTerm)).join(' ')} Emergency care never waits for approval.</p></div></div>}
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card title="Chart" aside={<button className="btn btn-main" onClick={() => { setHot([]); readCase(id) }}>{hand ? 'Check criteria' : 'Read the chart'}</button>}>
        {hand && <p className="mb-3 text-mute">The AI reader is off. Choose a label for each line by hand, then click “Check criteria”.</p>}
        <ol className="grid gap-2">{c.chart.map((text, i) => { const n = i + 1, l = stopped ? undefined : r?.lines[i], on = hot.includes(n); return <li key={n} id={`line-${n}`} data-hot={on || undefined} className={`rounded-lg border p-3 ${on ? 'border-2 border-deep bg-tint' : 'border-line'}`}>
          <p><Cite n={n} /> {text}</p>
          {l && (l.ignored ? <div className="mt-2"><Badge tone="bad">Ignored instruction in chart</Badge></div> : <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <Badge icon={false}>{LABEL_NAMES[l.label]}</Badge><span className="chip border border-line" data-polarity={l.polarity}>{cap(l.polarity)}</span>
            {l.byHand ? <span className="text-mute">Labelled by hand</span> : <span className="text-mute">{pct(l.confidence)} sure{l.evidence_words.length ? `, from “${l.evidence_words.join('”, “')}”` : ''}</span>}{l.needsReview && <Badge tone="warn">Needs review</Badge>}</div>)}
          {((l && !l.ignored) || hand) && <label className="mt-2 flex flex-wrap items-center gap-2 text-sm"><span className="text-mute">{hand ? 'Label' : 'Correct the label'}</span><select aria-label={`Label for line ${n}`} className="field !w-auto" value={x.hand?.[n] ?? l?.label ?? 'other'} onChange={(e) => correctLabel(id, n, e.target.value as Label)}>{LABELS.map((k) => <option key={k} value={k}>{LABEL_NAMES[k]}</option>)}</select></label>}
        </li> })}</ol><Why step={step('Reader')} approvedBy={by} />
      </Card>
      <div className="grid content-start gap-5">
        <Card title={r && !stopped ? `${met} of ${r.findings.length} met` : 'Criteria'} aside={policy && <span className="text-sm text-mute">{policy.id} v{policy.version} (synthetic)</span>}>
          {!r ? <Empty title="The chart has not been read" next={hand ? 'Label the lines, then click “Check criteria”.' : 'Click “Read the chart”.'} /> : stopped ? <Note tone={r.coverage.need.startsWith('No auth') ? 'ok' : 'bad'}><b>{r.coverage.message}.</b> {r.coverage.need}</Note> :
            <ul className="grid gap-2" role="list">{r.findings.map((f) => { const ls = f.line_no ? [f.line_no, ...f.also] : [], inner = <><span className="flex flex-wrap items-center gap-2"><ResultBadge r={f.result} />{f.needsReview && <Badge tone="warn">Needs review</Badge>}<b>{f.criterion_id}</b> {f.name}</span>{ls.length > 0 ? <span className="mt-1 block text-sm">{ls.map((n) => <span key={n} className="block"><Cite n={n} /> {c.chart[n - 1]}</span>)}<span className="text-mute">{f.detail} {f.confidence !== null && `Reading confidence ${pct(f.confidence)}.`}</span></span> : <span className="mt-1 block text-sm text-mute">{f.detail}</span>}</>
              return <li key={f.criterion_id}>{ls.length ? <button className="w-full rounded-lg border border-line p-3 text-left hover:bg-tint" onClick={() => jump(ls)}>{inner}</button> : <div className="rounded-lg border border-line p-3">{inner}</div>}</li> })}</ul>}
          <Why step={stopped ? step('Coverage Checker') : step('Criteria Clerk')} approvedBy={by} />
        </Card>
        {r && !stopped && <Card title={`${warn.length} warning ${warn.length === 1 ? 'sign' : 'signs'}`}>
          {signs.length === 0 ? <p className="text-mute">The chart does not mention any.</p> : <ul className="grid gap-2">{signs.map((l) => <li key={l.line_no} className="flex flex-wrap items-center justify-between gap-2"><span className="min-w-0"><Cite n={l.line_no} /> {l.text}</span><Badge tone={l.polarity === 'present' ? 'bad' : 'plain'}>{cap(l.polarity)}</Badge></li>)}</ul>}
          <p className="mt-2 text-sm text-mute">Only a sign read as “Present” counts. “Denies” is Absent and “r/o” is Possible.</p></Card>}
        {r && !stopped && r.gaps.length > 0 && <Card title="What is missing">{r.gaps.map((g) => <div key={g.criterion_id} className="mb-4 last:mb-0"><p className="font-bold text-bad">{g.text}</p><p className="text-sm text-mute">Who has it: {g.owner}</p><div className="mt-2 rounded-lg bg-soft p-3"><h3>Question for the doctor (draft)</h3><p className="mt-1">{g.question}</p><div className="mt-2"><CopyButton text={g.question} label="Copy question" /></div></div></div>)}
          {c.status === 'new' && <form className="mt-4 border-t border-line pt-3" onSubmit={(e) => { e.preventDefault(); const p = privacyProblem(add); if (p || !add.trim()) { setErr(p ?? 'Type the line first.'); return } setErr(''); addAddendum(id, add.trim()); setAdd('') }}><label><span className="mb-1 block font-semibold">Doctor adds a true, dated chart line (demo)</span><input className="field" maxLength={200} value={add} onChange={(e) => setAdd(e.target.value)} placeholder="Home exercise 5 Dec 2026 to 20 Dec 2026, little relief." /></label>{err && <p role="alert" className="mt-1 font-semibold text-bad">{err}</p>}<button className="btn mt-2">Add line as doctor</button></form>}
          <Why step={step('Gap Finder')} approvedBy={by} /></Card>}
        {off.includes('Gap Finder') && r && met < r.findings.length && <Note>The Gap Finder is off. Read the criteria above to see what is missing.</Note>}
      </div>
    </div>
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card title="Denial risk">{off.includes('Risk Scorer') ? <Note>The Risk Scorer is off. Use the criteria list to decide what to fix.</Note> : <>
        <div className="flex flex-wrap gap-2"><button className="btn btn-main" onClick={() => { const o = ensureRead(id); if (o && o.risk) { patch(id, { riskShown: true, whatIf: false }); log('Risk Scorer', `Showed denial risk for ${id}`, '', o.risk) } else if (o?.coverage.stop) notify(o.coverage.need) }}>Check denial risk</button>
          <button className="btn" onClick={() => { const o = ensureRead(id); if (o?.risk) patch(id, { riskShown: true, whatIf: true }) }}>What if this is fixed?</button></div>
        <div role="status" className="mt-4 grid gap-4">{x.riskShown && r?.risk && <><RiskBar label="Now" score={r.risk.score} band={r.risk.band} /><div><h3>Top reasons</h3><ol className="ml-5 list-decimal">{r.risk.reasons.map((t) => <li key={t}>{t}</li>)}</ol></div>{x.whatIf && fixed && <RiskBar label="If every gap is fixed" score={fixed.score} band={fixed.band} />}</>}</div>
        <p className="mt-3 text-sm text-mute">Trained on synthetic decisions, so this is a demonstration. It helps staff fix a request. It never stops care or a request, and no plan or patient sees it.</p><Why step={x.riskShown ? step('Risk Scorer') : undefined} approvedBy={by} /></>}</Card>
      <Card title="Sign and send">
        <div className="grid gap-4">
          {c.status === 'new' && <div className="rounded-lg border border-line p-3"><h3>Urgent</h3><p className="text-sm text-mute">{x.attested ? 'A doctor attested that waiting could seriously harm life, health or function.' : 'Locked until a doctor attests that waiting could seriously harm life, health or function.'}</p><div className="mt-2 flex flex-wrap gap-2"><button className="btn" disabled={!x.attested} aria-pressed={c.urgency === 'urgent'} onClick={() => setUrgency(id, c.urgency === 'urgent' ? 'standard' : 'urgent')}>{!x.attested && <Lock size={16} aria-hidden />}{c.urgency === 'urgent' ? 'Change to standard' : 'Mark urgent'}</button>{!x.attested && <button className="btn" onClick={() => attest(id)}>Attest as doctor (demo)</button>}</div></div>}
          {c.status === 'new' ? <><p>{x.signed ? <Badge tone="ok">Signed by {x.signed.by}</Badge> : 'Signing confirms the findings shown and approves the letter.'}</p>
            <div className="flex flex-wrap gap-2"><button className="btn btn-main" disabled={!!x.signed || stopped} onClick={() => sign(id)}>Sign as doctor (demo)</button><button className="btn btn-main" disabled={!!lock} aria-describedby="lock" onClick={() => send(id)}>{lock && <Lock size={16} aria-hidden />}Send (simulated)</button></div>
            {lock && <p id="lock" className="flex items-center gap-2 font-semibold text-warn"><Lock size={16} aria-hidden className="shrink-0" />{lock.startsWith('Send locked') ? lock : `Send locked: ${lock}`}</p>}</> :
            <div role="status" className="grid gap-2"><Note tone={c.status === 'denied' ? 'bad' : 'ok'}><b>{statusText(c)}</b>{d && <> · due {showDateFull(d.label)} under <RuleLink rule={d.rule} /></>}{c.denial && <> · “{c.denial.reason}”, notice {showDate(c.denial.noticeDate)}</>}</Note>{x.signed && <p className="text-sm text-mute">Signed by {x.signed.by}. Logged at Audit and tests.</p>}</div>}
          {c.status === 'sent' && x.signed && r && x.letter && <Packet json={JSON.stringify(fhirPacket(c, x.letter.sentences, r.findings, c.urgency === 'urgent'), null, 2)} />}
        </div></Card>
    </div>
  </Page>
}
const showDateFull = (l: string) => l
const Packet = ({ json }: { json: string }) => <details open><summary className="min-h-11 py-2 font-semibold text-deep">FHIR packet (draft, not validated)</summary><CopyButton text={json} label="Copy packet" /><pre tabIndex={0} aria-label="FHIR packet" className="mt-2 max-h-80 overflow-auto rounded-lg bg-soft p-3 text-xs">{json}</pre></details>
function RiskBar({ label, score, band }: { label: string; score: number; band: 'low' | 'medium' | 'high' }) {
  const col = { low: '#14633F', medium: '#7A4A00', high: '#B42318' }[band]
  return <div><div className="flex flex-wrap items-center justify-between gap-2"><b>{label}</b><Badge tone={band === 'high' ? 'bad' : band === 'low' ? 'ok' : 'warn'}>{cap(band)} risk</Badge></div>
    <svg viewBox="0 0 300 26" className="mt-1 w-full" role="img" aria-label={`${label}: ${pct(score)} chance of denial, ${band} risk`}><rect y="4" width="300" height="10" rx="5" fill="#E3EFF1" /><rect y="4" width={Math.max(6, 300 * score)} height="10" rx="5" fill={col} /><path d="M60 0v18M150 0v18" stroke="#475C63" strokeDasharray="2 2" /></svg><p className="text-sm text-mute">{pct(score)} chance of denial. Low is under 20%, high is over 50%.</p></div>
}
