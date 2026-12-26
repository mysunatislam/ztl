import type { Label } from './types.ts'
import { TESTSET } from '../data/testset.ts'
import { readLine, trainNB } from './reader.ts'
export interface ReaderScore { correct: number; total: number; polarityCorrect: number; falseWarnings: number; missedWarnings: number; styles: { style: string; correct: number; total: number }[]; misses: { text: string; expected: Label; got: Label }[] }
export function evalReader(training: { text: string; label: Label }[]): ReaderScore {
  const m = trainNB(training), s: ReaderScore = { correct: 0, total: TESTSET.length, polarityCorrect: 0, falseWarnings: 0, missedWarnings: 0, misses: [], styles: ['full', 'shorthand', 'dictated'].map((style) => ({ style, correct: 0, total: 0 })) }
  for (const t of TESTSET) {
    const r = readLine(m, t.text, 1), st = s.styles.find((x) => x.style === t.style)!
    st.total++
    if (r.label === t.label) { s.correct++; st.correct++ } else s.misses.push({ text: t.text, expected: t.label, got: r.label })
    if (r.polarity === t.polarity) s.polarityCorrect++
    const raised = r.label === 'warning_sign' && r.polarity === 'present', real = t.label === 'warning_sign' && t.polarity === 'present'
    if (raised && !real) s.falseWarnings++
    if (real && !raised) s.missedWarnings++
  }
  return s
}
