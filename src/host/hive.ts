import { HIVE_PROJECTION_KEY, HIVE_VIEW_VERSION, type HiveState, type HiveView } from '../shared/hive'
import { applyHiveEvent, initialHiveState } from '../shared/fold'
export { applyHiveEvent, initialHiveState, isWriteTool, toolTargetOf } from '../shared/fold'

/**
 * The Session-projection registry validates persisted state and outgoing wire
 * payloads through `schema.parse`. Only that one method is required, so a
 * small hand-written validator replaces zod here: bundling zod pulled its
 * 60-language message catalogue (~257 KB of the ~466 KB host bundle) in for
 * two shape checks. Schemastery is not an option because it exposes a callable
 * schema, not zod's `parse` contract.
 */
export interface ParseSchema<T> {
  parse(value: unknown): T
}

type Check = (value: unknown, path: string) => void
type Shape = Readonly<Record<string, Check>>

function invalid(path: string, expected: string): never {
  throw new TypeError(`hive projection ${path}: expected ${expected}`)
}

const number: Check = (value, path) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) invalid(path, 'a number')
}

const nonNegative: Check = (value, path) => {
  number(value, path)
  if ((value as number) < 0) invalid(path, 'a non-negative number')
}

const nonNegativeInt: Check = (value, path) => {
  nonNegative(value, path)
  if (!Number.isInteger(value)) invalid(path, 'an integer')
}

const positiveInt: Check = (value, path) => {
  nonNegativeInt(value, path)
  if ((value as number) <= 0) invalid(path, 'a positive integer')
}

const string: Check = (value, path) => {
  if (typeof value !== 'string') invalid(path, 'a string')
}

const boolean: Check = (value, path) => {
  if (typeof value !== 'boolean') invalid(path, 'a boolean')
}

const optional = (check: Check): Check => (value, path) => {
  if (value !== undefined) check(value, path)
}

const oneOf = (...values: readonly string[]): Check => (value, path) => {
  if (typeof value !== 'string' || !values.includes(value)) invalid(path, `one of ${values.join(', ')}`)
}

const arrayOf = (check: Check): Check => (value, path) => {
  if (!Array.isArray(value)) invalid(path, 'an array')
  value.forEach((item, index) => { check(item, `${path}[${index}]`) })
}

const recordOf = (check: Check): Check => (value, path) => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) invalid(path, 'an object')
  for (const [key, item] of Object.entries(value)) check(item, `${path}.${key}`)
}

function objectOf(shape: Shape): Check {
  return (value, path) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) invalid(path, 'an object')
    const record = value as Record<string, unknown>
    for (const [key, check] of Object.entries(shape)) check(record[key], `${path}.${key}`)
  }
}

function schemaOf<T>(shape: Shape): ParseSchema<T> {
  const check = objectOf(shape)
  return {
    parse(value: unknown): T {
      check(value, '$')
      return value as T
    },
  }
}

const hiveEventShape: Shape = {
  seq: nonNegativeInt,
  time: nonNegative,
  kind: string,
  tool: optional(string),
  target: optional(string),
  callId: optional(string),
  ok: optional(boolean),
  ms: optional(nonNegative),
  outTokens: optional(nonNegativeInt),
  inTokens: optional(nonNegativeInt),
  error: optional(string),
  reason: optional(string),
  enabled: optional(boolean),
  taskId: optional(string),
  subject: optional(string),
  status: optional(oneOf('pending', 'in_progress', 'completed')),
  ownerName: optional(string),
  blockedBy: optional(nonNegativeInt),
  ready: optional(boolean),
  childId: optional(string),
  name: optional(string),
  label: optional(string),
  role: optional(string),
  phase: optional(string),
  window: optional(positiveInt),
  pressureTokens: optional(nonNegativeInt),
  model: optional(string),
  reclaimed: optional(nonNegativeInt),
  pruned: optional(boolean),
  path: optional(string),
  fileOp: optional(oneOf('read', 'write')),
  text: optional(string),
}

const countsShape: Shape = {
  inTokens: nonNegativeInt,
  outTokens: nonNegativeInt,
  cacheReadTokens: nonNegativeInt,
  cacheWriteTokens: nonNegativeInt,
  reasoningTokens: nonNegativeInt,
  toolCalls: nonNegativeInt,
  toolErrors: nonNegativeInt,
  assistantMessages: nonNegativeInt,
  userMessages: nonNegativeInt,
  steps: nonNegativeInt,
  turns: nonNegativeInt,
  writeOps: nonNegativeInt,
  compactions: nonNegativeInt,
  reclaimedTokens: nonNegativeInt,
}

const openCallShape: Shape = {
  callId: string,
  time: nonNegative,
  tool: string,
  target: optional(string),
}

const fileShape: Shape = {
  path: string,
  name: string,
  reads: nonNegativeInt,
  writes: nonNegativeInt,
  lastAt: nonNegative,
}

const messageShape: Shape = {
  seq: nonNegativeInt,
  time: nonNegative,
  to: optional(string),
  text: optional(string),
}

const hiveEventCheck = objectOf(hiveEventShape)
const countsCheck = objectOf(countsShape)
const openCallCheck = objectOf(openCallShape)

const stateShape: Shape = {
  cut: nonNegativeInt,
  departure: optional(number),
  firstAt: optional(nonNegative),
  lastAt: optional(nonNegative),
  counts: countsCheck,
  inFlight: recordOf(openCallCheck),
  recent: arrayOf(hiveEventCheck),
  contextWindow: optional(positiveInt),
  pressureTokens: optional(nonNegativeInt),
  model: optional(string),
  files: arrayOf(objectOf(fileShape)),
  messages: arrayOf(objectOf(messageShape)),
}

const viewShape: Shape = {
  v: nonNegativeInt,
  cut: nonNegativeInt,
  departure: optional(number),
  firstAt: optional(nonNegative),
  lastAt: optional(nonNegative),
  counts: countsCheck,
  open: arrayOf(openCallCheck),
  recent: arrayOf(hiveEventCheck),
  contextWindow: optional(positiveInt),
  pressureTokens: optional(nonNegativeInt),
  model: optional(string),
  files: arrayOf(objectOf(fileShape)),
  messages: arrayOf(objectOf(messageShape)),
}

export const hiveStateSchema = schemaOf<HiveState>(stateShape)

export const hiveViewSchema = schemaOf<HiveView>(viewShape)

export function hiveViewOf(state: HiveState): HiveView {
  return {
    v: HIVE_VIEW_VERSION,
    cut: state.cut,
    ...(state.departure === undefined ? {} : { departure: state.departure }),
    ...(state.firstAt === undefined ? {} : { firstAt: state.firstAt }),
    ...(state.lastAt === undefined ? {} : { lastAt: state.lastAt }),
    counts: state.counts,
    open: Object.values(state.inFlight).sort((a, b) => a.time - b.time),
    recent: state.recent,
    ...(state.contextWindow === undefined ? {} : { contextWindow: state.contextWindow }),
    ...(state.pressureTokens === undefined ? {} : { pressureTokens: state.pressureTokens }),
    ...(state.model === undefined ? {} : { model: state.model }),
    files: state.files,
    messages: state.messages,
  }
}

export const hiveProjectionDefinition = {
  key: HIVE_PROJECTION_KEY,
  stateVersion: 2,
  stateSchema: hiveStateSchema,
  init: (_header: unknown, inheritedEventCount: unknown) => initialHiveState(inheritedEventCount),
  apply: applyHiveEvent,
  wire: {
    viewSchema: hiveViewSchema,
    view: hiveViewOf,
  },
} as const
