import { describe, expect, it } from 'vitest'
import { asRecord, basenameOf, clampNum, clip, isSafeKey, numOf, numOfOr, ownOf, pad2, textOf } from '../src/shared/value'

describe('shared value guards', () => {
  it('reads records and rejects arrays, null and primitives', () => {
    expect(asRecord({ a: 1 })).toEqual({ a: 1 })
    expect(asRecord([1])).toBeNull()
    expect(asRecord(null)).toBeNull()
    expect(asRecord('x')).toBeNull()
  })

  it('keeps external names from reaching the prototype chain', () => {
    expect(isSafeKey('bash')).toBe(true)
    expect(isSafeKey('__proto__')).toBe(false)
    expect(isSafeKey('constructor')).toBe(false)
    expect(isSafeKey('prototype')).toBe(false)
    const record = { ok: 1 }
    expect(ownOf(record, 'ok')).toBe(1)
    // Inherited members are not data, so they never read as present.
    expect(ownOf(record, 'toString')).toBeUndefined()
    expect(ownOf(record, '__proto__')).toBeUndefined()
    expect(ownOf(null, 'ok')).toBeUndefined()
  })

  it('keeps the two number meanings apart', () => {
    expect(numOf(3)).toBe(3)
    expect(numOf(-1)).toBeUndefined()
    expect(numOf(Number.NaN)).toBeUndefined()
    expect(numOf('3')).toBeUndefined()
    expect(numOfOr('3')).toBe(0)
    expect(numOfOr(undefined, 7)).toBe(7)
  })

  it('treats blank strings as missing', () => {
    expect(textOf('  ')).toBeUndefined()
    expect(textOf(' hi ')).toBe(' hi ')
  })

  it('takes the last path segment across separators', () => {
    expect(basenameOf('a/b/c.ts')).toBe('c.ts')
    expect(basenameOf('C:\\work\\hive.ts')).toBe('hive.ts')
    expect(basenameOf('a/b/')).toBe('b')
    expect(basenameOf('')).toBe('')
    expect(basenameOf('/')).toBe('/')
  })

  it('clamps numeric settings and falls back on unusable values', () => {
    expect(clampNum(0.4, 0, 1, 0.6)).toBe(0.4)
    expect(clampNum(2, 0, 1, 0.6)).toBe(1)
    expect(clampNum(-0.2, 0, 1, 0.6)).toBe(0.6)
    expect(clampNum(Number.NaN, 0, 1, 0.6)).toBe(0.6)
    expect(clampNum('0.4', 0, 1, 0.6)).toBe(0.6)
    expect(clampNum(undefined, 0, 1, 0.6)).toBe(0.6)
    expect(clampNum(Infinity, 0, 1, 0.6)).toBe(0.6)
    expect(clampNum(0.25, 0.5, 8, 1)).toBe(0.5)
  })

  it('collapses whitespace and caps long strings', () => {
    expect(clip('  a\n b  ', 10)).toBe('a b')
    expect(clip('abcdef', 4)).toBe('abc…')
  })

  it('pads single digits', () => {
    expect(pad2(3)).toBe('03')
    expect(pad2(11)).toBe('11')
  })
})
