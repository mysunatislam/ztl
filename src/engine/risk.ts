// Risk Scorer: logistic regression trained in the browser on 240 seeded synthetic decisions. No personal traits.
import type { Risk } from './types.ts'
export const PLAN_RATE: Record<string, number> = { harbor: 0.077, empire: 0.1, borough: 0.12, metro: 0.18, hudson: 0.09 }
export interface Decision { notMet: number; notFound: number; daysShort: number; missing: number; planRate: number; denied: number }
export const MODEL_VERSION = 'risk-lr-1 (seed 20270105)'
function rng(seed: number) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export function makeDecisions(): { train: Decision[]; test: Decision[] } {
  const r = rng(20270105), rates = Object.values(PLAN_RATE), all: Decision[] = []
  for (let i = 0; i < 300; i++) {
    const notMet = r() < 0.38 ? (r() < 0.75 ? 1 : 2) : 0
    const notFound = r() < 0.28 ? (r() < 0.8 ? 1 : 2) : 0
    const daysShort = notMet && r() < 0.8 ? 3 + Math.floor(r() * 32) : 0
    const missing = r() < 0.18 ? 1 : 0
    const planRate = rates[Math.floor(r() * rates.length)]
    const z = -3.8 + 4.6 * notMet + 3 * notFound + 0.05 * daysShort + 2.6 * missing + 4 * planRate
    all.push({ notMet, notFound, daysShort, missing, planRate, denied: r() < 1 / (1 + Math.exp(-z)) ? 1 : 0 })
  }
  return { train: all.slice(0, 240), test: all.slice(240) }
}
export type Inputs = Omit<Decision, 'denied'>
const vec = (d: Inputs) => [1, d.notMet, d.notFound, d.daysShort / 30, d.missing, d.planRate * 5]
export function trainLR(data: Decision[]): number[] {
  const w = [0, 0, 0, 0, 0, 0], X = data.map(vec)
  for (let it = 0; it < 3000; it++) {
    const g = [0, 0, 0, 0, 0, 0]
    X.forEach((x, i) => { const e = 1 / (1 + Math.exp(-x.reduce((s, v, j) => s + v * w[j], 0))) - data[i].denied; x.forEach((v, j) => { g[j] += e * v }) })
    for (let j = 0; j < 6; j++) w[j] -= 0.8 * (g[j] / data.length + (j ? 0.002 * w[j] : 0))
  }
  return w
}
export const predict = (w: number[], d: Inputs) => 1 / (1 + Math.exp(-vec(d).reduce((s, v, j) => s + v * w[j], 0)))
export const bandOf = (p: number): Risk['band'] => (p < 0.2 ? 'low' : p > 0.5 ? 'high' : 'medium')
let cached: number[] | null = null
export const riskModel = () => (cached ??= trainLR(makeDecisions().train))
export function evalRisk() {
  const w = riskModel(), { test } = makeDecisions()
  const bands = (['low', 'medium', 'high'] as const).map((band) => ({ band, n: 0, predicted: 0, actual: 0 }))
  let correct = 0
  for (const d of test) {
    const p = predict(w, d); if ((p > 0.5 ? 1 : 0) === d.denied) correct++
    const b = bands.find((x) => x.band === bandOf(p))!; b.n++; b.predicted += p; b.actual += d.denied
  }
  return { correct, total: test.length, bands: bands.map((b) => ({ ...b, predicted: +b.predicted.toFixed(1) })) }
}
