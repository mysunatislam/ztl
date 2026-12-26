// Small synchronous SHA-256, checked against Node's crypto in the tests.
const K: number[] = [], H0: number[] = []
for (let n = 2; K.length < 64; n++) {
  let prime = true
  for (let i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break }
  if (!prime) continue
  const f = (x: number) => ((x - Math.floor(x)) * 0x100000000) | 0
  if (H0.length < 8) H0.push(f(Math.sqrt(n)))
  K.push(f(Math.cbrt(n)))
}
const r = (x: number, n: number) => (x >>> n) | (x << (32 - n))
export function sha256(s: string): string {
  const b = new TextEncoder().encode(s), len = b.length
  const buf = new Uint8Array(((len + 8) >> 6 << 6) + 64)
  buf.set(b); buf[len] = 0x80
  const dv = new DataView(buf.buffer)
  dv.setUint32(buf.length - 8, Math.floor(len / 0x20000000)); dv.setUint32(buf.length - 4, len << 3)
  const h = H0.slice(), w = new Int32Array(64)
  for (let o = 0; o < buf.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getInt32(o + i * 4)
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], c = w[i - 2]
      w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(c, 17) ^ r(c, 19) ^ (c >>> 10))) | 0
    }
    let [a, b2, c, d, e, f, g, i2] = h
    for (let i = 0; i < 64; i++) {
      const t1 = (i2 + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b2) ^ (a & c) ^ (b2 & c))) | 0
      i2 = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b2; b2 = a; a = (t1 + t2) | 0
    }
    ;[a, b2, c, d, e, f, g, i2].forEach((v, i) => { h[i] = (h[i] + v) | 0 })
  }
  return h.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('')
}
