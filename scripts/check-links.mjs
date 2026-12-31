import { readFile, stat } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'node:fs/promises'

/**
 * Fails when a relative link or image in README/docs points at a missing file.
 * External URLs, in-page anchors and mail links are out of scope: this guard is
 * about「文档引用的仓库文件是否存在」, not about reaching the network.
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const files = ['README.md']
for await (const path of glob('docs/**/*.md', { cwd: root })) files.push(path)

const failures = []
let checked = 0

for (const file of files) {
  const text = await readFile(resolve(root, file), 'utf8')
  for (const match of text.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const target = match[1]
    if (/^(?:[a-z]+:|#|\/\/)/i.test(target)) continue
    if (target.startsWith('#')) continue
    const [path] = target.split('#')
    if (path === '') continue
    checked += 1
    const absolute = resolve(root, dirname(file), decodeURIComponent(path))
    try {
      await stat(absolute)
    } catch {
      failures.push(`${file} → ${target}`)
    }
  }
}

if (failures.length > 0) {
  console.error(`link check failed: ${failures.length} missing target(s)`)
  for (const failure of failures) console.error(`  ${failure}`)
  process.exit(1)
}
console.log(`link check OK: ${checked} relative links in ${files.length} files`)
