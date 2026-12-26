import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BellRing, Bot, ClipboardList, Clock, FilePlus2, FileText, Gavel, LayoutGrid, ListChecks, Mail, Menu, RotateCcw, ScrollText, Settings, ShieldCheck, UserRound, X } from 'lucide-react'
import { ALL_ROUTES, ROUTES } from './routes.ts'
import { LANGS, tr, UI } from './i18n.ts'
import { resetDemo, set, useStore, type Lang } from './store.ts'
import { ROLE_NAMES } from './engine/access.ts'
import type { Role } from './engine/types.ts'

type NavItem = [string, keyof typeof UI, typeof Clock]
const SIDE: NavItem[] = [['/app', 'queue', ClipboardList], ['/app/new', 'new', FilePlus2], ['/app/letters', 'letters', FileText], ['/app/clock', 'clock', Clock], ['/app/escalations', 'escalate', BellRing], ['/app/messages', 'messages', Mail], ['/app/appeals', 'appeals', Gavel], ['/app/settings', 'settings', Settings], ['/patient', 'patient', UserRound], ['/admin', 'admin', ShieldCheck], ['/features', 'features', ListChecks], ['/audit', 'audit', ScrollText]]
const BOTTOM: NavItem[] = [SIDE[0], SIDE[1], SIDE[4], SIDE[6]]
const TOURS = {
  user: [['/app/new', 'Choose PA-107 and click “Check coverage”. Then do the same for PA-101.'], ['/app/cases/PA-102', 'Click “Read the chart”. See that therapy is 10 days short and Send is locked.'], ['/app/cases/PA-102', 'Click “Check denial risk”, then “What if this is fixed?”.'], ['/app/cases/PA-101', 'Click “Sign as doctor (demo)”, then “Send (simulated)”.'], ['/app/escalations', 'Open PA-108 and click “Escalate”.']],
  admin: [['/admin/rules', 'Click “Approve 24-hour drug scenario” and watch PA-105 move.'], ['/audit', 'Find your approval in the log, then click “Verify chain”.'], ['/admin/ai', 'Choose “AI off”. Every screen still works by hand.']],
} as const
const HOME: Record<Role, string> = { coordinator: '/app', doctor: '/app', patient: '/patient', steward: '/admin', admin: '/admin/users' }

function TourBar() {
  const { tour } = useStore(), go = useNavigate(), at = useLocation().pathname.replace(/\/$/, '')
  if (!tour) return null
  const steps = TOURS[tour.kind], [path, text] = steps[tour.step], last = tour.step === steps.length - 1
  return <div className="border-b border-line bg-warnbg text-warn"><div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-2 sm:px-6">
    <p className="min-w-0 flex-1 basis-60"><b>Tour, step {tour.step + 1} of {steps.length}.</b> {text}</p>
    {at !== path && <button className="btn" onClick={() => go(path)}>Go to this step</button>}
    <button className="btn btn-main" onClick={() => { if (last) { set({ tour: null }); go('/features') } else { set({ tour: { ...tour, step: tour.step + 1 } }); go(steps[tour.step + 1][0]) } }}>{last ? 'Finish' : 'Next'}</button>
    <button className="btn" onClick={() => set({ tour: null })}>End tour</button></div></div>
}
export default function Layout() {
  const s = useStore(), loc = useLocation(), go = useNavigate(), dlg = useRef<HTMLDialogElement>(null), [top, setTop] = useState(false)
  const path = loc.pathname.replace(/\/$/, '') || '/'
  useEffect(() => {
    dlg.current?.close(); window.scrollTo(0, 0)
    document.title = `${ALL_ROUTES.find((r) => r.path === path)?.title ?? 'Page not found'} | FirstPass`
    // Opening a staff page takes a role that can use it, and says so.
    if (path.startsWith('/app') && !['coordinator', 'doctor'].includes(s.role)) set({ role: 'coordinator', notice: 'You are now viewing as Rosa, the coordinator.' })
    if (path.startsWith('/admin') && !['steward', 'admin'].includes(s.role)) set({ role: 'steward', notice: 'You are now viewing as the Rules Steward.' })
  // eslint-disable-next-line
  }, [path])
  useEffect(() => { document.documentElement.lang = s.lang }, [s.lang])
  useEffect(() => { const f = () => setTop(window.scrollY > 4); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f) }, [])
  const link = ({ isActive }: { isActive: boolean }) => `flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 font-medium ${isActive ? 'bg-white text-deep' : 'text-white hover:bg-deeper'}`
  return <div className="flex min-h-dvh flex-col">
    <a href="#main" className="btn sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50">Skip to content</a>
    <header className={`sticky top-0 z-30 border-b border-line bg-white ${top ? 'shadow-sm' : ''}`}>
      <div className="flex items-center gap-2 px-3 py-2 sm:px-6">
        <Link to="/" className="mr-auto flex min-h-11 items-center gap-2 text-lg font-bold text-deep"><img src={import.meta.env.BASE_URL + 'favicon.svg'} alt="" width="30" height="30" /><span className="max-sm:sr-only">FirstPass</span></Link>
        <label className="min-w-0"><span className="sr-only">{tr('role', s.lang)}</span><select className="field max-sm:w-28" value={s.role} onChange={(e) => { const role = e.target.value as Role; set({ role }); go(HOME[role]) }}>{(Object.keys(ROLE_NAMES) as Role[]).map((r) => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}</select></label>
        <label><span className="sr-only">{tr('language', s.lang)}</span><select className="field max-sm:w-24" value={s.lang} onChange={(e) => set({ lang: e.target.value as Lang })}>{(Object.keys(LANGS) as Lang[]).map((l) => <option key={l} value={l} lang={l}>{LANGS[l]}</option>)}</select></label>
        <button className="btn max-sm:px-2" onClick={() => { resetDemo() }}><RotateCcw size={18} aria-hidden /><span className="max-sm:sr-only">{tr('reset', s.lang)}</span></button>
      </div>
      <TourBar />
      <div role="status" aria-live="polite">{s.notice && <div className="flex items-center gap-3 bg-deep px-4 py-1 text-white sm:px-6"><p className="min-w-0 flex-1">{s.notice}</p><button className="flex min-h-11 min-w-11 items-center justify-center" aria-label="Dismiss message" onClick={() => set({ notice: '' })}><X size={20} aria-hidden /></button></div>}</div>
    </header>
    <div className="flex flex-1">
      <nav aria-label="Main" className="hidden w-60 shrink-0 bg-deep lg:block"><ul className="sticky top-20 grid gap-1 p-3">{SIDE.map(([to, k, I]) => <li key={to}><NavLink to={to} end={to === '/app' || to === '/admin'} className={link}><I size={18} aria-hidden />{tr(k, s.lang)}</NavLink></li>)}</ul></nav>
      <main id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none"><Outlet /></main>
    </div>
    <footer className="border-t border-line bg-white px-4 pb-28 pt-6 lg:pb-8 sm:px-6">
      <div className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-4">{(['Product', 'Proof', 'Business', 'Demo'] as const).map((g) => <div key={g}><h2 className="text-sm text-mute">{g}</h2><ul className="mt-1">{ROUTES.filter((r) => r.group === g).map((r) => <li key={r.path}><Link to={r.path} className="flex min-h-11 items-center">{r.title}</Link></li>)}</ul></div>)}</div>
      <div className="mx-auto mt-4 max-w-6xl"><details><summary className="min-h-11 py-2 font-semibold text-deep">All 14 case pages</summary><ul className="flex flex-wrap gap-2">{ALL_ROUTES.filter((r) => r.group === 'Cases').map((r) => <li key={r.path}><Link className="btn" to={r.path}>{r.title.slice(5)}</Link></li>)}</ul></details>
        <p className="mt-4 text-mute">{tr('notice', 'en')}{s.lang !== 'en' && <span lang={s.lang} className="block">{tr('notice', s.lang)}</span>}</p></div>
    </footer>
    <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white lg:hidden"><ul className="grid grid-cols-5">{BOTTOM.map(([to, k, I]) => <li key={to}><NavLink to={to} end={to === '/app'} className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${isActive ? 'bg-tint text-deep' : 'text-mute'}`}><I size={20} aria-hidden />{tr(k, s.lang)}</NavLink></li>)}
      <li><button className="flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-xs font-semibold text-mute" onClick={() => dlg.current?.showModal()}><Menu size={20} aria-hidden />{tr('more', s.lang)}</button></li></ul></nav>
    <dialog ref={dlg} aria-label="All pages" className="m-auto max-h-[85dvh] w-[min(92vw,28rem)] rounded-xl p-4 backdrop:bg-black/50">
      <div className="flex items-center justify-between"><h2>All pages</h2><button className="btn" onClick={() => dlg.current?.close()}><X size={18} aria-hidden />Close</button></div>
      <ul className="mt-2 grid grid-cols-2 gap-x-3">{ROUTES.map((r) => <li key={r.path}><Link to={r.path} className="flex min-h-11 items-center gap-2 font-medium text-deep">{r.group === 'Product' ? <LayoutGrid size={16} aria-hidden /> : <Bot size={16} aria-hidden />}{r.title}</Link></li>)}</ul>
    </dialog>
  </div>
}
