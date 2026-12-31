import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'))
const out = (file) => resolve(root, 'lib', file)

/** Host bundle budget: keeps the plugin load cheap and catches dependency creep. */
const HOST_BUNDLE_MAX_BYTES = 80 * 1024
/**
 * Client bundle budget: three.js is the bulk and the rest is the garden UI.
 * Re-evaluated once with the 0.7.0 feature set (T12): F1 settings, F2 guide,
 * F3 overview analysis and F4 product polish add ~59 KB of components, copy and
 * styles over the 0.6.3 830 KB baseline, plus the 0.7.0 button tokens and settings
 * grouping. Measured 899.6 KB raw / 236.7 KB gzip; the ceilings stay at 900/240 and
 * should only be raised with a new measurement.
 */
const CLIENT_BUNDLE_MAX_BYTES = 900 * 1024
const CLIENT_GZIP_MAX_BYTES = 240 * 1024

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
  sourcemap: 'external',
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
  sourcemap: 'external',
  legalComments: 'none',
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'info',
})

const raw = await readFile(out('client.js'), 'utf8')
const wrapper = [
  `window.__ModuleLoader__.load({ id: ${JSON.stringify(pkg.name)}, factory: (require) => {`,
  'var module = { exports: {} }; var exports = module.exports;',
]
const suffix = [
  'return module.exports;',
  '} });',
]
const wrapped = [...wrapper, raw, ...suffix, '//# sourceMappingURL=client.js.map', ''].join('\n')
await writeFile(out('client.js'), wrapped)

// The module-loader wrapper prepends two lines, so shift the external sourcemap
// by the same amount to keep stack traces pointing at the original sources.
const clientMap = JSON.parse(await readFile(out('client.js.map'), 'utf8'))
clientMap.mappings = ';'.repeat(wrapper.length) + clientMap.mappings
await writeFile(out('client.js.map'), JSON.stringify(clientMap))

const clientSize = (await stat(out('client.js'))).size
const clientKb = (clientSize / 1024).toFixed(1)
const clientGzipKb = (gzipSync(wrapped).length / 1024).toFixed(1)
if (clientSize > CLIENT_BUNDLE_MAX_BYTES || gzipSync(wrapped).length > CLIENT_GZIP_MAX_BYTES) {
  throw new Error(
    `lib/client.js is ${clientKb} KB raw / ${clientGzipKb} KB gzip, over the `
    + `${CLIENT_BUNDLE_MAX_BYTES / 1024} KB raw / ${CLIENT_GZIP_MAX_BYTES / 1024} KB gzip client budget. `
    + 'Move optional logic behind a lazy import or reuse an existing module.',
  )
}
console.log(`lib/client.js ${clientKb} KB raw / ${clientGzipKb} KB gzip `
  + `(budget ${CLIENT_BUNDLE_MAX_BYTES / 1024} KB / ${CLIENT_GZIP_MAX_BYTES / 1024} KB)`)

// Emit the host declarations so DSH consumers and editors can resolve the
// plugin entry, then expose them through a single `lib/index.d.ts` facade.
execFileSync(process.execPath, [
  resolve(root, 'node_modules/typescript/bin/tsc'),
  '--project', resolve(root, 'tsconfig.build.json'),
], { stdio: 'inherit' })
await writeFile(out('index.d.ts'), "export * from './host/index.js'\n")
console.log('lib/index.d.ts emitted for the host entry')
