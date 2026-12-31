import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Guards the externalised UI dictionaries: `locale/ui.zh.json` is the reference,
 * `locale/ui.en.json` must have exactly the same keys and placeholders. A
 * missing key or a `{name}` that only exists on one side leaks either a raw key
 * or a literal placeholder into the interface.
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function fail(message) {
  console.error(`i18n check failed: ${message}`)
  process.exit(1)
}

async function load(file) {
  try {
    return JSON.parse(await readFile(resolve(root, 'locale', file), 'utf8'))
  } catch (error) {
    fail(`${file} is missing or not valid JSON (${error instanceof Error ? error.message : String(error)})`)
  }
}

function placeholdersOf(value) {
  return [...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort().join(',')
}

const zh = await load('ui.zh.json')
const en = await load('ui.en.json')
const zhKeys = Object.keys(zh)
const enKeys = Object.keys(en)

const missing = zhKeys.filter(key => !(key in en))
const extra = enKeys.filter(key => !(key in zh))
if (missing.length > 0 || extra.length > 0) {
  fail(`key sets differ (missing in en: ${missing.join(', ') || 'none'}; extra in en: ${extra.join(', ') || 'none'})`)
}

const mismatched = zhKeys.filter(key => placeholdersOf(zh[key]) !== placeholdersOf(en[key]))
if (mismatched.length > 0) {
  fail(`placeholders differ for: ${mismatched.map(key => `${key} (zh: ${placeholdersOf(zh[key]) || 'none'}, en: ${placeholdersOf(en[key]) || 'none'})`).join('; ')}`)
}

const empty = [...zhKeys, ...enKeys].filter(key => String(zh[key] ?? '').trim() === '' || String(en[key] ?? '').trim() === '')
if (empty.length > 0) fail(`blank entries: ${[...new Set(empty)].join(', ')}`)

console.log(`i18n dictionaries OK: ${zhKeys.length} keys, zh and en aligned`)
