// Builds a double-clickable page: one self-contained HTML (JS + CSS + font + favicon inlined)
// next to the two .mp4 files, so it runs straight from `file://` with no server and no network.
//
//   node build-offline.mjs            -> ./offline/index.html (+ hero.mp4, scroll.mp4)
//   node build-offline.mjs --check    -> same, then prints a size report

import { build } from 'esbuild'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import autoprefixer from 'autoprefixer'
import { readFile, writeFile, mkdir, copyFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'

const ROOT = dirname(fileURLToPath(import.meta.url))
const OUT_DIR = join(ROOT, 'offline')

const dataUri = (bytes, mime) => `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`

const main = async () => {
  await mkdir(OUT_DIR, { recursive: true })

  // 1. Tailwind → one CSS string
  const sourceCss = await readFile(join(ROOT, 'src', 'index.css'), 'utf8')
  const result = await postcss([
    tailwindcss(join(ROOT, 'tailwind.config.js')),
    autoprefixer,
  ]).process(sourceCss, { from: join(ROOT, 'src', 'index.css') })

  // 2. Font as a data URI (fonts are CORS-checked even from file://, so inline them)
  const fontBytes = await readFile(join(ROOT, 'public', 'fonts', 'inter-var.woff2'))
  const fontUri = dataUri(fontBytes, 'font/woff2')
  const css = result.css.split('/fonts/inter-var.woff2').join(fontUri)

  // 3. React app → one classic script (IIFE, so no module/CORS problems under file://)
  const bundle = await build({
    entryPoints: [join(ROOT, 'src', 'main.tsx')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    jsx: 'automatic',
    write: false,
    define: {
      'process.env.NODE_ENV': '"production"',
      'import.meta.env.VITE_HERO_VIDEO_URL': JSON.stringify('./hero.mp4'),
      'import.meta.env.VITE_SCROLL_VIDEO_URL': JSON.stringify('./scroll.mp4'),
    },
    loader: { '.css': 'empty' },
    logLevel: 'warning',
  })
  const js = bundle.outputFiles[0].text

  // 4. Inline favicon
  const icon = dataUri(await readFile(join(ROOT, 'public', 'favicon.svg')), 'image/svg+xml')

  // 5. Assemble the single file
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#19261D" />
    <link rel="icon" href="${icon}" />
    <title>terova — circular systems for a cleaner planet</title>
    <meta name="description" content="Terova is next-generation portable waste reclamation technology: circular systems for a cleaner planet." />
    <style>${css}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>${js}</script>
  </body>
</html>
`
  await writeFile(join(OUT_DIR, 'index.html'), html, 'utf8')

  // 6. Media sits beside the HTML, referenced relatively
  await copyFile(join(ROOT, 'public', 'videos', 'hero.mp4'), join(OUT_DIR, 'hero.mp4'))
  await copyFile(join(ROOT, 'public', 'videos', 'scroll.mp4'), join(OUT_DIR, 'scroll.mp4'))

  if (process.argv.includes('--check')) {
    for (const file of ['index.html', 'hero.mp4', 'scroll.mp4']) {
      const info = await stat(join(OUT_DIR, file))
      console.log(`${file.padEnd(12)} ${(info.size / 1024 / 1024).toFixed(2)} MB`)
    }
    console.log(`single-file page: ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB (js ${(Buffer.byteLength(js) / 1024).toFixed(0)} KB, css ${(Buffer.byteLength(css) / 1024).toFixed(0)} KB)`)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
