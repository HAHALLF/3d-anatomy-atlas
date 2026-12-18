const { createServer } = require('node:http')
const { readFile } = require('node:fs')
const { join } = require('node:path')
const prefix = '/3d-anatomy-atlas/'
function preview() {
  return createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    const file = url.pathname.slice(prefix.length) || 'index.html'
    if (
      !url.pathname.startsWith(prefix) ||
      !(file === 'index.html' || /^assets\/geo-(shell|inner|extra)\.[0-9a-f]{8}\.bin$/.test(file))
    )
      return res.writeHead(404).end()
    readFile(join(__dirname, '..', file), (error, bytes) => {
      if (error) return res.writeHead(404).end()
      res.writeHead(200, {
        'Content-Type': file === 'index.html' ? 'text/html; charset=utf-8' : 'application/octet-stream',
        'Content-Length': bytes.length,
      })
      res.end(bytes)
    })
  })
}
if (require.main === module)
  preview().listen(4173, '127.0.0.1', () => console.log('http://127.0.0.1:4173' + prefix))
module.exports = { preview, prefix }
