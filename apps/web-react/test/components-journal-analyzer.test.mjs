import test from 'node:test'
import assert from 'node:assert/strict'
import { load, render, h, cleanup, type, click, act } from './support/dom.mjs'

const { default: Analyzer } = await load('../src/features/tools/JournalAnalyzer.tsx')

test('only the active CSV reader can replace the report or set an error', async t => {
  const readers = []
  const original = globalThis.FileReader
  globalThis.FileReader = class {
    readAsText() { readers.push(this) }
    abort() { this.aborted = true }
    finish(result) { this.result = result; this.onload() }
  }
  t.after(async () => { globalThis.FileReader = original; await cleanup() })
  await render(h(Analyzer, { locale: 'en' }))
  const input = document.querySelector('#journal-file')
  const paste = document.querySelector('#journal-paste')
  const choose = async name => act(async () => {
    Object.defineProperty(input, 'files', { configurable: true, value: [new File([], name)] })
    input.dispatchEvent(new window.Event('change', { bubbles: true }))
  })
  await choose('a.csv')
  await choose('b.csv')
  await act(async () => {
    readers[1].finish('pnl\n-100')
    readers[0].finish('pnl\n500')
  })
  assert.equal(paste.value, 'pnl\n-100')
  await type(document.querySelector('#journal-capital'), '۱۰۰۰۰')
  assert.match(document.body.textContent, /\(1%\)/)
  await choose('fail.csv')
  await act(async () => readers[2].onerror())
  assert.equal(paste.value, '')
  assert.ok(document.querySelector('[role=alert]'))
  await choose('clear.csv')
  assert.equal(document.querySelector('[role=alert]'), null)
  await click(document.querySelector('.tool-reset'))
  await act(async () => readers[3].finish('pnl\n3'))
  assert.equal(paste.value, '')
  await choose('paste.csv')
  await type(paste, 'pnl\n4')
  await act(async () => readers[4].onerror())
  assert.equal(paste.value, 'pnl\n4')
  assert.equal(document.querySelector('[role=alert]'), null)
  await choose('unmount.csv')
  await cleanup()
  assert.equal(readers[5].aborted, true)
})
