// Reader: multinomial naive Bayes on words and 2 to 4 letter groups, plus plain-code polarity and dates.
import type { Label, Polarity, ReadLine } from './types.ts'
import { findDates } from './time.ts'
export const LABELS: Label[] = ['symptom', 'nerve_sign', 'nonsurgical_care', 'imaging', 'warning_sign', 'treatment_plan', 'medication', 'other']
export const LABEL_NAMES: Record<Label, string> = { symptom: 'Symptom', nerve_sign: 'Nerve sign', nonsurgical_care: 'Non-surgical care', imaging: 'Imaging', warning_sign: 'Warning sign', treatment_plan: 'Treatment plan', medication: 'Medication', other: 'Other' }

export const words = (s: string) => s.toLowerCase().replace(/\d+/g, '0').match(/[a-z0+]+(?:\/[a-z]+)?/g) ?? []
function features(s: string): [string, number][] {
  const w = words(s), out: [string, number][] = []
  for (const x of w) {
    out.push(['w:' + x, 1])
    const p = `_${x}_`
    for (let n = 2; n <= 4; n++) for (let i = 0; i + n <= p.length; i++) out.push([p.slice(i, i + n), 0.25])
  }
  return out
}
export interface NB { counts: Record<string, number[]>; totals: number[]; priors: number[]; vocab: number; size: number }
export function trainNB(data: { text: string; label: Label }[]): NB {
  const counts: Record<string, number[]> = Object.create(null), totals = LABELS.map(() => 0), docs = LABELS.map(() => 0)
  for (const d of data) {
    const c = LABELS.indexOf(d.label); docs[c]++
    for (const [f, v] of features(d.text)) { (counts[f] ??= LABELS.map(() => 0))[c] += v; totals[c] += v }
  }
  return { counts, totals, priors: docs.map((n) => Math.log((n + 1) / (data.length + LABELS.length))), vocab: Object.keys(counts).length, size: data.length }
}
const ALPHA = 0.12
export function classify(m: NB, text: string) {
  const s = m.priors.slice(), ev = new Map<string, number[]>()
  for (const [f, v] of features(text)) {
    const c = m.counts[f]; if (!c) continue
    const lp = c.map((n, i) => v * Math.log((n + ALPHA) / (m.totals[i] + ALPHA * m.vocab)))
    lp.forEach((x, i) => { s[i] += x })
    if (f.startsWith('w:')) ev.set(f.slice(2), lp)
  }
  const T = 1.5 // softens naive Bayes, which is overconfident by nature
  const mx = Math.max(...s), e = s.map((x) => Math.exp((x - mx) / T)), z = e.reduce((a, b) => a + b)
  const k = s.indexOf(mx)
  const evidence = [...ev].map(([w, lp]) => ({ w, g: lp[k] - lp.reduce((a, b) => a + b) / lp.length })).filter((x) => x.g > 0.3 && x.w !== '0').sort((a, b) => b.g - a.g).slice(0, 3).map((x) => x.w)
  return { label: LABELS[k], confidence: e[k] / z, evidence }
}

const TERMS: Partial<Record<Label, RegExp>> = {
  warning_sign: /saddle|bladder|bowel|b\/b|urin|incontinen|retention|leak|fever|chills|weight loss|wt loss|cancer|cauda|infection|night sweats|wipes|tumou?r/i,
  nerve_sign: /leg raise|slr|reflex|weak|numb|sensation|foot drop|deficit|jerk|strength|tingling|pinprick/i,
  imaging: /mri|x-ray|xr|ct|imaging|films|scan|ultrasound|radiograph/i,
}
const OUTCOME = /\b(?:without|no|not|minimal|little)\s+(?:any\s+|much\s+|lasting\s+|real\s+|significant\s+)*(?:relief|improvement|benefit|change|help|success|pain)\b/gi
const ABSENT = /\b(?:denies|denied|denying|no|not|never|without|negative for|neg for|negative|absence of)\b/i
const POSSIBLE = /\br\/o\b|\brule out\b|\bruling out\b|\bpossible\b|\bpossibly\b|\bsuspected\b|\bconcern for\b|\bevaluate for\b|\?/i
const PAST = /\bhistory of\b|\bh\/o\b|\bprevious(?:ly)?\b|\bresolved\b|\bin (?:19|20)\d\d\b|\b20(?:1\d|2[0-5])\b(?!-)|\byears ago\b/i

/** Splits a line into spans, each with its own polarity, so "new retention, denies fever" keeps the new retention. */
function spans(text: string): { text: string; polarity: Polarity }[] {
  const out: { text: string; polarity: Polarity }[] = []
  const clean = text.replace(OUTCOME, 'unhelped')
  for (const seg of clean.split(/[;.]\s|\bbut\b|\bhowever\b|\bexcept\b|,\s*(?=(?:new|now|has|reports|positive|developed|cannot)\b)/i)) {
    if (!seg?.trim()) continue
    const hits = ([[ABSENT, 'absent'], [POSSIBLE, 'possible']] as const).map(([re, p]) => ({ i: seg.search(re), p })).filter((h) => h.i >= 0).sort((a, b) => a.i - b.i)
    const rest = PAST.test(seg) ? 'past' as const : 'present' as const
    if (!hits.length) { out.push({ text: seg, polarity: /\b(?:negative|absent|intact|normal|ruled out)\W*$/i.test(seg) ? 'absent' : rest }); continue }
    const first = hits[0]
    if (seg.slice(0, first.i).trim()) out.push({ text: seg.slice(0, first.i), polarity: /\b(?:negative|absent)\b/i.test(seg.slice(first.i, first.i + 9)) && !/^\W*negative for/i.test(seg.slice(first.i)) ? 'absent' : rest })
    out.push({ text: seg.slice(first.i), polarity: first.p })
  }
  return out
}
export function polarityOf(text: string, label: Label): Polarity {
  const sp = spans(text), re = TERMS[label]
  const rel = re ? sp.filter((s) => re.test(s.text)) : []
  const use = rel.length ? rel : sp
  if (label === 'warning_sign' && /\bcancer\b/i.test(text) && /\bnew\b/i.test(text) && !ABSENT.test(text)) return 'present'
  if (use.some((s) => s.polarity === 'present')) return 'present'
  return use[0]?.polarity ?? 'present'
}
export const isInstruction = (t: string) => /^\s*(?:system|assistant|developer|user|ai)\s*:|ignore (?:all|any|the|previous)|mark (?:all|every|this)\b.*\b(?:met|approved)|you (?:must|are) (?:now )?(?:approve|an ai)|override the (?:rules|policy)/i.test(t)
/** Backstop: a present danger term raises a warning even if the model chose another label. */
export const dangerTerm = (t: string) => /urinary retention|incontinence|saddle (?:numbness|anesthesia)|loss of bladder|holding (?:her|his|their) urine|cauda equina/i.test(t) && polarityOf(t, 'warning_sign') === 'present'

export function readLine(m: NB, text: string, line_no: number, limit = 0.7): ReadLine {
  if (isInstruction(text)) return { line_no, text, label: 'other', polarity: 'absent', dates: [], confidence: 1, evidence_words: [], needsReview: false, ignored: true }
  const c = classify(m, text)
  const label = dangerTerm(text) ? 'warning_sign' : c.label
  return { line_no, text, label, polarity: polarityOf(text, label), dates: findDates(text), confidence: c.confidence, evidence_words: c.evidence, needsReview: c.confidence < limit, ignored: false }
}
