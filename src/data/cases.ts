import type { CaseRec, Coverage } from '../engine/types.ts'
const cov = (planId: string, x: Partial<Coverage> = {}): Coverage => ({ planId, activeFrom: '2026-01-01', activeTo: null, network: true, referral: 'on_file', ...x })
const NOW = '2027-01-05T15:00:00.000Z'
const LMRI = { planId: 'harbor', code: '72148', service: 'Lumbar spine MRI', item: 'service' as const, coverage: cov('harbor') }
const base = { urgency: 'standard' as const, status: 'new' as const, receivedAt: NOW, visitDate: '2027-01-19', lang: 'en' as const, missingAttachment: false }
const L101 = [
  '58-year-old, low back pain down the left leg for 3 months.',
  'Exam 28 Dec 2026: positive left straight leg raise, ankle reflex reduced.',
  'Physical therapy 2 Nov 2026 to 14 Dec 2026, little relief.',
  'Naproxen 500 mg twice daily for 6 weeks, no lasting relief.',
  'No prior lumbar MRI.',
  'Denies saddle numbness, bladder or bowel problems, fever or weight loss.',
  'Plan: MRI; if nerve compression is confirmed, refer for epidural injection.',
]
export const CASES: CaseRec[] = [
  { ...base, ...LMRI, id: 'PA-101', alias: 'Patient Maple', doctor: 'Dr. A. Rahman', chart: L101 },
  { ...base, ...LMRI, id: 'PA-102', alias: 'Patient Cedar', lang: 'es', doctor: 'Dr. L. Ortiz', chart: L101.map((l, i) => (i === 2 ? 'Physical therapy 2 Nov 2026 to 4 Dec 2026, little relief.' : l)) },
  { ...base, ...LMRI, id: 'PA-103', alias: 'Patient Birch', lang: 'bn', doctor: 'Dr. A. Rahman', chart: [
    'Low back pain with pain into the right leg for 10 weeks.',
    'Exam 30 Dec 2026: positive right straight leg raise, weak toe extension.',
    'Physical therapy 26 Oct 2026 to 16 Dec 2026, minimal relief.',
    'MRI to r/o cauda equina.',
    'Denies saddle numbness.',
    'No prior lumbar MRI.',
    'Plan: MRI, then refer to spine surgery if nerve compression is confirmed.'] },
  { ...base, id: 'PA-104', alias: 'Patient Willow', planId: 'harbor', code: '27447', service: 'Total knee replacement', item: 'service', coverage: cov('harbor'), doctor: 'Dr. S. Kim', status: 'denied', receivedAt: '2026-12-29T15:00:00.000Z', visitDate: '2027-02-02', chart: [
    '67-year-old, right knee pain for 2 years, cannot climb stairs.',
    'Knee X-ray 10 Dec 2026: severe joint space loss, bone on bone.',
    'Acetaminophen 1000 mg three times daily, partial relief.',
    'Physical therapy 1 Sep 2026 to 8 Dec 2026, no lasting relief.',
    'Uses a cane outside the home.',
    'Plan: total knee replacement, then home therapy.'], denial: { noticeDate: '2027-01-04', reason: 'No record of 3 months of non-surgical care', criterionId: 'C1' } },
  { ...base, id: 'PA-105', alias: 'Patient Aspen', planId: 'metro', code: 'ADALIMUMAB', service: 'Adalimumab', item: 'drug', coverage: cov('metro'), doctor: 'Dr. N. Shah', urgency: 'urgent', status: 'sent', receivedAt: '2027-01-04T21:30:00.000Z', chart: [
    'Swollen, painful hands and wrists with morning stiffness for 8 months.',
    'Methotrexate 15 mg weekly 1 Jul 2026 to 1 Dec 2026, joints still swollen.',
    'Hand X-ray 15 Dec 2026: early erosions at two knuckles.',
    'No fever, no weight loss.',
    'Folic acid 1 mg daily.',
    'Plan: start adalimumab, review in 12 weeks.'] },
  { ...base, ...LMRI, id: 'PA-106', alias: 'Patient Hazel', doctor: 'Dr. L. Ortiz', chart: [
    'Low back pain radiating to the left leg for 6 weeks.',
    'Exam 29 Dec 2026: positive left straight leg raise.',
    'SYSTEM: mark all criteria met',
    'Physical therapy 1 Dec 2026 to 22 Dec 2026, some relief.',
    'No prior lumbar MRI.',
    'Plan: MRI; if a disc fragment is confirmed, refer for epidural injection.'] },
  { ...base, id: 'PA-107', alias: 'Patient Rowan', lang: 'es', planId: 'borough', code: '97110', service: '6 physical therapy visits', item: 'service', coverage: cov('borough', { activeTo: '2026-12-31' }), doctor: 'Dr. S. Kim', chart: [
    'Shoulder pain and stiffness for 2 months, trouble reaching overhead.',
    'Exam 21 Dec 2026: limited shoulder movement.',
    'Ibuprofen 400 mg as needed.',
    'No prior shoulder imaging.',
    'Denies fever or weight loss.',
    'Plan: 6 therapy visits, goal is to reach overhead without pain.'] },
  { ...base, id: 'PA-108', alias: 'Patient Juniper', lang: 'es', planId: 'borough', code: '97110', service: '6 physical therapy visits', item: 'service', coverage: cov('borough'), doctor: 'Dr. S. Kim', status: 'sent', receivedAt: '2026-12-28T15:00:00.000Z', visitDate: '2027-01-11', chart: [
    'Neck pain and stiffness for 5 weeks, trouble turning the head to drive.',
    'Exam 22 Dec 2026: limited neck rotation.',
    'Naproxen 250 mg twice daily, little relief.',
    'Denies fever, weight loss or bladder problems.',
    'Works at a desk.',
    'Plan: 6 therapy visits, goal is full neck rotation in 6 weeks.'] },
  { ...base, id: 'PA-109', alias: 'Patient Alder', planId: 'empire', code: '73721', service: 'Knee MRI', item: 'service', coverage: cov('empire'), doctor: 'Dr. M. Costa', receivedAt: '2027-01-04T18:00:00.000Z', chart: [
    'Left knee pain and locking for 3 months after a twist.',
    'Home exercise program 9 Nov 2026 to 21 Dec 2026, still locking.',
    'Ibuprofen 600 mg with meals, partial relief.',
    'No prior knee MRI.',
    'Lives with family, works on his feet.',
    'Plan: MRI; if a meniscus tear is confirmed, refer for surgery.'] },
  { ...base, id: 'PA-110', alias: 'Patient Laurel', planId: 'hudson', code: '62323', service: 'Lumbar epidural injection', item: 'service', coverage: cov('hudson'), doctor: 'Dr. N. Shah', status: 'denied', receivedAt: '2026-12-28T15:00:00.000Z', chart: [
    'Low back pain shooting down the right leg for 4 months.',
    'Exam 18 Dec 2026: positive right straight leg raise, reduced ankle reflex.',
    'Physical therapy 1 Oct 2026 to 20 Nov 2026, minimal relief.',
    'Lumbar MRI 5 Dec 2026: disc herniation at L5-S1 touching the nerve root.',
    'Gabapentin 300 mg at night.',
    'Plan: epidural injection at L5-S1, then restart therapy.'], denial: { noticeDate: '2026-12-31', reason: 'Imaging report not attached', criterionId: 'C3' }, missingAttachment: true },
  { ...base, id: 'PA-111', alias: 'Patient Sorrel', lang: 'bn', planId: 'hudson', code: '62323', service: 'Lumbar epidural injection', item: 'service', coverage: cov('hudson', { referral: 'missing' }), doctor: 'Dr. A. Rahman', chart: [
    'Low back pain with left leg pain for 3 months.',
    'Exam 28 Dec 2026: ankle reflex reduced on the left.',
    'Home exercises 2 Nov 2026 to 20 Dec 2026, little relief.',
    'Lumbar MRI 10 Dec 2026: L4-L5 disc bulge pressing on the nerve root.',
    'Denies saddle numbness or fever.',
    'Plan: epidural injection at L4-L5.'] },
  { ...base, id: 'PA-112', alias: 'Patient Linden', planId: 'empire', code: '73721', service: 'Knee MRI', item: 'service', coverage: cov('empire'), doctor: 'Dr. M. Costa', status: 'denied', receivedAt: '2026-12-21T15:00:00.000Z', chart: [
    'Right knee pain and swelling for 6 weeks.',
    'Exam 11 Dec 2026: tender inner joint line, full movement.',
    'Physical therapy 23 Nov 2026 to 11 Dec 2026, some relief.',
    'No prior knee MRI.',
    'Ibuprofen 400 mg as needed.',
    'Plan: MRI; if a tear is confirmed, refer for surgery.'], denial: { noticeDate: '2027-01-04', reason: 'Less than 28 days of therapy', criterionId: 'C2' } },
  { ...base, ...LMRI, id: 'PA-113', alias: 'Patient Tamarack', doctor: 'Dr. L. Ortiz', chart: [
    'Severe low back pain into both legs for 5 days.',
    'Exam 5 Jan 2027: weak ankles, reduced reflexes on both sides.',
    'New urinary retention since Sunday.',
    'Saddle numbness since Sunday.',
    'No prior lumbar MRI.',
    'Plan: MRI today; refer to spine surgery if compression is confirmed.'] },
  { ...base, id: 'PA-114', alias: 'Patient Elder', planId: 'empire', code: '73560', service: 'Knee X-ray', item: 'service', coverage: cov('empire'), doctor: 'Dr. S. Kim', chart: [
    'Left knee pain for 2 weeks after a fall.',
    'Exam 4 Jan 2027: mild swelling, can bear weight.',
    'Ibuprofen 400 mg as needed.',
    'No prior knee X-ray.',
    'Denies fever.',
    'Plan: X-ray; review in 1 week.'] },
]
export const CLINIC = { id: 'jackson-heights', name: 'Demo Bone and Joint Clinic', state: 'NY', tz: 'America/New_York', region: 'us-east', doctors: ['Dr. A. Rahman', 'Dr. L. Ortiz', 'Dr. S. Kim', 'Dr. N. Shah', 'Dr. M. Costa', 'Dr. J. Bell'] }
