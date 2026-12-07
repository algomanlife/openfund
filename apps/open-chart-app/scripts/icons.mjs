/* App icons from the Open Chart product mark (apps/web-react/public/assets/
   products/open-chart.svg, the mark the site shows for Open Chart). */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { Resvg } from '@resvg/resvg-js'

const svg = await readFile(new URL('../../web-react/public/assets/products/open-chart.svg', import.meta.url), 'utf8')
await mkdir(new URL('../build/', import.meta.url), { recursive: true })
const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1024 }, font: { loadSystemFonts: false } }).render().asPng()
await writeFile(new URL('../build/icon.png', import.meta.url), png)
console.log(`build/icon.png ${png.length} bytes`)
