import { CASES } from './data/cases.ts'
export interface RouteInfo { path: string; title: string; group: 'Product' | 'Proof' | 'Business' | 'Demo' | 'Cases' }
export const ROUTES: RouteInfo[] = [
  { path: '/', title: 'Home', group: 'Demo' },
  { path: '/app', title: 'Work queue', group: 'Product' },
  { path: '/app/new', title: 'New request', group: 'Product' },
  { path: '/app/letters', title: 'Letters', group: 'Product' },
  { path: '/app/clock', title: 'Deadline clock', group: 'Product' },
  { path: '/app/escalations', title: 'Escalations', group: 'Product' },
  { path: '/app/messages', title: 'Messages', group: 'Product' },
  { path: '/app/appeals', title: 'Appeals', group: 'Product' },
  { path: '/app/settings', title: 'Settings and memory', group: 'Product' },
  { path: '/patient', title: 'Patient status', group: 'Product' },
  { path: '/admin', title: 'Admin', group: 'Product' },
  { path: '/admin/rules', title: 'Rules', group: 'Product' },
  { path: '/admin/ai', title: 'AI controls', group: 'Product' },
  { path: '/admin/users', title: 'Users and roles', group: 'Product' },
  { path: '/features', title: 'Features', group: 'Proof' },
  { path: '/audit', title: 'Audit and tests', group: 'Proof' },
  { path: '/security', title: 'Security', group: 'Proof' },
  { path: '/data', title: 'Data', group: 'Proof' },
  { path: '/architecture', title: 'Architecture', group: 'Proof' },
  { path: '/docs', title: 'Docs', group: 'Proof' },
  { path: '/prompt', title: 'Prompt', group: 'Proof' },
  { path: '/presentation', title: 'Presentation', group: 'Business' },
  { path: '/pitchdeck', title: 'Pitch deck', group: 'Business' },
  { path: '/launch', title: 'Launch plan', group: 'Business' },
  { path: '/demo-user', title: 'Demo as Rosa', group: 'Demo' },
  { path: '/demo-admin', title: 'Demo as Rules Steward', group: 'Demo' },
]
export const CASE_ROUTES: RouteInfo[] = CASES.map((c) => ({ path: `/app/cases/${c.id}`, title: `Case ${c.id}`, group: 'Cases' }))
export const ALL_ROUTES = [...ROUTES, ...CASE_ROUTES]
