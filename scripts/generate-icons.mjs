// 纯 Node 生成 PWA PNG 图标，无需第三方依赖
// 绘制：深绿底 + 米色圆盘 + 杠铃图形
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons')
mkdirSync(root, { recursive: true })

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function render(size) {
  const px = new Uint8Array(size * size * 4)
  const bg = [0x17, 0x3f, 0x35]
  const cream = [0xf4, 0xf5, 0xf0]
  const warm = [0xd9, 0x86, 0x5b]
  const set = (x, y, [r, g, b]) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    const i = (y * size + x) * 4
    px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255
  }
  const fillRect = (x0, y0, w, h, color) => {
    for (let y = Math.round(y0); y < Math.round(y0 + h); y++)
      for (let x = Math.round(x0); x < Math.round(x0 + w); x++) set(x, y, color)
  }
  const fillCircle = (cx, cy, radius, color) => {
    for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++)
      for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++)
        if ((x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2) set(x, y, color)
  }
  fillRect(0, 0, size, size, bg)
  const c = size / 2
  fillCircle(c, c, size * 0.31, cream)
  // 杠铃：横杆 + 两侧杠铃片（整体位于安全区内）
  const barH = size * 0.045
  const barW = size * 0.4
  fillRect(c - barW / 2, c - barH / 2, barW, barH, bg)
  const plateW = size * 0.055
  const plateH = size * 0.17
  const offset = size * 0.155
  fillRect(c - offset - plateW / 2, c - plateH / 2, plateW, plateH, bg)
  fillRect(c + offset - plateW / 2, c - plateH / 2, plateW, plateH, bg)
  const innerW = size * 0.03
  const innerH = size * 0.1
  const innerOffset = size * 0.105
  fillRect(c - innerOffset - innerW / 2, c - innerH / 2, innerW, innerH, bg)
  fillRect(c + innerOffset - innerW / 2, c - innerH / 2, innerW, innerH, bg)
  fillCircle(c, c, size * 0.028, warm)
  return px
}

function encodePng(size, px) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6 // 8bit RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    Buffer.from(px.buffer, y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512]]) {
  writeFileSync(join(root, name), encodePng(size, render(size)))
  console.log('generated', name)
}
