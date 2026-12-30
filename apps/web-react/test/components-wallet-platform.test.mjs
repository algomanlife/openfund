/* the wallet window's operating system check, without the AGPL package */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { load } from './support/dom.mjs'

const file = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('the wallet window recognises each operating system by the name RainbowKit expects', async () => {
  const { UAParser } = await load('../src/wallet/platform.ts')
  const agents = {
    macOS: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15',
    Windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
    Linux: 'Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0',
    iOS: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
    Android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
    'Chrome OS': 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  }
  for (const [name, agent] of Object.entries(agents)) assert.equal(UAParser(agent).os.name, name)
  assert.equal(UAParser('').os.name, undefined)
})

test('RainbowKit still needs nothing from the package but the system name', () => {
  const kit = file('../node_modules/@rainbow-me/rainbowkit/dist/index.js')
  assert.match(kit, /import \{ UAParser \} from "ua-parser-js";\s*var ua = UAParser\(\);\s*var \{ os \} = ua;/)
  assert.equal(kit.match(/\bUAParser\b/g).length, 2)
  assert.doesNotMatch(kit, /\bua[.[]/, 'nothing else reads the parser result')
  for (const [, name] of kit.matchAll(/\bos\.(\w+)/g)) assert.equal(name, 'name')
})

test('no AGPL browser parser is installed or bundled', () => {
  const { packages } = JSON.parse(file('../package-lock.json'))
  const parsers = Object.entries(packages).filter(([path]) => path.endsWith('node_modules/ua-parser-js'))
  for (const [path, { license }] of parsers) assert.equal(license, 'MIT', path)
  assert.match(file('../vite.config.ts'), /'ua-parser-js': fileURLToPath\(new URL\('\.\/src\/wallet\/platform\.ts'/)
})
