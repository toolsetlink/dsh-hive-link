/**
 * Public overview surface. The implementation is split by responsibility under
 * `./overview/`; this module stays the single import path for the host service
 * and the overview page so the split is invisible to callers.
 */
export type {
  HiveOverviewCompareRange,
  HiveOverviewDay,
  HiveOverviewDayPoint,
  HiveOverviewFileCount,
  HiveOverviewFileRank,
  HiveOverviewFilters,
  HiveOverviewHeatCell,
  HiveOverviewHeatMeta,
  HiveOverviewHive,
  HiveOverviewMonthPoint,
  HiveOverviewProject,
  HiveOverviewResult,
  HiveOverviewSession,
  HiveOverviewSessionHeader,
  HiveOverviewSnapshotMeta,
  HiveOverviewToolCount,
  HiveOverviewToolRank,
  HiveOverviewTopN,
  HiveOverviewTopNEntry,
  HiveOverviewTotals,
  OverviewRange,
} from './overview/types'
export { HONEY_PER_JAR, OVERVIEW_SCHEMA_VERSION } from './overview/types'
export { overviewDayKey, summarizeHiveSession } from './overview/summarize'
export {
  FILE_TOP_LIMIT,
  HEATMAP_WEEKS,
  HIVE_TOP_LIMIT,
  PROJECT_TOP_LIMIT,
  TOOL_TOP_LIMIT,
  aggregateHiveOverview,
  normalizeOverviewRange,
} from './overview/aggregate'
