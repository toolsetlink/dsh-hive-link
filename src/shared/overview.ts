/**
 * Public overview surface. The implementation is split by responsibility under
 * `./overview/`; this module stays the single import path for the host service
 * and the overview page so the split is invisible to callers.
 */
export type {
  HiveOverviewDay,
  HiveOverviewDayPoint,
  HiveOverviewFileCount,
  HiveOverviewFileRank,
  HiveOverviewHeatCell,
  HiveOverviewHive,
  HiveOverviewMonthPoint,
  HiveOverviewProject,
  HiveOverviewResult,
  HiveOverviewSession,
  HiveOverviewSessionHeader,
  HiveOverviewSnapshotMeta,
  HiveOverviewToolCount,
  HiveOverviewToolRank,
  HiveOverviewTotals,
  OverviewRange,
} from './overview/types'
export { HONEY_PER_JAR } from './overview/types'
export { overviewDayKey, summarizeHiveSession } from './overview/summarize'
export { aggregateHiveOverview, normalizeOverviewRange } from './overview/aggregate'
