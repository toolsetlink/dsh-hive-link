import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Guards the DSH compatibility matrix in package.json as the single source of
 * truth: the README compatibility paragraphs (Chinese and English) and the
 * `engines.dsh` floor must list exactly the releases declared there.
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function fail(message) {
  console.error(`compatibility check failed: ${message}`)
  process.exit(1)
}

const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'))
const readme = await readFile(resolve(root, 'README.md'), 'utf8')

const releases = Object.keys(pkg.dsh?.compatibility?.dshReleases ?? {})
if (releases.length === 0) fail('package.json has no dsh.compatibility.dshReleases entries')

const versions = releases.map((release) => {
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?\+$/.test(release)) {
    fail(`matrix key ${JSON.stringify(release)} is not a "<version>+" range`)
  }
  return release.slice(0, -1)
})
if (new Set(versions).size !== versions.length) fail('package.json lists a duplicate release version')

const sorted = [...versions].sort()
const expected = new Set(sorted)

/**
 * Locate a README paragraph by an HTML anchor comment instead of natural
 * language, so reworded copy cannot silently disable the check.
 */
function documentedVersions(anchor) {
  const lines = readme.split('\n')
  const at = lines.findIndex(line => line.includes(anchor))
  if (at < 0) fail(`README.md has no ${JSON.stringify(anchor)} anchor`)
  const start = lines.findIndex((line, index) => index > at && line.trim() !== '')
  if (start < 0) fail(`README.md anchor ${JSON.stringify(anchor)} is not followed by a paragraph`)
  const paragraph = []
  for (const line of lines.slice(start)) {
    if (line.trim() === '') break
    paragraph.push(line)
  }
  return new Set([...paragraph.join(' ').matchAll(/`(\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?)`/g)].map(match => match[1]))
}

for (const [label, anchor] of [['Chinese', '<!-- compat:zh -->'], ['English', '<!-- compat:en -->']]) {
  const documented = documentedVersions(anchor)
  const missing = sorted.filter(version => !documented.has(version))
  const extra = [...documented].filter(version => !expected.has(version))
  if (missing.length > 0 || extra.length > 0) {
    fail(`${label} README list is out of sync with package.json `
      + `(missing: ${missing.join(', ') || 'none'}; extra: ${extra.join(', ') || 'none'})`)
  }
}

const floor = `>=${sorted[0]}`
if (pkg.engines?.dsh !== floor) {
  fail(`engines.dsh is ${JSON.stringify(pkg.engines?.dsh)}, expected ${JSON.stringify(floor)} (lowest matrix release)`)
}

/**
 * The install-time peer signal must match what the plugin injects at runtime:
 * every `dsh.client.inject` package needs an optional peer declaration, and no
 * extra DSH client/api peer may linger without being injected.
 */
const injected = new Set(pkg.dsh?.client?.inject ?? [])
const peers = new Set(Object.keys(pkg.peerDependencies ?? {}))
const missingPeers = [...injected].filter(name => !peers.has(name))
const strayPeers = [...peers].filter(name => /^@deepseek-ai\/dsh-(?:api|client)-/.test(name) && !injected.has(name))
if (missingPeers.length > 0 || strayPeers.length > 0) {
  fail('peerDependencies do not match dsh.client.inject '
    + `(missing: ${missingPeers.join(', ') || 'none'}; not injected: ${strayPeers.join(', ') || 'none'})`)
}
const notOptional = [...injected].filter(name => pkg.peerDependenciesMeta?.[name]?.optional !== true)
if (notOptional.length > 0) {
  fail(`injected peers must be optional (${notOptional.join(', ')})`)
}

console.log(`compatibility matrix OK: ${sorted.join(', ')}`)
console.log(`peerDependencies OK: ${injected.size} injected packages, all optional`)
