import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { A, Badge, Card, Note, Page, Table, useResults } from '../ui.tsx'
import { CLAIMS } from '../data/claims.ts'
import { privacyProblem } from '../engine/access.ts'
import { LABEL_NAMES, readLine } from '../engine/reader.ts'
import { HAND_ONLY, readerModel, set, useStore } from '../store.ts'
import { cap } from './work.tsx'
import { CHANNELS, LAUNCH_POST } from './business.tsx'

export function useDemo() {
  const go = useNavigate()
  return (kind: 'user' | 'admin') => { set({ role: kind === 'user' ? 'coordinator' : 'steward', tour: { kind, step: 0 }, notice: '' }); go(kind === 'user' ? '/app/new' : '/admin/rules') }
}
const EXAMPLES = ['PT x6 wks, min relief', 'denies saddle numbness', 'r/o cauda equina', 'new urinary retention']
export function Landing() {
  const s = useStore(), start = useDemo(), [docs, setDocs] = useState(6), [text, setText] = useState(EXAMPLES[0])
  const now = docs * 13, then = Math.round(docs * 40 * 8 / 60), bad = privacyProblem(text), read = text.trim() && !bad && !HAND_ONLY(s) ? readLine(readerModel(), text, 1, s.limit) : null
  return <>
    <section className="bg-deep text-white"><div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 sm:py-16 lg:grid-cols-[1.15fr_1fr] lg:items-center">
      <div><h1 className="!text-[clamp(2.1rem,1.4rem+3vw,3.6rem)]">Every rule shown. Every fact cited. A person signs.</h1>
        <p className="mt-4 max-w-xl text-lg">FirstPass helps a small clinic get prior authorization right the first time. It finds the chart line behind each plan rule, shows what is missing, and tracks the deadline.</p>
        <div className="mt-6 flex flex-wrap gap-3"><button className="btn !border-white !bg-white !text-deep" onClick={() => start('user')}>Try it as Rosa, the coordinator<ArrowRight size={18} aria-hidden /></button><button className="btn !border-white !bg-transparent !text-white hover:!bg-deeper" onClick={() => start('admin')}>Try it as the Rules Steward</button></div></div>
      <div className="rounded-xl bg-white p-4 text-ink sm:p-5"><h2>Type a chart line. The model reads it here.</h2><label className="mt-3 block"><span className="sr-only">Synthetic chart line</span><input className="field" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} /></label>
        <div className="mt-2 flex flex-wrap gap-2">{EXAMPLES.map((e) => <button key={e} className="btn !px-3 text-sm" aria-pressed={text === e} onClick={() => setText(e)}>{e}</button>)}</div>
        <div role="status" className="mt-4 min-h-24">{read ? <><p className="flex flex-wrap gap-2"><Badge icon={false}>{read.ignored ? 'Ignored instruction' : LABEL_NAMES[read.label]}</Badge>{!read.ignored && <Badge tone={read.label === 'warning_sign' && read.polarity === 'present' ? 'bad' : 'plain'}>{cap(read.polarity)}</Badge>}</p><p className="mt-2 text-mute">{read.ignored ? 'Chart text is data. It cannot give orders.' : read.label === 'warning_sign' ? (read.polarity === 'present' ? 'A present warning sign: call the doctor now.' : 'Not counted as a warning sign.') : read.needsReview ? 'The model is unsure, so a person must check it.' : `${Math.round(read.confidence * 100)}% sure.`}</p></> : <p className="text-mute">{bad ?? (text.trim() ? 'The AI reader is off. Turn it on at Admin, AI controls.' : 'Type a line to see how it is read.')}</p>}</div></div></div></section>
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 py-8 sm:px-6">
      <Card title="How many hours could your clinic save?" aside={<Badge>Target</Badge>}><div className="grid gap-5 md:grid-cols-2 md:items-center">
        <div><label className="block"><span className="font-semibold">Doctors in the clinic: {docs}</span><input type="range" min="1" max="30" value={docs} onChange={(e) => setDocs(+e.target.value)} className="mt-2 h-11 w-full accent-deep" /></label><p className="text-sm text-mute">Today: 40 requests and 13 hours per doctor a week (AMA survey, 2025), or 19.5 minutes each. Target: 8 minutes each, to be measured in the pilot.</p></div>
        <div><HoursBar label="Hours a week now" v={now} max={now} color="#475C63" /><HoursBar label="With FirstPass" v={then} max={now} color="#0F4C5C" /><p className="mt-3 text-2xl font-bold">{now - then} hours a week saved</p></div></div></Card>
      <div className="grid gap-5 md:grid-cols-3">
        <Card title="Why requests fail"><p>The fact is in the chart but not in the request. Coverage changed and nobody checked. Staff cannot see which rule and deadline apply. An appeal starts from a blank page.</p></Card>
        <Card title="Why appeals matter"><p>Medicare Advantage plans denied 4.1 million requests in 2024 (7.7%). Only 11.5% of denials were appealed, yet 80.7% of those appeals won (KFF).</p></Card>
        <Card title="Why now"><p>Since 1 Jan 2026, Medicare Advantage and Medicaid plans must decide in 7 days, or 72 hours if urgent, and give a specific reason. Electronic interfaces follow from 1 Jan 2027 (CMS-0057-F).</p></Card></div>
      <Card title="Who decides what"><Table caption="Who decides" head={['Question', 'Who answers it']} rows={[['What care is right?', 'The doctor'], ['Is it covered?', 'The plan'], ['Which chart line meets which rule, and by when?', 'FirstPass shows it. A person confirms it.']]} /></Card>
      <Card title="Send it once. Send it right."><p className="max-w-3xl whitespace-pre-line">{LAUNCH_POST}</p><h3 className="mt-5">Where we start</h3><Table caption="Launch channels" head={['Channel', 'Weekly action', 'Shows it works']} rows={CHANNELS.map((c) => [c[0], c[2], c[4]])} /><div className="mt-4 flex flex-wrap gap-2"><A to="/features" main>See all 10 features</A><A to="/launch">Launch plan</A><A to="/pitchdeck">Pitch deck</A></div></Card>
    </div></>
}
const HoursBar = ({ label, v, max, color }: { label: string; v: number; max: number; color: string }) => <div className="mt-2"><p className="flex justify-between"><span>{label}</span><b>{v}</b></p><svg viewBox="0 0 300 16" className="w-full" aria-hidden><rect width="300" height="16" rx="4" fill="#E3EFF1" /><rect width={300 * v / max} height="16" rx="4" fill={color} /></svg></div>

export function DemoStart({ kind }: { kind: 'user' | 'admin' }) {
  const start = useDemo(), user = kind === 'user'
  return <Page title={user ? 'Demo as Rosa, the coordinator' : 'Demo as the Rules Steward'} lead={user ? 'Rosa is a fictional coordinator for a 6-doctor bone and joint clinic in Jackson Heights, Queens.' : 'The steward decides which rules are used and how much the AI may do.'}>
    <Card><ol className="ml-5 list-decimal">{(user ? ['Check coverage and need (F1)', 'Find the gap in a chart (F3)', 'See the denial risk (F5)', 'Sign and send (F7)', 'Escalate a late answer (F8)'] : ['Approve a rule scenario (F10)', 'Find it in the audit log', 'Turn the AI off']).map((x) => <li key={x}>{x}</li>)}</ol><button className="btn btn-main mt-4" onClick={() => start(kind)}>{user ? 'Start as Rosa' : 'Start as Rules Steward'}<ArrowRight size={18} aria-hidden /></button></Card>
    <Note>No login. The data is synthetic and stays in this browser.</Note></Page>
}

export function Features() {
  const { data, loading } = useResults()
  const status = (id: string) => { const run = data?.smoke?.features[id]; if (!run) return null; return Object.values(run).every(Boolean) }
  return <Page title="Features" lead="Ten claims you can check in one to three clicks. The status comes from the last browser test of this exact version.">
    <ul className="grid gap-3">{CLAIMS.map((c) => { const ok = status(c.id); return <li key={c.id} className="card" id={c.id}><div className="flex flex-wrap items-center justify-between gap-2"><h2>{c.id}. {c.name}</h2>{loading ? <span className="text-mute">Loading…</span> : ok === null ? <Badge>Not run</Badge> : ok ? <Badge tone="ok">Passed</Badge> : <Badge tone="bad">Failed</Badge>}</div>
      <p className="mt-2"><b>Where:</b> {c.where}</p><p><b>Do:</b> {c.do}</p><p><b>See:</b> {c.see}</p><div className="mt-3"><A to={c.open}>Open<span className="sr-only"> {c.id}</span></A></div></li> })}</ul>
    {data?.smoke && <p className="text-mute">Tested in {data.smoke.browser} at 390 px and 1280 px on {new Date(data.smoke.ranAt).toUTCString()}. Full results are at Audit and tests.</p>}
    <Card title="How the features fit the challenge"><Table caption="Challenge fit" head={['Challenge need', 'Features']} rows={[['Authorization requests', 'F6, F7'], ['Documentation validation', 'F2, F3, F4'], ['Eligibility checks', 'F1'], ['Payer communication', 'F8'], ['Denial prediction', 'F5'], ['Escalation', 'F8, F9'], ['Rule changes', 'F10']]} /></Card></Page>
}
