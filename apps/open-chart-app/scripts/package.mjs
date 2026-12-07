/* Packages Open Chart for the current OS (one runner per OS in CI):
   macOS DMG (arm64, x64), Windows NSIS (x64), Linux AppImage and deb (x64).
   Internal builds only: unsigned, never published. */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const platform = { darwin: '--mac', win32: '--win', linux: '--linux' }[process.platform]
if (!platform) throw new Error(`unsupported platform ${process.platform}`)
const arch = process.argv.slice(2).filter(a => ['--arm64', '--x64'].includes(a))
execFileSync(process.execPath, ['node_modules/electron-builder/cli.js', platform, ...arch, '--publish', 'never'], {
  stdio: 'inherit', env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: 'false' },
})
const files = readdirSync('release').filter(f => /\.(dmg|exe|AppImage|deb)$/.test(f)).sort()
if (!files.length) throw new Error('no installer was produced')
const sums = files.map(f => `${createHash('sha256').update(readFileSync(`release/${f}`)).digest('hex')}  ${f}`)
writeFileSync('release/SHA256SUMS.txt', sums.join('\n') + '\n')
console.log(sums.join('\n'))
