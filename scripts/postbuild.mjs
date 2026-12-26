// One real page per route, so every address answers 200 on GitHub Pages.
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { ALL_ROUTES } from '../src/routes.ts'
const html = fs.readFileSync('dist/index.html', 'utf8')
const page = (t) => html.replace(/<title>.*<\/title>/, `<title>${t} | FirstPass</title>`)
for (const r of ALL_ROUTES) if (r.path !== '/') { const d = path.join('dist', r.path); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'index.html'), page(r.title)) }
fs.writeFileSync('dist/404.html', page('Page not found'))
fs.writeFileSync('dist/.nojekyll', '')
const commit = process.env.GITHUB_SHA ?? execSync('git rev-parse HEAD').toString().trim()
fs.writeFileSync('dist/version.json', JSON.stringify({ commit, builtAt: new Date().toISOString() }) + '\n')
console.log(`${ALL_ROUTES.length} routes, commit ${commit.slice(0, 7)}`)
