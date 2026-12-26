import { useEffect, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { A, Badge, Card, CopyButton, Failed, Loading, Page, Table, useFile } from '../ui.tsx'

export const LAUNCH_POST = `Send it once. Send it right.
A coordinator in a 6-doctor clinic can spend 78 hours a week on prior authorization with the doctors. Often the fact the plan wants is already in the chart, just not in the request.
FirstPass puts the chart line beside each plan rule, shows what is missing before you send, and tracks the deadline. A doctor signs. Nothing is sent without a person.
The public demo uses synthetic data. Try it, then tell us which rule slows your clinic down most.`
const EMAIL = `Subject: Fewer denials to rework for your clinics

Hello,

Your team sees the denials after they happen. FirstPass catches the gap before the request goes out: it matches each plan rule to a line in the chart and shows what is missing.

The demo is public and uses synthetic data only. It needs no login.

Could we run it on 20 upcoming lumbar and knee requests with one of your clinics? The first 20 are free. We will measure minutes per request and denials, and share the numbers with you either way.

Thank you,
The FirstPass team`
const SCRIPT = `0-5 s: "This request will be denied. The chart shows 32 days of therapy. The plan needs 42."
5-12 s: Open PA-102 and click Read the chart. "FirstPass finds the gap and drafts the question for the doctor."
12-20 s: Open PA-101. "Here all five rules are met, and each one shows its chart line. The doctor signs. Then we send."
20-26 s: Open PA-108 and click Escalate. "This answer is one day late. The message cites the rule."
26-30 s: "FirstPass. Send it once. Send it right."`
export const CHANNELS = [
  ['Medical billing companies', 'Founder', 'Call 5 companies and run 1 joint demo', '$200 a week (assumption)', 'Clinics that send 20 requests'],
  ['Clinic manager groups in Queens', 'Clinic lead', 'Attend 1 meeting and offer 3 free chart reviews', '$75 a week (assumption)', 'Set-up calls booked'],
  ['Chart-system marketplaces', 'Engineer', 'Move 1 listing step forward', '$100 a week (assumption)', 'Installs that reach a first signed request'],
]
export function Launch() {
  const Block = ({ title, text }: { title: string; text: string }) => <Card title={title} aside={<CopyButton text={text} />}><p className="whitespace-pre-line">{text}</p></Card>
  return <Page title="Launch plan" lead="Send it once. Send it right.">
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2"><Block title="Launch post" text={LAUNCH_POST} /><Block title="Email to billing companies" text={EMAIL} /></div><Block title="30-second demo script" text={SCRIPT} />
    <Card title="Channel plan"><Table caption="Channel plan" head={['Channel', 'Owner', 'Weekly action', 'Cost', 'Number that shows it works']} rows={CHANNELS} /></Card>
    <Card title="First 100 doctors" aside={<Badge>Projection</Badge>}><Table caption="First 100 doctors" head={['Weeks', 'Doctors', 'How']} rows={[['1 to 2', '10', '2 clinics, set up by hand. Their next 20 requests are free.'], ['3 to 6', '30', 'Referrals. One free month for each side.'], ['7 to 12', '60', 'Three billing companies.']]} /><p className="mt-3"><b>Stop rule:</b> stop a channel if it costs more than $300 per active doctor.</p></Card>
  </Page>
}

const YEARS: [number, string, string, string, string, number][] = [[1, '120', '$0.22M', '0', '$0.22M', 0.22], [2, '1,500', '$2.70M', '0.4M: $0.20M', '$2.90M', 2.9], [3, '8,000', '$14.40M', '2.4M: $1.20M', '$15.60M', 15.6], [4, '24,000', '$43.20M', '9M: $4.50M', '$47.70M', 47.7], [5, '50,000', '$90.00M', '20M: $10.00M', '$100.00M', 100]]
const Revenue = () => <svg viewBox="0 0 420 190" className="w-full max-w-xl" role="img" aria-label="Projection: revenue from $0.22M in year 1 to $100M in year 5; slower case $50M in year 5">{YEARS.map(([y, , , , label, v], i) => { const h = Math.max(2, v * 1.3), x = 20 + i * 80; return <g key={y}><rect x={x} y={160 - h} width="30" height={h} rx="3" fill="#0F4C5C" /><rect x={x + 33} y={160 - h / 2} width="18" height={h / 2} rx="3" fill="#7FA3AC" /><text x={x + 25} y={154 - h} textAnchor="middle" fontSize="12" fontWeight="700" fill="#13262B">{label}</text><text x={x + 25} y="178" textAnchor="middle" fontSize="12" fill="#475C63">Year {y}</text></g> })}<path d="M12 160H412" stroke="#475C63" /></svg>
interface Slide { title: string; body: ReactNode; notes: string; projection?: boolean }
function Deck({ title, slides }: { title: string; slides: Slide[] }) {
  const [i, setI] = useState(0), go = (n: number) => setI((x) => Math.max(0, Math.min(slides.length - 1, x + n)))
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input,select,textarea,dialog')) return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) })
  const s = slides[i]
  return <Page title={title} lead="Use the left and right arrow keys, or the buttons." actions={<><button className="btn" disabled={i === 0} onClick={() => go(-1)}><ChevronLeft size={18} aria-hidden />Back</button><button className="btn btn-main" disabled={i === slides.length - 1} onClick={() => go(1)}>Next<ChevronRight size={18} aria-hidden /></button></>}>
    <section aria-live="polite" className="card flex min-h-[24rem] flex-col justify-center border-t-8 !border-t-deep sm:!p-10"><div className="mb-3 flex items-center justify-between gap-2 text-mute"><span>{i + 1} of {slides.length}</span>{s.projection && <Badge>Projection</Badge>}</div><h2 className="!text-[clamp(1.5rem,1.1rem+2vw,2.5rem)]">{s.title}</h2><div className="mt-5 grid gap-3 text-lg">{s.body}</div></section>
    <Card title="Speaker notes"><p>{s.notes}</p></Card>
    <nav aria-label="Slides" className="flex flex-wrap gap-2">{slides.map((x, n) => <button key={n} className={`btn ${n === i ? 'btn-main' : ''}`} aria-current={n === i || undefined} aria-label={`Slide ${n + 1}: ${x.title}`} onClick={() => setI(n)}>{n + 1}</button>)}</nav></Page>
}
const L = ({ items }: { items: string[] }) => <ul className="ml-5 list-disc">{items.map((x) => <li key={x}>{x}</li>)}</ul>
export const Presentation = () => <Deck title="Presentation" slides={[
  { title: 'Send it once. Send it right.', body: <p>FirstPass is a prior authorization copilot for small clinics. Every rule shown. Every fact cited. A person signs.</p>, notes: 'Start with Rosa, a fictional coordinator for a 6-doctor bone and joint clinic in Queens. She lives between the chart, the plan website and the phone.' },
  { title: '78 hours a week, for six doctors', body: <L items={['40 requests per doctor a week, 13 hours of doctor and staff time (AMA survey, 2025)', '19.5 minutes per request', '4.1 million Medicare Advantage denials in 2024; 11.5% appealed, 80.7% of those won (KFF)']} />, notes: 'The gap between denials that are appealed and appeals that win suggests many denials could have been avoided or corrected.' },
  { title: 'Requests fail for four plain reasons', body: <L items={['The fact is in the chart but not in the request', 'Coverage changed and nobody checked', 'Staff cannot see which rule and deadline apply', 'An appeal starts from a blank page']} />, notes: 'Each FirstPass step answers one of these causes.' },
  { title: 'Check, match, fix, sign, track', body: <p>Coverage check, need check, chart reading, criteria, denial risk, gaps, doctor’s signature, deadline clock, escalation, appeal.</p>, notes: 'Show PA-102. Therapy is 10 days short. FirstPass locks Send and drafts one question for the doctor.' },
  { title: 'AI reads. Plain code decides. People approve.', body: <L items={['A trained model labels each chart sentence', '“Denies” and “rule out” never count as a warning sign', 'Dates, deadlines and rule checks are exact code', 'A doctor signs before anything is sent']} />, notes: 'Show PA-103. Saddle numbness is read as Absent. Then PA-106, where an instruction hidden in the chart is ignored.' },
  { title: 'A late answer gets a rule, not a shrug', body: <p>PA-108 is one day overdue. The message to the plan cites R-MCD and holds only what the plan needs. It stays “Not sent” until a person approves.</p>, notes: 'Show Escalations, then Appeals with PA-104: 98 days of therapy beside the denial reason.' },
  { title: 'You can check every claim', body: <L items={['Ten features, each with steps and a tested status', 'A hash-chained log that shows tampering', 'Forty unseen sentences and ten attacks, run on every version']} />, notes: 'Open Features and Audit. Say plainly that the data is synthetic and the plan connection is simulated.' },
  { title: 'Next: an 8-week pilot in Queens', body: <L items={['3 clinics, 15 doctors, lumbar and knee requests', 'Measure minutes per request, missed deadlines and denials', 'Patient pages in English, Spanish and Bangla']} />, notes: 'Ask for one clinic and one billing company to start.' },
]} />
export const Pitch = () => <Deck title="Pitch deck" slides={[
  { title: 'Small clinics lose 13 hours per doctor, every week', body: <p>Prior authorization takes 40 requests a week per doctor (AMA survey, 2025). A 6-doctor clinic spends 78 hours a week on it.</p>, notes: 'The user is the coordinator. The buyer is the clinic.' },
  { title: 'The answer is often already in the chart', body: <p>Medicare Advantage plans denied 4.1 million requests in 2024. Only 11.5% of denials were appealed, and 80.7% of those won (KFF).</p>, notes: 'We work on the request before it is sent, and on the appeal when it is denied.' },
  { title: 'FirstPass gets it right the first time', body: <p>It checks coverage, matches chart lines to plan rules, shows gaps and denial risk, writes a cited request, and tracks every deadline.</p>, notes: 'Live demo: PA-102, PA-101, PA-108. Under two minutes.' },
  { title: 'Why now', body: <L items={['Since 1 Jan 2026: 7-day decisions, 72 hours if urgent, and a specific reason', 'From 1 Jan 2027: electronic prior authorization interfaces (CMS-0057-F)']} />, notes: 'The rules apply to Medicare Advantage and Medicaid plans. Interfaces make structured packets useful.' },
  { title: 'Trust is the product', body: <L items={['No sentence without a chart line', 'No signature without a doctor', 'No rule without a source', 'Plans cannot buy influence over results']} />, notes: 'Show the guard blocking an unsupported sentence.' },
  { title: 'The clinic pays $150 per doctor a month', projection: true, body: <><p>Target: 46 hours a week saved for a 6-doctor clinic. At $28 an hour (assumption) that is $1,288 a week, against a price of about $208.</p><p>Later, chart and billing software partners pay $0.50 per structured packet. Patients never pay.</p></>, notes: 'Cost to serve per doctor a year (assumption): support $180, hosting and AI $120, onboarding $90, compliance and security $60. That is $450 on $1,800, so gross margin is 75%.' },
  { title: 'Five years to $100M', projection: true, body: <><Revenue /><p className="text-sm">Dark bars: plan. Light bars: slower case with half the doctors and packets, $50M in year 5.</p><Table caption="Projection: five-year plan" head={['Year', 'Doctors', 'Subscriptions', 'Partner packets x $0.50', 'Revenue']} rows={YEARS.map((y) => y.slice(0, 5))} /></>, notes: 'What must be true: about 1 in 20 US doctors by year 5, sold mostly through billing companies and chart-system marketplaces. Clinic-by-clinic selling cannot reach it.' },
  { title: 'Start in Queens, then grow by rule pack', projection: true, body: <><L items={['Local: 3 clinics, 15 doctors, 8 weeks, lumbar and knee', 'National: rule packs for New York, Texas, California and Florida first, then imaging, heart and cancer']} /><Table caption="Projection: other countries" head={['Country', 'Connector', 'Language, currency', 'Data']} rows={[['Saudi Arabia', 'NPHIES', 'Arabic, English; SAR', 'In the Kingdom, under PDPL'], ['UAE', 'eClaimLink in Dubai', 'Arabic, English; AED', 'Health data kept in the UAE'], ['India', 'National Health Claims Exchange', 'Hindi, English; INR', 'DPDP Act, Indian region']]} /></>, notes: 'In a new country only the rule records, the language pack and the connector change.' },
  { title: 'What could go wrong, and our answer', body: <Table caption="Risks" head={['Risk', 'What we do']} rows={[['Chart systems and plans build their own', 'Work across all plans, and sell through their marketplaces'], ['Rules remove prior authorization', 'Keep eligibility, documentation and appeals useful on their own'], ['A privacy incident', 'Send the minimum, keep data in region, test access rules on every release'], ['Slow clinic sales', 'Sell through billing companies, and stop any channel above $300 per active doctor']]} />, notes: 'The slower case has half the doctors and packets and reaches $50M in year 5. It is a projection.' },
  { title: 'The ask', body: <L items={['One clinic to start the 8-week pilot', 'One billing company to test the channel', 'One clinical advisor to review the rule packs']} />, notes: 'We have no customers or results yet. The pilot is how we earn the numbers.' },
]} />

export function PromptPage() {
  const f = useFile<string>('prompt.txt', false)
  return <Page title="Prompt" lead="The prompt that built this site, word for word." actions={f.data ? <CopyButton text={f.data} label="Copy" /> : undefined}>{f.loading ? <Loading what="the prompt" /> : f.error ? <Failed what="the prompt" retry={f.retry} /> : <Card><pre className="font-sans">{f.data}</pre></Card>}</Page>
}
export function Docs() {
  return <Page title="Docs" lead="How to use FirstPass, check it and change it.">
    <Card title="For coordinators"><ol className="ml-5 grid list-decimal gap-2"><li>Open <b>New request</b> and check coverage. If it stops, fix that first.</li><li>Open the case and click <b>Read the chart</b>. Check each criterion against its line. Correct a wrong label with the menu under the line.</li><li>If something is missing, send the drafted question to the doctor.</li><li>The doctor signs. Then click <b>Send (simulated)</b>.</li><li>Watch the <b>Queue</b>. Escalate late answers. Review each denial within 2 working days.</li></ol><div className="mt-3 flex flex-wrap gap-2"><A to="/app" main>Open the queue</A><A to="/demo-user">Take the tour</A></div></Card>
    <Card title="Words we use"><Table caption="Words" head={['Word', 'Meaning']} rows={[['Met', 'A chart line proves the rule. The line number is shown.'], ['Not met', 'The chart has the fact, but the amount is too low. The missing amount is shown.'], ['Not found', 'The chart does not say. It is not a “no”.'], ['Needs review', 'The model is less sure than the limit, so a person must check.'], ['Absent, Possible, Past', 'The chart denies it, only suspects it, or places it in the past. None of these can meet a rule.'], ['Scenario', 'A proposed rule that a steward is trying out. It is not law.']]} /></Card>
    <Card title="For developers"><p>Everything runs in the browser. There is no server and no key.</p><pre tabIndex={0} aria-label="Commands" className="mt-2 rounded-lg bg-soft p-3 text-sm">{`npm ci            install
npm run dev       run locally
npm test          rules, dates, AI scores and attacks
npm run build     static site, one page per route
npm run smoke     browser test of the built site`}</pre><p className="mt-3">Rules live in <code>src/data/rules.ts</code> and policies in <code>src/data/plans.ts</code>. Add a record with a source link and dates; no screen needs to change. The production database design is <a href={import.meta.env.BASE_URL + 'data/schema.sql'}>schema.sql</a>.</p></Card>
    <Card title="Known limits"><L items={['Small synthetic training sets. The risk score is a demonstration.', 'Bone and joint cases only, plus one drug example.', 'Demo policies are not any plan’s real text.', 'Nothing is sent to a plan. Coverage replies are simulated.', 'Rule records were written from the cited sources for this demo. A compliance reviewer must confirm them before real use.']} /></Card></Page>
}
