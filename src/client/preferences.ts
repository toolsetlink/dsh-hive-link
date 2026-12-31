import { DEFAULT_REPLAY_SPEED, getHiveSettings, hiveConfigAttached, setHiveSetting } from './config'
import { readLocal, writeLocal } from './utils'

export const HIVE_REPLAY_SPEED_KEY = 'dsh-hive.replaySpeed'

export const REPLAY_SPEEDS = [0.5, 1, 2, 4, 8, 16] as const

export { DEFAULT_REPLAY_SPEED }

/** Collapse any value onto the replay speed enum; everything else means 1×. */
export function normalizeReplaySpeed(value: unknown): number {
  return typeof value === 'number' && (REPLAY_SPEEDS as readonly number[]).includes(value) ? value : DEFAULT_REPLAY_SPEED
}

/**
 * Default replay speed. DSH config wins when the host serves a config form;
 * otherwise the local mirror (0.6.x behaviour) is used.
 */
export function getReplaySpeed(): number {
  if (hiveConfigAttached()) return normalizeReplaySpeed(getHiveSettings().replaySpeed)
  return normalizeReplaySpeed(Number(readLocal(HIVE_REPLAY_SPEED_KEY)))
}

/** Persist the default speed: DSH config when writable, local mirror always. */
export async function setReplaySpeed(next: number): Promise<boolean> {
  if (!(REPLAY_SPEEDS as readonly number[]).includes(next)) return false
  writeLocal(HIVE_REPLAY_SPEED_KEY, String(next))
  return setHiveSetting('replaySpeed', next)
}
