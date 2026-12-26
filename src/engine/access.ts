import type { Role } from './types.ts'
export const ACTIONS = ['view_cases', 'read_chart', 'correct_label', 'create_letter', 'approve_message', 'send', 'sign', 'attest_urgent', 'add_addendum', 'escalate', 'build_appeal', 'view_own_status', 'approve_rule', 'view_audit', 'set_ai_level', 'manage_users'] as const
export type Action = (typeof ACTIONS)[number]
const MATRIX: Record<Role, readonly Action[]> = {
  coordinator: ['view_cases', 'read_chart', 'correct_label', 'create_letter', 'approve_message', 'send', 'escalate', 'build_appeal'],
  doctor: ['view_cases', 'read_chart', 'correct_label', 'create_letter', 'approve_message', 'send', 'sign', 'attest_urgent', 'add_addendum', 'escalate', 'build_appeal'],
  patient: ['view_own_status'],
  steward: ['approve_rule', 'view_audit', 'set_ai_level'],
  admin: ['view_audit', 'set_ai_level', 'manage_users'],
}
export const can = (role: Role, action: Action) => MATRIX[role].includes(action)
export const ROLE_NAMES: Record<Role, string> = { coordinator: 'Coordinator (Rosa)', doctor: 'Doctor (demo)', patient: 'Patient', steward: 'Rules Steward', admin: 'Admin' }

const PRIVATE: [string, RegExp][] = [
  ['social security number', /\b\d{3}[- ]\d{2}[- ]\d{4}\b|\b\d{9}\b/],
  ['email address', /[\w.+-]+@[\w-]+\.[\w.]+/],
  ['phone number', /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b|\b\d{10}\b/],
  ['record number', /\b(?:mrn|medical record|record (?:no|number|#))\W{0,4}\d{4,}/i],
]
/** Returns what looked private, or null. Pasted text is limited to 2,000 characters. */
export function privacyProblem(text: string): string | null {
  if (text.length > 2000) return 'Text is over 2,000 characters.'
  const hit = PRIVATE.find(([, re]) => re.test(text))
  return hit ? `Synthetic data only. This looks like a ${hit[0]}.` : null
}
