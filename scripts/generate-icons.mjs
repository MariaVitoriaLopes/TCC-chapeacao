import fs from 'node:fs'
import zlib from 'node:zlib'

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([length, body, crc])
}

function rounded(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false
  if (r <= 0) return true
  const cx = Math.min(Math.max(x, x0 + r), x1 - r)
  const cy = Math.min(Math.max(y, y0 + r), y1 - r)
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
}

function paint(x, y, size) {
  const orange = [255, 140, 0, 255]
  const graphite = [20, 20, 22, 255]
  const white = [255, 255, 255, 255]

  if (rounded(x, y, size * 0.1, size * 0.1, size * 0.9, size * 0.9, size * 0.22)) return orange

  const boardX0 = size * 0.32
  const boardX1 = size * 0.68
  const boardY0 = size * 0.26
  const boardY1 = size * 0.76
  if (rounded(x, y, boardX0, boardY0, boardX1, boardY1, size * 0.05)) {
    if (y > boardY0 && y < boardY0 + size * 0.12) return orange
    if (
      x > boardX0 + size * 0.07 &&
      x < boardX1 - size * 0.07 &&
      y > boardY0 + size * 0.22 &&
      y < boardY0 + size * 0.255
    ) return orange
    if (
      x > boardX0 + size * 0.07 &&
      x < boardX1 - size * 0.13 &&
      y > boardY0 + size * 0.32 &&
      y < boardY0 + size * 0.355
    ) return orange
    if (
      x > boardX0 + size * 0.07 &&
      x < boardX1 - size * 0.09 &&
      y > boardY0 + size * 0.42 &&
      y < boardY0 + size * 0.455
    ) return orange
    return white
  }

  return graphite
}

function generate(size) {
  const stride = size * 4
  const raw = Buffer.alloc((stride + 1) * size)
  for (let y = 0; y < size; y++) {
    const row = y * (stride + 1)
    raw[row] = 0
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = paint(x, y, size)
      const i = row + 1 + x * 4
      raw[i] = r
      raw[i + 1] = g
      raw[i + 2] = b
      raw[i + 3] = a
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

fs.mkdirSync('public', { recursive: true })
fs.writeFileSync('public/icon-192.png', generate(192))
fs.writeFileSync('public/icon-512.png', generate(512))
fs.copyFileSync('public/icon-192.png', 'public/apple-touch-icon.png')
console.log('Ícones PWA gerados em public/')
