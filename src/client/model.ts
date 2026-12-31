/**
 * Public model surface. The implementation is split by responsibility under
 * `./model/`; this module stays the single import path for the rest of the
 * client so the split is invisible to callers.
 */
export type { Broadcast, FamilyView, HiveAgentView, HivePhase, HiveTaskView, HiveTotals, SwarmSnapshot, Translate } from './model/types'
export {
  COMBO_WINDOW_MS,
  FRENZY_COMBO,
  JAR_CAPACITY,
  MAX_DISPLAY_TASKS,
  STALL_MS,
  TASK_PAGE_SIZE,
  TICKER_MAX,
} from './model/types'
export { treeTasksOf } from './model/tasks'
export { buildFamily } from './model/family'
export {
  activeComboOf,
  bestWorkerOf,
  emptyTotals,
  isFrenzy,
  isScoringKind,
  isStalled,
  jarStateOf,
  levelOf,
  maxSeqOf,
  replayKeyOf,
  taskSignature,
  toolNoteKeyOf,
  verbKeyOf,
} from './model/derive'
