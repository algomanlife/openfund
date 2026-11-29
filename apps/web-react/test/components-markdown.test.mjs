/* Behavior of the developer-docs Markdown renderer: what a reader sees, and
 * that nothing from the source can become markup, a script or an unsafe link. */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { load, render, h, cleanup, settle } from './support/dom.mjs'

const { default: Markdown } = await load('../src/features/developers/Markdown.tsx')
const md = source => render(h(Markdown, { source, copyLabel: 'Copy', copiedLabel: 'Copied' }))
afterEach(cleanup)

test('headings, paragraphs, lists, inline code and bold render as their elements', async () => {
  const view = await md('### Install\nRun **npm ci** in\nthe app.\n\n- one\n- two\n\n1. first\n2. second\n\nUse `npm run verify`.')
  assert.equal(view.getByRole('heading').textContent, 'Install')
  assert.equal(view.container.querySelector('p strong').textContent, 'npm ci')
  assert.equal(view.container.querySelector('p').textContent, 'Run npm ci in the app.', 'paragraph lines join with a space')
  const [bullets, steps] = view.getAllByRole('list')
  assert.equal(bullets.tagName, 'UL'); assert.deepEqual([...bullets.children].map(li => li.textContent), ['one', 'two'])
  assert.equal(steps.tagName, 'OL'); assert.deepEqual([...steps.children].map(li => li.textContent), ['first', 'second'])
  const code = view.container.querySelector('p code')
  assert.equal(code.textContent, 'npm run verify'); assert.equal(code.getAttribute('dir'), 'ltr', 'code stays left-to-right in Persian pages')
})

test('only https and site-relative links become links; external ones open safely', async () => {
  const view = await md('[docs](https://openfi.cloud/en/developers) [faq](/en/faq) [bad](javascript:alert(1)) [data](data:text/html,x) [rel](//evil.example)')
  const links = view.getAllByRole('link')
  assert.deepEqual(links.map(a => a.getAttribute('href')), ['https://openfi.cloud/en/developers', '/en/faq'])
  assert.equal(links[0].target, '_blank'); assert.equal(links[0].rel, 'noopener noreferrer')
  assert.equal(links[1].hasAttribute('target'), false, 'a site link stays in the tab')
  for (const label of ['bad', 'data', 'rel']) assert.ok(view.container.textContent.includes(label), `${label} stays as plain text`)
  assert.ok(!view.container.querySelector('[href^="javascript"], [href^="data"], [href^="//"]'), 'no unsafe href')
})

test('HTML in the source is shown as text, never injected', async () => {
  const view = await md('<img src=x onerror=alert(1)> <script>alert(1)</script>\n\n```\n<b>not bold</b>\n```')
  assert.ok(!view.container.querySelector('img, script, b'), 'no injected element')
  assert.match(view.container.textContent, /<img src=x onerror=alert\(1\)>/)
  assert.equal(view.container.querySelector('pre code').textContent, '<b>not bold</b>')
})

test('a fenced code block has a copy button that copies the code and announces it', async () => {
  const view = await md('```bash\nnpm run generate\nnpm run verify\n```')
  const button = view.getByRole('button', 'Copy')
  await view.click(button)
  await settle()
  assert.equal(navigator.clipboard.text, 'npm run generate\nnpm run verify')
  assert.equal(view.getByRole('button', /^Copied/).querySelector('[aria-live="polite"]').textContent, 'Copied')
})

test('a copy that the browser refuses leaves the label unchanged', async () => {
  const original = navigator.clipboard.writeText
  navigator.clipboard.writeText = async () => { throw Error('denied') }
  try {
    const view = await md('```\nx\n```')
    await view.click(view.getByRole('button', 'Copy'))
    await settle()
    assert.ok(view.getByRole('button', 'Copy'))
  } finally { navigator.clipboard.writeText = original }
})
