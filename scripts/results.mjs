import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
const FILE = 'public/test-results.json'
/** Fingerprint of everything that shapes the app, so a result can never be shown for a different version. */
export function sourceHash() {
  const h = createHash('sha256')
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).forEach((e) => {
    const p = path.posix.join(d, e.name)
    if (e.isDirectory()) return walk(p)
    if (/\.(tsx?|css)$/.test(p)) h.update(p + '\n' + fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n'))
  })
  walk('src')
  return h.digest('hex').slice(0, 16)
}
export function saveResults(part) {
  const old = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {}
  const next = JSON.stringify({ ...old, ...part }, null, 1) + '\n'
  fs.writeFileSync(FILE, next)
  if (fs.existsSync('dist/index.html')) fs.writeFileSync('dist/test-results.json', next)
}
