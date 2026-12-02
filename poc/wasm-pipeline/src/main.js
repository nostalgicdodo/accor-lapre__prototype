import { initWasm, Resvg } from '@resvg/resvg-wasm'
import resvgWasmUrl from '@resvg/resvg-wasm/index_bg.wasm?url'
import initVtracer, { to_svg } from 'vtracer-wasm'
import vtracerWasmUrl from 'vtracer-wasm/vtracer.wasm?url'
import { removeBackground } from '@imgly/background-removal'

const results = (window.__results = {})
const log = (k, v) => { results[k] = v; document.getElementById('log').textContent += `${k}: ${JSON.stringify(v)}\n` }
const show = (blob, label) => { const i = new Image(); i.src = URL.createObjectURL(blob); i.title = label; i.style = 'width:240px;border:1px solid #ccc;margin:4px;background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0/16px 16px'; document.getElementById('out').append(i) }
const time = async (fn) => { const t = performance.now(); const r = await fn(); return [r, Math.round(performance.now() - t)] }

// 1. Print File: a 12x16 inch print area rendered at 300 DPI with a custom font
async function printFile() {
  await initWasm(fetch(resvgWasmUrl))
  const font = new Uint8Array(await (await fetch('/brand.ttf')).arrayBuffer())
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="12in" height="16in" viewBox="0 0 1200 1600">
    <circle cx="600" cy="600" r="380" fill="#e4572e"/>
    <text x="600" y="1250" font-family="DejaVu Serif" font-weight="bold" font-size="190" text-anchor="middle" fill="#17bebb">SURF CLUB</text></svg>`
  const [png, ms] = await time(() => {
    const r = new Resvg(svg, { fitTo: { mode: 'width', value: 12 * 300 }, font: { fontBuffers: [font], loadSystemFonts: false, defaultFontFamily: 'DejaVu Serif' } })
    const img = r.render(); const out = { bytes: img.asPng(), w: img.width, h: img.height }; img.free(); r.free(); return out
  })
  // check the text actually rendered: sample the text band for teal pixels
  const bmp = await createImageBitmap(new Blob([png.bytes], { type: 'image/png' }))
  const c = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d'); c.drawImage(bmp, 0, 0)
  const band = c.getImageData(0, Math.round(png.h * 0.68), png.w, Math.round(png.h * 0.1)).data
  let teal = 0; for (let i = 0; i < band.length; i += 4) if (band[i + 3] > 200 && band[i + 2] > 150 && band[i] < 60) teal++
  log('printFile', { width: png.w, height: png.h, ms, kb: Math.round(png.bytes.length / 1024), textPixels: teal })
  show(new Blob([png.bytes], { type: 'image/png' }), 'print file')
}

// test raster: a star on a gradient background (stand-in for an uploaded photo)
function testRaster() {
  const cv = new OffscreenCanvas(512, 512), g = cv.getContext('2d')
  const grad = g.createLinearGradient(0, 0, 512, 512); grad.addColorStop(0, '#9ad'); grad.addColorStop(1, '#fd9'); g.fillStyle = grad; g.fillRect(0, 0, 512, 512)
  g.fillStyle = '#c22'; g.beginPath()
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 90 : 200, a = (Math.PI / 5) * i - Math.PI / 2; g.lineTo(256 + r * Math.cos(a), 256 + r * Math.sin(a)) }
  g.fill(); g.fillStyle = '#222'; g.beginPath(); g.arc(256, 256, 50, 0, 7); g.fill()
  return cv
}

// 2. Vectorise a raster image
async function vectorise() {
  await initVtracer({ module_or_path: vtracerWasmUrl })
  const cv = testRaster(), d = cv.getContext('2d').getImageData(0, 0, 512, 512)
  const [svg, ms] = await time(() => to_svg(new Uint8Array(d.data.buffer), 512, 512, {
    binary: false, mode: 'spline', hierarchical: 'cutout', cornerThreshold: 60, lengthThreshold: 4, maxIterations: 10,
    spliceThreshold: 45, filterSpeckle: 4, colorPrecision: 1, layerDifference: 8, pathPrecision: 3 }))
  window.__svg = svg; log('vectorise', { ms, paths: (svg.match(/<path/g) || []).length, svgKb: Math.round(svg.length / 1024) })
  show(new Blob([svg], { type: 'image/svg+xml' }), 'vectorised')
}

// 3. Remove the background of a raster image
async function bgRemove() {
  const blob = await testRaster().convertToBlob({ type: 'image/png' })
  const adapter = navigator.gpu && await navigator.gpu.requestAdapter()
  const f16 = !!adapter?.features.has('shader-f16')
  const config = adapter && !location.search.includes('cpu') ? { device: 'gpu', model: f16 ? 'isnet_fp16' : 'isnet' } : { device: 'cpu', model: 'isnet_quint8' }
  log('bgRemoveConfig', config)
  const [out, ms] = await time(() => removeBackground(blob, config))
  const bmp = await createImageBitmap(out), c = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d'); c.drawImage(bmp, 0, 0)
  const corner = c.getImageData(5, 5, 1, 1).data[3], centre = c.getImageData(256, 256, 1, 1).data[3]
  log('bgRemove', { ms, cornerAlpha: corner, centreAlpha: centre })
  show(out, 'background removed')
}

for (const step of [printFile, vectorise, bgRemove]) {
  try { await step() } catch (e) { log(step.name + 'Error', String(e?.stack || e)) }
}
log('done', true)
