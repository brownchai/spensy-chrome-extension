// Draws the Spensy logo and writes every icon file. Run: node extension/make-icons.ts [folder for a proof sheet]
// The logo is a coin with two cuts that leave an S. Each size has its own drawing, so the edges of the coin and
// of the cuts fall on whole pixels where they cross the middle of the icon. The cuts rise 1 pixel in every 3.
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'

const TILT = -Math.atan(1 / 3) * 180 / Math.PI
/** A square with corners that curve all the way round (a superellipse), like current app icons. */
const tile = (() => {
  const points: string[] = []
  for (let i = 0; i < 180; i++) {
    const a = i / 180 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a)
    points.push(`${(48 + 48 * Math.sign(c) * Math.abs(c) ** 0.4).toFixed(2)} ${(48 + 48 * Math.sign(s) * Math.abs(s) ** 0.4).toFixed(2)}`)
  }
  return `M${points.join('L')}Z`
})()

/** Sizes are in a 96-unit square. r: the coin's radius. w: the width of a cut. o: from the middle to the middle of a cut. */
type Shape = { r: number, w: number, o: number }
const MASTER: Shape = { r: 31, w: 9, o: 10.5 }
const SIZES: Record<number, Shape & { pad?: number }> = {
  16: { r: 36, w: 12, o: 12 },   // 1 pixel is 6 units: a 12 pixel coin, 2 pixel cuts
  32: { r: 33, w: 9, o: 10.5 },  // 1 pixel is 3 units: a 22 pixel coin, 3 pixel cuts
  48: { r: 32, w: 10, o: 11 },   // 1 pixel is 2 units: a 32 pixel coin, 5 pixel cuts
  128: { ...MASTER, pad: 16 },   // the Chrome Web Store asks for 96 pixels of drawing inside 128
}

export function logo({ r, w, o }: Shape, pad = 0): string {
  const side = 96 + 2 * pad * 96 / (128 - 2 * pad || 1) * (pad ? 1 : 0)
  const edge = pad ? pad * 96 / (128 - 2 * pad) : 0
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-edge} ${-edge} ${pad ? side : 96} ${pad ? side : 96}">` +
    `<defs><linearGradient id="a" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="76" y2="96"><stop stop-color="#1F8A66"/><stop offset="1" stop-color="#0F4A39"/></linearGradient>` +
    `<mask id="b" maskUnits="userSpaceOnUse" x="0" y="0" width="96" height="96"><rect width="96" height="96" fill="#fff"/>` +
    `<path d="M47 ${48 - o}H120M-24 ${48 + o}H49" fill="none" stroke="#000" stroke-width="${w}" stroke-linecap="round" transform="rotate(${TILT.toFixed(3)} 48 48)"/></mask></defs>` +
    `<path d="${tile}" fill="url(#a)"/><circle cx="48" cy="48" r="${r}" fill="#fff" mask="url(#b)"/></svg>`
}

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ deviceScaleFactor: 1 })
const png = async (svg: string, n: number) => {
  await page.setViewportSize({ width: n, height: n })
  await page.setContent(`<body style="margin:0">${svg.replace('<svg ', `<svg width="${n}" height="${n}" style="display:block" `)}`)
  return page.screenshot({ omitBackground: true })
}
writeFileSync('extension/public/icon.svg', logo(MASTER))
writeFileSync('web/public/icon.svg', logo(MASTER))
const made: Record<string, string> = {}
for (const [n, shape] of Object.entries(SIZES)) {
  const bytes = await png(logo(shape, shape.pad), +n)
  writeFileSync(`extension/public/icon${n}.png`, bytes)
  made[n] = bytes.toString('base64')
  made[`${n} plain`] = (await png(logo(MASTER, shape.pad), +n)).toString('base64')
}
const proof = process.argv[2]
if (proof) {
  const big = (k: string, zoom: number) => `<img src="data:image/png;base64,${made[k]}" style="width:${parseInt(k) * zoom}px;image-rendering:pixelated;border:1px solid #ccc">`
  const real = (bg: string) => `<div style="background:${bg};padding:14px;border-radius:10px;display:flex;gap:14px;align-items:center;border:1px solid #0002">${[128, 48, 32, 16].map(n => `<img src="data:image/png;base64,${made[n]}">`).join('')}</div>`
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.setContent(`<body style="margin:28px;font:15px 'Helvetica Neue',Arial;background:#f6f7f6;color:#1d211f"><div style="display:flex;gap:28px;align-items:end">${
    [['16 plain', 14, '16: only shrunk'], ['16', 14, '16: drawn for 16'], ['32 plain', 8, '32: only shrunk'], ['32', 8, '32: drawn for 32']].map(([k, z, t]) => `<div>${big(k as string, z as number)}<p><b>${t}</b></p></div>`).join('')
  }</div><div style="display:flex;gap:28px;align-items:end;margin-top:8px"><div>${big('48', 6)}<p><b>48: drawn for 48</b></p></div><div style="width:288px">${logo(MASTER).replace('<svg ', '<svg width="288" ')}<p><b>The master drawing</b></p></div><div>${real('#fff')}<br>${real('#202124')}<p><b>Real sizes</b></p></div></div>`)
  await page.screenshot({ path: `${proof}/tilt-pixel-proof.png` })
}
await browser.close()
