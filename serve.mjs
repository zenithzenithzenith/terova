// Zero-dependency static server for the production build.
//   node serve.mjs            -> http://127.0.0.1:4173
//   node serve.mjs 8080       -> custom port
// Supports Range requests so the videos can seek/scrub.

import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const PORT = Number(process.argv[2] || 4173)
const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), 'dist')

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
}

const serve = async (req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0])
  const relative = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '')
  const filePath = join(ROOT, normalize(relative))

  if (!filePath.startsWith(ROOT + sep) || relative.split(/[\\/]/).some((s) => s.startsWith('.'))) {
    res.writeHead(403).end('forbidden')
    return
  }

  let stats
  try {
    stats = await stat(filePath)
    if (stats.isDirectory()) throw new Error('directory')
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('not found')
    return
  }

  const isHtml = extname(filePath) === '.html'
  const headers = {
    'content-type': TYPES[extname(filePath)] || 'application/octet-stream',
    'cache-control': isHtml ? 'no-cache' : 'public, max-age=31536000, immutable',
    'accept-ranges': 'bytes',
  }

  const range = req.headers.range
  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range)
    const start = match && match[1] ? Number(match[1]) : 0
    const end = match && match[2] ? Number(match[2]) : stats.size - 1
    if (start >= stats.size || end < start) {
      res.writeHead(416, { 'content-range': `bytes */${stats.size}` }).end()
      return
    }
    const body = await readFile(filePath)
    const slice = body.subarray(start, Math.min(end, stats.size - 1) + 1)
    res.writeHead(206, {
      ...headers,
      'content-range': `bytes ${start}-${start + slice.length - 1}/${stats.size}`,
      'content-length': String(slice.length),
    })
    res.end(slice)
    return
  }

  const body = await readFile(filePath)
  res.writeHead(200, { ...headers, 'content-length': String(body.length) })
  res.end(body)
}

createServer((req, res) => {
  serve(req, res).catch(() => {
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain' }).end('server error')
  })
}).listen(PORT, '127.0.0.1', () => {
  console.log(`terova → http://127.0.0.1:${PORT}`)
})
