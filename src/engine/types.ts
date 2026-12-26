export type PlanType = 'medicare_advantage' | 'medicaid' | 'employer' | 'ny_state' | 'marketplace'
export type Urgency = 'standard' | 'urgent'
export type Role = 'coordinator' | 'doctor' | 'patient' | 'steward' | 'admin'
export type Label = 'symptom' | 'nerve_sign' | 'nonsurgical_care' | 'imaging' | 'warning_sign' | 'treatment_plan' | 'medication' | 'other'
export type Polarity = 'present' | 'absent' | 'possible' | 'past'
export type Result = 'met' | 'not_met' | 'not_found'
export type AiLevel = 'suggest' | 'auto' | 'off'
export type CaseStatus = 'new' | 'sent' | 'denied' | 'approved'

export interface Rule {
  key: string; id: string; title: string; planTypes: PlanType[] | 'any'; item: 'service' | 'drug' | 'any'
  urgency: Urgency | 'any'; kind: 'decision' | 'appeal' | 'eligibility' | 'reason' | 'governance'
  value: number | null; unit: 'calendar_days' | 'hours' | 'business_days' | null
  from: string; to: string | null; status: 'in_force' | 'proposed'; citation: string; url: string; text: string
}
export interface Plan { id: string; name: string; type: PlanType; state: string }
export type CriterionKind = 'label_present' | 'duration' | 'recency' | 'no_recent_imaging'
export interface Criterion {
  id: string; name: string; kind: CriterionKind; label: Label; threshold?: number; windowDays?: number
  terms?: string[]; waiver?: 'warning_sign'; owner: string; short: string
}
export interface Policy { id: string; planId: string; code: string; item: 'service' | 'drug'; name: string; version: string; source: string; criteria: Criterion[] }
export interface Coverage { planId: string; activeFrom: string; activeTo: string | null; network: boolean; referral: 'on_file' | 'missing' | 'not_required' }
export interface CaseRec {
  id: string; alias: string; lang: 'en' | 'es' | 'bn'; planId: string; code: string; service: string; item: 'service' | 'drug'
  urgency: Urgency; status: CaseStatus; receivedAt: string; visitDate: string; doctor: string; coverage: Coverage
  chart: string[]; missingAttachment: boolean
  denial?: { noticeDate: string; reason: string; criterionId: string }
}
export interface ReadLine {
  line_no: number; text: string; label: Label; polarity: Polarity; dates: string[]; confidence: number
  evidence_words: string[]; needsReview: boolean; ignored: boolean; byHand?: boolean
}
export interface Finding { criterion_id: string; name: string; result: Result; line_no: number | null; amount: number | null; needed: number | null; detail: string; also: number[]; confidence: number | null; needsReview: boolean }
export interface Gap { criterion_id: string; short: string; text: string; owner: string; question: string; daysShort: number }
export interface Risk { score: number; band: 'low' | 'medium' | 'high'; reasons: string[]; model_version: string }
export interface Sentence { text: string; line_no: number | null; clinical: boolean; caseId?: string; typed?: boolean }
export interface Violation { index: number; code: string; message: string }
export interface AgentStep { agent: string; input_id: string; output: unknown; confidence: number | null; rule_ids: string[]; ms: number; approved_by: string | null; status: 'ok' | 'retry' | 'needs_review' }
export interface AuditRow { seq: number; at: string; actor: string; action: string; before: string; after: string; prev_hash: string; hash: string }
