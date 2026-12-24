import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { render, h, cleanup, click, act } from './support/dom.mjs'

test('large journal exports remain downloadable after refresh and restore in scoped batches', async t => {
  t.after(cleanup)
  const require = createRequire(import.meta.url)
  const rows = Array.from({ length: 220 }, (_, id) => ({ id, body: 'a'.repeat(10000) }))
  const downloads = [], restored = []
  const mocks = {
    'react-router-dom': { useSearchParams: () => [new URLSearchParams('section=import')] },
    '../../session/useOpenfundSession': { useSession: () => ({ status: 'authenticated' }) },
    './TerminalContext': { useTerminal: () => ({
      context: { accountRef: 'sample' }, product: 'prop', t: (_, en) => en, message: () => '',
    }) },
    './Accounts': { AccountPicker: () => null },
    './model': {
      useResource: () => ({}),
      download: (name, text) => downloads.push({ name, text }),
      api: async (_, path, request) => {
        if (request) {
          const data = JSON.parse(request.body)
          restored.push(data)
          return { imported: data.entries.length, skipped: 0 }
        }
        const offset = Number(new URL(path, 'https://example.org').searchParams.get('offset'))
        return { entries: rows.slice(offset, offset + 100), total: rows.length }
      },
    },
  }
  const { outputFiles } = buildSync({
    entryPoints: [fileURLToPath(new URL('../src/features/terminal/Journal.tsx', import.meta.url))],
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic', packages: 'external',
    loader: { '.css': 'empty' },
    external: [...Object.keys(mocks), './TerminalShell', './GainsPortfolio', './Analytics', './JournalAnalytics', './Portfolio'],
  })
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', outputFiles[0].text)(
    name => mocks[name] ?? (name.startsWith('.') ? {} : require(name)), mod, mod.exports)
  const view = await render(h(mod.exports.default))
  await click(view.container.querySelector('.of-account-bar button:nth-of-type(2)'))
  const parts = view.container.querySelectorAll('[role=group] button')
  assert.equal(parts.length, 2)
  for (const button of parts) await click(button)
  assert.equal(downloads.length, 2)
  const input = view.container.querySelector('input[type=file]')
  for (const { text } of downloads) {
    Object.defineProperty(input, 'files', { configurable: true, value: [{ size: Buffer.byteLength(text), text: async () => text }] })
    await act(async () => input.dispatchEvent(new window.Event('change', { bubbles: true })))
  }
  assert.ok(restored.every(r => r.accountRef === 'sample' && r.entries.length <= 50))
  assert.deepEqual(restored.flatMap(r => r.entries.map(e => e.id)), rows.map(e => e.id))
})
