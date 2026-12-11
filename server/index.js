import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { collectMetrics } from './metrics.js'

const production = process.env.NODE_ENV === 'production'
const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || 3000)
const storagePath = resolve(process.env.STORAGE_PATH || '/')
const dist = fileURLToPath(new URL('../dist', import.meta.url))
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
}
let pendingMetrics

function sendJson(response, status, data) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  response.end(JSON.stringify(data))
}

createServer(async (request, response) => {
  const path = request.url?.split('?')[0]
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return sendJson(response, 405, { error: 'Chỉ hỗ trợ GET.' })
  }
  if (path === '/api/metrics') {
    if (process.platform !== 'linux') {
      return sendJson(response, 503, { error: 'API cần chạy trên Ubuntu hoặc một máy Linux.' })
    }
    try {
      pendingMetrics ??= collectMetrics(storagePath).finally(() => { pendingMetrics = undefined })
      return sendJson(response, 200, await pendingMetrics)
    } catch (error) {
      console.error('Không đọc được số liệu máy chủ', error)
      return sendJson(response, 503, { error: 'Không đọc được số liệu máy chủ.' })
    }
  }
  if (production && (path === '/' || path?.startsWith('/assets/'))) {
    const file = resolve(dist, path === '/' ? 'index.html' : '.' + path)
    if (file.startsWith(dist + sep) && mimeTypes[extname(file)]) {
      try {
        const content = await readFile(file)
        response.writeHead(200, { 'Content-Type': mimeTypes[extname(file)] })
        return response.end(content)
      } catch (error) {
        if (error.code !== 'ENOENT' && error.code !== 'EISDIR') console.error(error)
      }
    }
  }
  sendJson(response, 404, { error: 'Không tìm thấy.' })
}).listen(port, host, () => console.log(`Ubuntu Monitor • http://${host}:${port}`))
