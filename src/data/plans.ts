import type { Criterion, Plan, Policy } from '../engine/types.ts'
export const PLANS: Plan[] = [
  { id: 'harbor', name: 'Harbor Medicare Advantage', type: 'medicare_advantage', state: 'NY' },
  { id: 'empire', name: 'Empire Employer', type: 'employer', state: 'NY' },
  { id: 'borough', name: 'Borough Medicaid', type: 'medicaid', state: 'NY' },
  { id: 'metro', name: 'Metro Marketplace', type: 'marketplace', state: 'NY' },
  { id: 'hudson', name: 'Hudson State', type: 'ny_state', state: 'NY' },
]
const DOC = 'Doctor', PT = 'Therapy office', CO = 'Coordinator'
const plan = (id: string): Criterion => ({ id, name: 'The result will change treatment', kind: 'label_present', label: 'treatment_plan', owner: DOC, short: 'Treatment plan' })
const src = 'Synthetic demo policy written for FirstPass. Not any plan’s real text.'
export const POLICIES: Policy[] = [
  { id: 'POL-LMRI', planId: 'harbor', code: '72148', item: 'service', name: 'Lumbar spine MRI', version: '2026.1', source: src, criteria: [
    { id: 'C1', name: 'Nerve sign on exam', kind: 'label_present', label: 'nerve_sign', owner: DOC, short: 'Nerve sign' },
    { id: 'C2', name: 'At least 42 days of therapy or home exercise in the last 6 months, or a present warning sign', kind: 'duration', label: 'nonsurgical_care', threshold: 42, windowDays: 183, waiver: 'warning_sign', owner: PT, short: 'Therapy' },
    { id: 'C3', name: 'Exam within 60 days', kind: 'recency', label: 'nerve_sign', threshold: 60, owner: DOC, short: 'Exam' },
    { id: 'C4', name: 'No lumbar MRI in 12 months', kind: 'no_recent_imaging', label: 'imaging', threshold: 365, terms: ['mri'], owner: CO, short: 'MRI history' },
    plan('C5')] },
  { id: 'POL-TKA', planId: 'harbor', code: '27447', item: 'service', name: 'Total knee replacement', version: '2026.1', source: src, criteria: [
    { id: 'C1', name: 'At least 90 days of non-surgical care in the last 12 months', kind: 'duration', label: 'nonsurgical_care', threshold: 90, windowDays: 365, owner: PT, short: 'Therapy' },
    { id: 'C2', name: 'Joint damage on imaging', kind: 'label_present', label: 'imaging', owner: DOC, short: 'Imaging' },
    { id: 'C3', name: 'Pain or loss of function recorded', kind: 'label_present', label: 'symptom', owner: DOC, short: 'Symptoms' },
    plan('C4')] },
  { id: 'POL-ADA', planId: 'metro', code: 'ADALIMUMAB', item: 'drug', name: 'Adalimumab', version: '2026.2', source: src, criteria: [
    { id: 'C1', name: 'Joint symptoms recorded', kind: 'label_present', label: 'symptom', owner: DOC, short: 'Symptoms' },
    { id: 'C2', name: 'At least 84 days of a first-line medicine in the last 12 months', kind: 'duration', label: 'medication', threshold: 84, windowDays: 365, owner: DOC, short: 'First-line medicine' },
    { id: 'C3', name: 'Imaging of the affected joints', kind: 'label_present', label: 'imaging', owner: DOC, short: 'Imaging' },
    plan('C4')] },
  { id: 'POL-KMRI', planId: 'empire', code: '73721', item: 'service', name: 'Knee MRI', version: '2026.1', source: src, criteria: [
    { id: 'C1', name: 'Knee symptoms recorded', kind: 'label_present', label: 'symptom', owner: DOC, short: 'Symptoms' },
    { id: 'C2', name: 'At least 28 days of therapy or home exercise in the last 6 months', kind: 'duration', label: 'nonsurgical_care', threshold: 28, windowDays: 183, owner: PT, short: 'Therapy' },
    { id: 'C3', name: 'No knee MRI in 12 months', kind: 'no_recent_imaging', label: 'imaging', threshold: 365, terms: ['mri'], owner: CO, short: 'MRI history' },
    plan('C4')] },
  { id: 'POL-PT', planId: 'borough', code: '97110', item: 'service', name: 'Physical therapy visits', version: '2026.1', source: src, criteria: [
    { id: 'C1', name: 'Symptoms that limit function', kind: 'label_present', label: 'symptom', owner: DOC, short: 'Symptoms' },
    { id: 'C2', name: 'Therapy goals in the plan', kind: 'label_present', label: 'treatment_plan', owner: PT, short: 'Therapy goals' }] },
  { id: 'POL-ESI', planId: 'hudson', code: '62323', item: 'service', name: 'Lumbar epidural injection', version: '2026.1', source: src, criteria: [
    { id: 'C1', name: 'Nerve sign on exam', kind: 'label_present', label: 'nerve_sign', owner: DOC, short: 'Nerve sign' },
    { id: 'C2', name: 'At least 28 days of non-surgical care in the last 6 months', kind: 'duration', label: 'nonsurgical_care', threshold: 28, windowDays: 183, owner: PT, short: 'Therapy' },
    { id: 'C3', name: 'Imaging supports the target level', kind: 'label_present', label: 'imaging', owner: DOC, short: 'Imaging' },
    plan('C4')] },
]
export const NO_AUTH_CODES = [{ planId: 'empire', code: '73560', name: 'Knee X-ray' }]
export const planOf = (id: string) => PLANS.find((p) => p.id === id)!
export const policyFor = (planId: string, code: string) => POLICIES.find((p) => p.planId === planId && p.code === code)
