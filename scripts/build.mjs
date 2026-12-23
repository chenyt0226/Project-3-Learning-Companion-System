import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'

// 每个页面的骨架都引用 ../dist/companion.js；构建时内联成可单独打开的单文件。
const pages = [
  ['companion/奶蛙成长.html', 'dist/奶蛙成长.html'],
  ['A星芽交互原型-V2/伴学星芽-演示样板.html', 'dist/伴学星芽.html'],
  ['A星芽交互原型-V2/星芽3D模型.html', 'dist/星芽3D模型.html'],
  ['companion/铁甲成长.html', 'dist/铁甲成长.html'],
]
const script = '<script src="../dist/companion.js"></script>'
const license = await readFile('node_modules/open-bot-avatar/LICENSE', 'utf8') +
  '\nthree 0.180.0\n' + await readFile('node_modules/three/LICENSE','utf8')
const options = {
  entryPoints: ['companion/index.ts'], bundle: true, write: false, format: 'iife',
  target: 'es2022', minify: true, loader: { '.css': 'text', '.webp':'dataurl' },
  banner: { js: '/*! open-bot-avatar 0.5.2\n' + license + '*/' }
}

async function compile() {
  const result = await build(options)
  const js = result.outputFiles[0].text
  const htmls = []
  for (const [template] of pages) {
    const source = await readFile(template, 'utf8')
    if (!source.includes(script)) throw Error('Missing avatar entry in ' + template)
    const html = source.replace(script, () => '<script>' + js + '</script>')
    for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(match[1])
    htmls.push(html)
  }
  return { js, htmls }
}

if (process.argv.includes('--serve')) {
  const port = Number(process.env.PORT || 5173)
  createServer(async (req, res) => {
    const index = req.url === '/' ? 1 : req.url === '/3d' ? 2 : req.url === '/milk' ? 0 : req.url === '/armor' ? 3 : -1
    if (index < 0) return res.writeHead(404).end()
    try {
      const { htmls } = await compile()
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(htmls[index])
    } catch (error) {
      console.error(error)
      res.writeHead(500).end(String(error))
    }
  }).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '  3D 模型: http://127.0.0.1:' + port + '/3d  铁甲: http://127.0.0.1:' + port + '/armor'))
} else {
  const { js, htmls } = await compile()
  await mkdir('dist', { recursive: true })
  await writeFile('dist/companion.js', js)
  for (const [i, [template, out]] of pages.entries()) {
    if (!htmls[i]) throw Error('Missing output for ' + template)
    await writeFile(out, htmls[i])
    console.log('Built ' + out)
  }
}
