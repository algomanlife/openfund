/* Dastkhat typography contract (static). The browser half that measures the
   rendered font, the font requests and the CSP lives in e2e/test-typography.mjs.
   No network, browser or database. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repo = path.resolve(web, '../..')
const read = rel => fs.readFileSync(path.join(repo, rel), 'utf8')
const FONT_DIR = 'apps/web-react/public/assets/fonts/dastkhat'
const source = JSON.parse(read(`${FONT_DIR}/SOURCE.json`))

/* Every stylesheet that sets a UI font family for an Openfund-owned surface.
   Directus Studio vendor code is deliberately absent. */
const OWNED_STYLES = [
  'apps/web-react/src/styles/design-system.css',
  'apps/web-react/public/legacy/style.css',
  'apps/web-react/public/legacy/terminal.css',
  'apps/web-react/src/features/terminal/terminal.css',
  'apps/web-react/src/features/terminal/workspace.css',
  'apps/web-react/src/features/purchase/purchase.css',
  'apps/web-react/src/features/information/information.css',
  'apps/web-react/src/features/ticker/ticker.css',
  'apps/web-react/src/pages/portfolio.css',
  'apps/web-react/src/session/session.css',
  'apps/backstage/operations/public/style.css',
  'apps/open-trade/src/style.css',
]
const OWNED_SCRIPTS = [
  'apps/web-react/public/legacy/share-card.js',
  'apps/web-react/public/legacy/vela-bridge.js',
  'packages/openfund-charts/src/vela-bridge.js',
  'apps/web-react/src/features/certificates/export.ts',
  'packages/openfund-certificates/paint.mjs',
  'apps/backend/certificate-image.js',
  'apps/backstage/operations/server.js',
  'apps/open-trade/scripts/prepare.mjs',
]
/* Font tokens copied into separate documents (legacy pages, the terminal
   iframe, Backstage) must stay identical to the design-system source. */
const TOKEN_COPIES = [
  'apps/web-react/public/legacy/style.css',
  'apps/web-react/public/legacy/terminal.css',
  'apps/backstage/operations/public/style.css',
]
const TOKENS = ['--ds-font-persian', '--ds-font-arabic', '--ds-font-latin', '--ds-font-cjk', '--ds-font-numeric']
const normalise = value => value.replace(/\s+/g, '').replace(/"/g, "'")
const tokensOf = css => Object.fromEntries(TOKENS.map(name => {
  const match = css.match(new RegExp(`${name}\\s*:\\s*([^;]+);`))
  return [name, match && normalise(match[1])]
}))
const facesOf = css => [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(m => m[1])

test('pinned Dastkhat files are unmodified upstream copies with their licence', () => {
  assert.match(source.commit, /^[0-9a-f]{40}$/)
  assert.equal(source.license, 'OFL-1.1')
  assert.equal(source.upstream, 'https://github.com/dastyar-io/dastkhat-font')
  for (const [name, meta] of Object.entries(source.files)) {
    const bytes = fs.readFileSync(path.join(repo, FONT_DIR, name))
    assert.equal(createHash('sha256').update(bytes).digest('hex'), meta.sha256, name)
    if (name.endsWith('.woff2')) assert.equal(bytes.subarray(0, 4).toString('latin1'), 'wOF2', name)
  }
  const ofl = read(`${FONT_DIR}/OFL.txt`)
  assert.match(ofl, /SIL OPEN FONT LICENSE Version 1\.1/)
  assert.match(ofl, /Dastkhat Project Authors/)
  assert.match(read(`${FONT_DIR}/THIRD-PARTY-NOTICES.txt`), /Vazirmatn/)
})

test('third-party notices and licensing docs record the pinned revision', () => {
  for (const doc of ['THIRD_PARTY_NOTICES.md', 'docs/legal/LICENSING.md']) {
    const text = read(doc)
    assert.match(text, /Dastkhat/, doc)
    assert.ok(text.includes(source.commit.slice(0, 12)), `${doc} names commit ${source.commit.slice(0, 12)}`)
  }
})

test('the design system defines the font tokens with Dastkhat for Persian and Arabic', () => {
  const tokens = tokensOf(read('apps/web-react/src/styles/design-system.css'))
  assert.match(tokens['--ds-font-persian'], /^'Dastkhat',/)
  assert.match(tokens['--ds-font-arabic'], /^'Ubuntu','DastkhatArabic','Dastkhat',/)
  assert.match(tokens['--ds-font-latin'], /^'Ubuntu','Dastkhat',/)
  /* Latin, Cyrillic and CJK fallbacks stay in place */
  assert.match(tokens['--ds-font-persian'], /'Ubuntu'.*system-ui.*sans-serif$/)
  assert.match(tokens['--ds-font-cjk'], /'PingFangSC','MicrosoftYaHei','NotoSansSC'/)
  assert.match(tokens['--ds-font-numeric'], /^'Ubuntu',/)
})

test('every Ubuntu stack names Dastkhat before a system font', () => {
  /* Ubuntu has no Arabic script: without Dastkhat next, Persian and Arabic
     names inside an English, Russian or Chinese page fall to the system font */
  const roots = ['apps/web-react/src', 'apps/web-react/public/legacy', 'apps/backstage/operations/public']
  const files = roots.flatMap(root => fs.readdirSync(path.join(repo, root), { recursive: true })
    .filter(name => name.endsWith('.css') && !/vendor|\.min\./.test(name)).map(name => `${root}/${name}`))
  assert.ok(files.length > 20, `${files.length} stylesheets found`)
  for (const file of files) for (const m of read(file).matchAll(/[^;{}]*Ubuntu['"]?\s*,\s*(?:system-ui|sans-serif)[^;{}]*/g))
    assert.match(m[0], /Dastkhat[^;{}]*Ubuntu/, `${file}: ${m[0].trim()}`)
})

test('separate documents carry identical copies of the font tokens', () => {
  const expected = tokensOf(read('apps/web-react/src/styles/design-system.css'))
  for (const file of TOKEN_COPIES) {
    const copy = tokensOf(read(file))
    for (const name of file.includes('backstage') ? ['--ds-font-persian'] : TOKENS)
      assert.equal(copy[name], expected[name], `${file} ${name}`)
  }
})

test('the one Dastkhat @font-face set lives in dastkhat.css as same-origin variable WOFF2', () => {
  const files = new Set(Object.keys(source.files).filter(name => name.endsWith('.woff2')))
  const faces = facesOf(read(`${FONT_DIR}/dastkhat.css`))
  assert.deepEqual(faces.map(face => face.match(/font-family:\s*'([^']+)'/)[1]), ['Dastkhat', 'Dastkhat Arabic', 'Dastkhat FaNum'])
  for (const face of faces) {
    const url = face.match(/url\(\s*['"]?([^'")]+)['"]?\s*\)/)[1]
    assert.doesNotMatch(url, /^(https?:)?\/\/|\//, `${url}: relative to dastkhat.css, self-hosted`)
    assert.ok(files.has(url), `${url} is a pinned file`)
    assert.match(face, /format\(['"]woff2['"]\)/)
    assert.match(face, /font-weight:\s*100 900/, `${url}: variable weight range`)
    assert.match(face, /font-display:\s*swap/)
  }
  /* no other owned stylesheet declares a Persian/Arabic face */
  for (const file of OWNED_STYLES)
    assert.deepEqual(facesOf(read(file)).filter(face => !/font-family:\s*['"]?Ubuntu['"]?\s*;/.test(face)), [], `${file}: only Ubuntu @font-face outside dastkhat.css`)
})

test('every surface loads the shared dastkhat.css', () => {
  assert.match(read('apps/web-react/public/legacy/style.css'), /^@import url\(\.\.\/assets\/fonts\/dastkhat\/dastkhat\.css\);/)
  assert.match(read('apps/web-react/public/legacy/terminal.css'), /^@import url\(\.\.\/assets\/fonts\/dastkhat\/dastkhat\.css\);/)
  assert.match(read('apps/backstage/operations/public/style.css'), /^@import url\('\/assets\/fonts\/dastkhat\/dastkhat\.css'\);/)
  assert.match(read('apps/web-react/index.html'), /<link rel="stylesheet" href="\/assets\/fonts\/dastkhat\/dastkhat\.css">/)
  assert.match(read('apps/open-trade/index.html'), /<link rel="stylesheet" href="\.\/assets\/fonts\/dastkhat\/dastkhat\.css">/)
  const backstage = read('apps/backstage/operations/server.js')
  for (const name of ['dastkhat.css', 'Dastkhat-Variable.woff2', 'DastkhatArabic-Variable.woff2', 'DastkhatFaNum-Variable.woff2'])
    assert.ok(backstage.includes(`'/assets/fonts/dastkhat/${name}': ['../../web-react/public/assets/fonts/dastkhat/${name}'`), `Backstage serves ${name}`)
})

test('the replaced Persian faces are no longer UI defaults', () => {
  for (const file of [...OWNED_STYLES, ...OWNED_SCRIPTS]) {
    const text = read(file)
    assert.doesNotMatch(text, /Irancell|irancell-\d00|openfund-persian-\d00|Openfund Persian|persian\.woff2|OpenfundCertificateFa/, file)
    assert.doesNotMatch(text, /font-family:\s*['"]?Vazirmatn|Vazirmatn\.ttf/, file)
  }
  for (const file of OWNED_STYLES)
    assert.doesNotMatch(read(file), /font-family\s*:\s*['"]?Tahoma/, `${file}: Tahoma is never the first choice`)
})

test('canvas surfaces name Dastkhat for Persian glyphs', () => {
  assert.match(read('apps/web-react/public/legacy/share-card.js'), /var FONT = "Ubuntu, Dastkhat,/)
  assert.match(read('packages/openfund-charts/src/vela-bridge.js'), /fontFamily: "Ubuntu, 'Dastkhat', system-ui, sans-serif"/)
  assert.equal(read('apps/web-react/public/legacy/vela-bridge.js'), read('packages/openfund-charts/src/vela-bridge.js'))
  const certificate = read('apps/web-react/src/features/certificates/export.ts')
  assert.match(certificate, /new FontFace\('Dastkhat Certificate', `url\(\$\{import\.meta\.env\.BASE_URL\}assets\/fonts\/dastkhat\/Dastkhat-Variable\.woff2\)`/)
  /* the drawing is shared with the server image (ADR 0073): the stack is passed in and used for every text */
  assert.match(certificate, /fontStack: \(\) => `'Dastkhat Certificate', 'Ubuntu Certificate',/)
  const paint = read('packages/openfund-certificates/paint.mjs')
  assert.match(paint, /`\$\{weight\} \$\{size\}px \$\{fontStack\(weight\)\}`/)
  assert.ok([...paint.matchAll(/ctx\.font = (\w+)\(/g)].every(m => m[1] === 'font') && !/ctx\.font = ['"`]/.test(paint), 'no text bypasses the stack')
  const server = read('apps/backend/certificate-image.js')
  assert.match(server, /fonts\/dastkhat\/Dastkhat-Variable\.woff2', 'Dastkhat Certificate'/)
  assert.match(server, /fontStack: weight => `'Ubuntu Certificate \$\{weight < 600 \? 400 : 700\}', 'Dastkhat Certificate'`/)
})

test('Backstage and Open Trade reach the same files from their own origin', () => {
  const backstage = read('apps/backstage/operations/server.js')
  assert.match(backstage, /'\/assets\/fonts\/dastkhat\/Dastkhat-Variable\.woff2': \['\.\.\/\.\.\/web-react\/public\/assets\/fonts\/dastkhat\/Dastkhat-Variable\.woff2', 'font\/woff2'\]/)
  assert.match(backstage, /font-src 'self'/)
  assert.match(read('apps/backstage/operations/public/style.css'), /:root\[lang=fa\]\{font-family:var\(--ds-font-persian\)\}/)
  const prepare = read('apps/open-trade/scripts/prepare.mjs')
  assert.match(prepare, /cp\(web \+ "assets\/fonts\/dastkhat", "public\/assets\/fonts\/dastkhat"/)
  assert.match(read('apps/open-trade/electron/main.ts'), /font-src 'self'/)
})

test('technical numbers stay isolated LTR with tabular digits', () => {
  const ds = read('apps/web-react/src/styles/design-system.css')
  assert.match(ds, /\.ds-num \{ font-family: var\(--ds-font-numeric\); font-variant-numeric: tabular-nums; direction: ltr; unicode-bidi: isolate; \}/)
  const legacy = read('apps/web-react/public/legacy/style.css')
  assert.match(legacy, /\.numeric\{[^}]*direction:ltr;unicode-bidi:isolate\}/)
  assert.match(legacy, /\.numeric\{font-variant-numeric:tabular-nums\}/)
})
