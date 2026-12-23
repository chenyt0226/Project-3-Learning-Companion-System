/**
 * 原型验证页构建：
 *   node 原型验证/build.mjs           → 把 src/main.ts 打包并内联进 index.html，输出 dist/多边形BOT.html
 *   node 原型验证/build.mjs --serve   → 起一个本地服务，改完源码刷新即可（默认 127.0.0.1:5174）
 */
import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = dirname(here)
const template = join(here, 'index.html')
const script = '<script src="../dist/poly.js"></script>'
const license = await readFile(join(root, 'node_modules/open-bot-avatar/LICENSE'), 'utf8')
const options = {
  entryPoints: [join(here, 'src/main.ts')],
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2022',
  minify: true,
  loader: { '.css': 'text' },
  absWorkingDir: root,
  banner: { js: '/*! open-bot-avatar 0.5.2 (MIT)\n' + license + '*/' },
}

async function compile() {
  const [source, result] = await Promise.all([readFile(template, 'utf8'), build(options)])
  if (!source.includes(script)) throw Error('Missing bundle placeholder in ' + template)
  const js = result.outputFiles[0].text
  const html = source.replace(script, () => '<script>' + js + '</script>')
  // 内联脚本先做一次语法解析，避免把坏包直接发出去。
  for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(match[1])
  return { js, html }
}

if (process.argv.includes('--serve')) {
  const port = Number(process.env.PORT || 5174)
  createServer(async (req, res) => {
    if (req.url !== '/') return res.writeHead(404).end()
    try {
      const { html } = await compile()
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(html)
    } catch (error) {
      console.error(error)
      res.writeHead(500).end(String(error))
    }
  }).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
} else {
  const { js, html } = await compile()
  const out = join(here, 'dist')
  await mkdir(out, { recursive: true })
  await writeFile(join(out, 'poly.js'), js)
  await writeFile(join(out, '多边形BOT.html'), html)
  console.log('Built 原型验证/dist/多边形BOT.html')
}
