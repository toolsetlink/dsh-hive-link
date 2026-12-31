import { build } from 'esbuild'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'))
const out = (file) => resolve(root, 'lib', file)

/** Host bundle budget: keeps the plugin load cheap and catches dependency creep. */
const HOST_BUNDLE_MAX_BYTES = 80 * 1024

await mkdir(resolve(root, 'lib'), { recursive: true })

await build({
  entryPoints: [resolve(root, 'src/host/index.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external: ['@deepseek-ai/schemastery'],
  minify: true,
  outfile: out('index.js'),
  sourcemap: false,
  legalComments: 'none',
  logLevel: 'info',
})

const hostSize = (await stat(out('index.js'))).size
const hostKb = (hostSize / 1024).toFixed(1)
if (hostSize > HOST_BUNDLE_MAX_BYTES) {
  throw new Error(
    `lib/index.js is ${hostKb} KB, over the ${HOST_BUNDLE_MAX_BYTES / 1024} KB host bundle budget. `
    + 'Move optional work to the client bundle or externalise the dependency.',
  )
}
console.log(`lib/index.js ${hostKb} KB (budget ${HOST_BUNDLE_MAX_BYTES / 1024} KB)`)

await build({
  entryPoints: [resolve(root, 'src/client/index.tsx')],
  bundle: true,
  platform: 'browser',
  minify: true,
  format: 'cjs',
  target: 'es2022',
  jsx: 'transform',
  jsxFactory: 'h',
  jsxFragment: 'Fragment',
  external: ['react', 'react-dom'],
  loader: { '.css': 'text' },
  outfile: out('client.js'),
  sourcemap: false,
  legalComments: 'none',
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'info',
})

const raw = await readFile(out('client.js'), 'utf8')
const wrapped = [
  `window.__ModuleLoader__.load({ id: ${JSON.stringify(pkg.name)}, factory: (require) => {`,
  'var module = { exports: {} }; var exports = module.exports;',
  raw,
  'return module.exports;',
  '} });',
  '',
].join('\n')
await writeFile(out('client.js'), wrapped)
