import type { AuditRow } from './types.ts'
import { sha256 } from './sha256.ts'
export const GENESIS = '0'.repeat(64)
const body = (r: Omit<AuditRow, 'hash'>) => JSON.stringify([r.seq, r.at, r.actor, r.action, r.before, r.after, r.prev_hash])
export function appendRow(log: AuditRow[], actor: string, action: string, before: string, after: string, at = new Date().toISOString()): AuditRow[] {
  const last = log.at(-1)
  const row = { seq: (last?.seq ?? 0) + 1, at, actor, action, before, after, prev_hash: last?.hash ?? GENESIS }
  return [...log, { ...row, hash: sha256(row.prev_hash + body(row)) }]
}
/** Returns the sequence number of the first bad row, or null when the chain is intact. */
export function verifyChain(log: AuditRow[]): number | null {
  let prev = GENESIS
  for (let i = 0; i < log.length; i++) {
    const { hash, ...r } = log[i]
    if (r.seq !== i + 1 || r.prev_hash !== prev || sha256(prev + body(r)) !== hash) return r.seq
    prev = hash
  }
  return null
}
