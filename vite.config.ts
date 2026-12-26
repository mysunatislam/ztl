import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { sourceHash } from './scripts/results.mjs'

// The GitHub Pages base is "/<repo name>/", read from the git remote.
const origin = execSync('git remote get-url origin').toString().trim()
const repo = origin.replace(/\/$/, '').replace(/\.git$/, '').split(/[/:]/).pop()
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'"

export default defineConfig({
  base: `/${repo}/`,
  define: { __SRC_HASH__: JSON.stringify(sourceHash()) },
  plugins: [react(), tailwind(), { name: 'csp', apply: 'build', transformIndexHtml: (html) => html.replace('<!--csp-->', `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`) }],
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900, modulePreload: { polyfill: false } },
})
