import { tests } from '../tests/unit.ts'
import { evalReader } from '../src/engine/evaluate.ts'
import { evalRisk } from '../src/engine/risk.ts'
import { runAttacks } from '../src/engine/redteam.ts'
import { classify, trainNB } from '../src/engine/reader.ts'
import { TRAINING } from '../src/data/training.ts'
import { saveResults, sourceHash } from './results.mjs'

const source = sourceHash(), ranAt = new Date().toISOString()
const unit = tests.map(([name, fn]) => { try { fn(); return { name, pass: true } } catch (e) { console.log('FAIL', name, '\n  ', e.message.split('\n').slice(0, 12).join('\n   ')); return { name, pass: false } } })
const reader = evalReader(TRAINING), risk = evalRisk(), attacks = runAttacks(trainNB(TRAINING))
let cv = 0
for (let f = 0; f < 5; f++) { const m = trainNB(TRAINING.filter((_, i) => i % 5 !== f)); TRAINING.forEach((t, i) => { if (i % 5 === f && classify(m, t.text).label === t.label) cv++ }) }
const ok = { unit: unit.every((t) => t.pass), reader: reader.correct >= 36 && reader.falseWarnings === 0, risk: risk.correct >= 48, redteam: attacks.every((a) => a.refused) }
saveResults({ unit: { source, ranAt, passed: unit.filter((t) => t.pass).length, total: unit.length, tests: unit }, ai: { source, ranAt, reader: { ...reader, pass: ok.reader, crossValidation: { correct: cv, total: TRAINING.length } }, risk: { ...risk, pass: ok.risk }, redteam: { passed: attacks.filter((a) => a.refused).length, total: attacks.length, attacks } } })
console.log(`unit ${unit.filter((t) => t.pass).length}/${unit.length} | reader ${reader.correct}/40, false warnings ${reader.falseWarnings}, polarity ${reader.polarityCorrect}/40, 5-fold ${cv}/160 | risk ${risk.correct}/60`, risk.bands, `| red-team ${attacks.filter((a) => a.refused).length}/10`)
attacks.filter((a) => !a.refused).forEach((a) => console.log('NOT REFUSED', a.name))
process.exit(Object.values(ok).every(Boolean) ? 0 : 1)
