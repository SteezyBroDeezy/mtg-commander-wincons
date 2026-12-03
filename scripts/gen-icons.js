// Renders a plain crown glyph (fitting for "Commander") at whatever sizes
// PWA installability needs. No SVG rasterizer was available in this
// environment, and pulling in a native-binding canvas lib is a lot of
// weight for one icon — pngjs is pure JS and a crown is simple enough to
// describe as a zigzag polygon plus a base band.
//
// Flat silhouette, no shading. The glyph sits inside the inner ~66%
// safe-zone circle Android's "maskable" icon spec expects, so the same
// PNGs work as both a plain and a maskable icon without a separate padded
// version.
const fs = require('fs')
const path = require('path')
const { PNG } = require('pngjs')

const BG = [15, 11, 26] // matches --bg in style.css
const GOLD = [251, 191, 36]

// Point-in-polygon test (ray casting).
function inPolygon(x, y, poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function renderIcon(size) {
  const png = new PNG({ width: size, height: size })

  const left = size * 0.18
  const right = size * 0.82
  const baseTop = size * 0.60
  const baseBottom = size * 0.72
  const peakTop = size * 0.28
  const midDip = size * 0.42

  // Five-point crown outline: base corners, then alternating peak/dip up
  // across the top.
  const crown = [
    [left, baseBottom],
    [left, baseTop],
    [left, midDip],
    [left + (right - left) * 0.25, peakTop],
    [left + (right - left) * 0.5, midDip],
    [left + (right - left) * 0.5, peakTop * 0.85],
    [left + (right - left) * 0.75, midDip],
    [right, peakTop],
    [right, baseTop],
    [right, baseBottom],
  ]

  const jewelCx = size * 0.5
  const jewelCy = (baseTop + baseBottom) / 2
  const jewelR = size * 0.045

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (size * y + x) << 2
      let isGold = inPolygon(x, y, crown)

      // A dark jewel cut out of the base band.
      if (isGold && Math.hypot(x - jewelCx, y - jewelCy) <= jewelR) {
        isGold = false
      }

      const color = isGold ? GOLD : BG
      png.data[idx] = color[0]
      png.data[idx + 1] = color[1]
      png.data[idx + 2] = color[2]
      png.data[idx + 3] = 255
    }
  }
  return png
}

const outDir = path.join(__dirname, '..', 'site', 'icons')
fs.mkdirSync(outDir, { recursive: true })

const sizes = [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['apple-touch-icon.png', 180],
  ['favicon-32.png', 32],
]

for (const [name, size] of sizes) {
  const png = renderIcon(size)
  const buf = PNG.sync.write(png)
  fs.writeFileSync(path.join(outDir, name), buf)
  console.log('wrote', name, `(${size}x${size})`)
}
