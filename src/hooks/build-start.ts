import { ensureFonts } from '@/cache/manager'
import { generateDts } from '@/dts/generate'
import { stateNotInitializedError } from '@/errors/messages'
import { logReport } from '@/logger'
import { extractMetrics } from '@/metrics/extract'

import type { PluginState } from './state'

export async function handleBuildStart(state: PluginState): Promise<Error | null> {
  const { config, cacheDir, root } = state
  if (!cacheDir || !root) return stateNotInitializedError()

  const [err, result] = await ensureFonts(config.families, config.source, cacheDir)
  if (err) return err
  if (state.logger) logReport(state.logger, result.report)

  state.filesMap = result.files
  await Promise.all(
    config.families.map(async (family) => {
      const metrics = await extractMetrics(result.files[family.key] ?? [], cacheDir)
      if (metrics) state.metricsMap[family.key] = metrics
    }),
  )

  return generateDts(config.families, root)
}
