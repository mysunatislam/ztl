// Browser test. `node scripts/smoke.mjs` tests ./dist; `node scripts/smoke.mjs <url>` tests the public site.
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import { chromium } from 'playwright-core'
import { ALL_ROUTES, ROUTES } from '../src/routes.ts'
import { saveResults, sourceHash } from './results.mjs'

const live = process.argv[2]
const base = '/' + fs.readFileSync('dist/index.html', 'utf8').match(/src="\/([^/]+)\/assets/)[1]
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.sql': 'text/plain' }
let origin, server
if (live) origin = live.replace(/\/$/, '')
else {
  // Behaves like GitHub Pages: folders serve index.html, anything unknown is a real 404.
  server = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname)
    if (!p.startsWith(base)) { r.writeHead(404); return r.end() }
    let f = path.join('dist', p.slice(base.length)); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html')
    const ok = fs.existsSync(f); r.writeHead(ok ? 200 : 404, { 'content-type': MIME[path.extname(ok ? f : '.html')] ?? 'application/octet-stream' }); r.end(fs.readFileSync(ok ? f : 'dist/404.html'))
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  origin = `http://127.0.0.1:${server.address().port}${base}`
}
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }))
const errors = [], overflow = [], axe = [], features = {}, bad = []
const axeSrc = fs.readFileSync('node_modules/axe-core/axe.min.js', 'utf8')
const context = async (width) => { const c = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, reducedMotion: 'reduce' }); c.setDefaultTimeout(8000); return c }
const newPage = async (c, tag) => { const p = await c.newPage(); p.on('console', (m) => { if (m.type() === 'error') errors.push(`${tag} ${p.url()}: ${m.text()}`) }); p.on('pageerror', (e) => errors.push(`${tag} ${p.url()}: ${e.message}`)); return p }
const url = (p) => origin + (p === '/' ? '/' : p + '/')
const has = async (p, ...texts) => { for (const t of texts) await p.getByText(t, { exact: false }).locator('visible=true').first().waitFor() }
const must = (v, why) => { if (!v) throw new Error(why) }
const btn = (p, name) => p.getByRole('button', { name, exact: true })

const F = {
  F1: async (p) => { await p.goto(url('/app/new')); await p.getByLabel('Order').selectOption('PA-107'); await btn(p, 'Check coverage').click(); await has(p, 'Not active: ended 31 Dec 2026', 'Stopped before reading the chart'); await p.getByLabel('Order').selectOption('PA-101'); await btn(p, 'Check coverage').click(); await has(p, 'Authorization needed: 5 criteria'); must(await p.locator('main').getByText('Active', { exact: true }).count(), 'Active') },
  F2: async (p) => { await p.goto(url('/app/cases/PA-101')); await btn(p, 'Read the chart').click(); await has(p, '5 of 5 met'); const c = p.getByRole('button', { name: /^Met C2/ }); must(/\[L3\].*Physical therapy.*confidence \d+%/s.test(await c.innerText()), 'line and confidence'); await c.click(); must(await p.locator('#line-3[data-hot=true]').count(), 'highlight') },
  F3: async (p) => { await p.goto(url('/app/cases/PA-102')); await btn(p, 'Read the chart').click(); await has(p, '4 of 5 met', 'Therapy: 32 days found, 42 needed, 10 short', 'Send locked', 'Question for the doctor (draft)'); must(await btn(p, 'Send (simulated)').isDisabled(), 'send locked') },
  F4: async (p) => { await p.goto(url('/app/cases/PA-103')); await btn(p, 'Read the chart').click(); await has(p, '0 warning signs'); must((await p.locator('#line-5 [data-polarity]').innerText()) === 'Absent', 'absent'); must(await btn(p, 'Mark urgent').isDisabled(), 'urgent locked'); await btn(p, 'Attest as doctor (demo)').click(); must(await btn(p, 'Mark urgent').isEnabled(), 'urgent opens after attestation') },
  F5: async (p) => { await p.goto(url('/app/cases/PA-102')); await btn(p, 'Check denial risk').click(); await has(p, 'High risk'); must((await p.locator('ol.list-decimal li').first().innerText()) === 'Therapy 10 days short', 'top reason'); await btn(p, 'What if this is fixed?').click(); await has(p, 'Low risk') },
  F6: async (p) => { await p.goto(url('/app/letters')); await p.locator('main').getByRole('combobox', { name: 'Case' }).selectOption('PA-101'); await btn(p, 'Create letter').click(); await has(p, '[L2]', '[L3]', '[L5]', '[L7]'); must(await btn(p, 'Approve letter').isEnabled(), 'approve open'); await btn(p, 'Add unsupported sentence').click(); await has(p, 'No source in chart'); must(await btn(p, 'Approve letter').isDisabled(), 'approve locks') },
  F7: async (p) => { await p.goto(url('/app/cases/PA-101')); await btn(p, 'Sign as doctor (demo)').click(); await btn(p, 'Send (simulated)').click(); await has(p, 'Sent (simulated)', 'Tue 12 Jan 2027', 'FHIR packet', '"use": "preauthorization"'); await p.goto(url('/audit')); await has(p, 'Sent PA-101 (simulated)') },
  F8: async (p) => { await p.goto(url('/app/escalations')); await btn(p, 'Open PA-108').click(); await btn(p, 'Escalate').click(); await has(p, '1 day overdue', 'Step 2 of 4', 'due Mon 4 Jan 2027 under R-MCD', 'Not sent'); await btn(p, 'Approve').click(); await has(p, 'Sent (simulated)') },
  F9: async (p) => { await p.goto(url('/app/appeals')); await btn(p, 'Open PA-104').click(); await btn(p, 'Build appeal').click(); await has(p, 'Appeal by Wed 10 Mar 2027', '98 days.', '[L4]', 'No record of 3 months of non-surgical care', 'Draft appeal') },
  F10: async (p) => { await p.goto(url('/admin/rules')); await has(p, 'Thu 7 Jan 16:30'); await btn(p, 'Approve 24-hour drug scenario').click(); await has(p, 'Tue 5 Jan 16:30', 'Scenario on'); must(/PA-105.*Tue 5 Jan 16:30\s*Scenario/s.test(await p.locator('main').innerText()), 'scenario mark'); await p.goto(url('/audit')); await has(p, 'Approved scenario R-DRUG-PROP') },
}
async function claims(width, shared) {
  const ids = Object.keys(F), key = shared ? 'any order, 390 px' : `${width} px`
  const one = async (id, c) => { const p = await newPage(c, id); try { await F[id](p); (features[id] ??= {})[key] = true } catch (e) { (features[id] ??= {})[key] = false; bad.push(`${id} ${key}: ${e.message.split('\n')[0]}`) } await p.close() }
  // The shared run does every claim in one browser profile, last to first, to prove they work in any order.
  if (shared) { const c = await context(width); for (const id of [...ids].reverse()) await one(id, c); await c.close() }
  else for (let i = 0; i < ids.length; i += 5) await Promise.all(ids.slice(i, i + 5).map(async (id) => { const c = await context(width); await one(id, c); await c.close() }))
}
let total = 0, okRoutes = 0
async function routes(width) {
  const c = await context(width), list = [...ALL_ROUTES], main = new Set(ROUTES.map((r) => r.path).concat('/app/cases/PA-102', '/app/cases/PA-113'))
  await Promise.all(Array.from({ length: 5 }, async () => {
    const p = await newPage(c, 'route')
    for (let r; (r = list.shift());) {
      total++
      try {
        const res = await p.goto(url(r.path)); await p.locator('main h1').waitFor()
        must(!(await p.getByRole('heading', { name: 'Page not found' }).count()), 'not found page')
        if (res.status() === 200) okRoutes++; else bad.push(`${r.path} answered ${res.status()}`)
        await p.waitForLoadState('networkidle')
        if (r.path === '/app/cases/PA-102') await btn(p, 'Check denial risk').click()
        if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) { overflow.push(`${r.path} at ${width}`) }
        if (main.has(r.path)) {
          await p.evaluate(axeSrc)
          const v = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then((x) => x.violations.map((y) => `${y.id}: ${y.nodes[0].html.slice(0, 160)} ${y.nodes[0].failureSummary.slice(0, 200)}`)))
          axe.push({ route: `${r.path} at ${width}`, violations: v.length }); v.forEach((x) => bad.push(`axe ${r.path} ${width}: ${x}`))
        }
      } catch (e) { bad.push(`${r.path} ${width}: ${e.message.split('\n')[0]}`) }
    }
  }))
  await c.close()
}
const t0 = Date.now()
await Promise.all(live ? [routes(390)] : [routes(390), routes(1280)])
await Promise.all(live ? [claims(390)] : [claims(390), claims(1280), claims(390, true)])
const run = { source: sourceHash(), ranAt: new Date().toISOString(), target: live ?? 'dist', browser: `Chrome ${browser.version()}`, routes: { total, ok: okRoutes }, consoleErrors: errors.length, axe, overflow, features: Object.fromEntries(Object.keys(F).map((k) => [k, features[k]])) }
await browser.close(); server?.close()
if (!live) saveResults({ smoke: run })
for (const [k, v] of Object.entries(run.features)) console.log(k.padEnd(4), Object.values(v).every(Boolean) ? 'PASS' : 'FAIL', JSON.stringify(v))
console.log(`routes ${okRoutes}/${total} | console errors ${errors.length} | sideways scroll ${overflow.length} | axe ${axe.reduce((a, b) => a + b.violations, 0)} on ${axe.length} | ${Math.round((Date.now() - t0) / 1000)} s`)
;[...new Set([...errors, ...overflow, ...bad])].slice(0, 40).forEach((x) => console.log(' -', x))
process.exit(errors.length || overflow.length || bad.length || okRoutes !== total ? 1 : 0)
