import type { Logger } from 'vite'

const c = {
  reset: '\x1b[0m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
}

export interface FontsReport {
  source: string
  downloaded: string[]
  local: string[]
  cached: string[]
}

const PREFIX = `${c.cyan}[vite-fonts]${c.reset}`

const names = (list: string[]) =>
  list.map((n) => `${c.bold}${n}${c.reset}`).join(`${c.dim}, ${c.reset}`)

export function logReport(logger: Logger, report: FontsReport): void {
  const lines: [string[], string][] = [
    [report.downloaded, `via ${report.source}`],
    [report.local, 'from local'],
    [report.cached, 'from cache'],
  ]
  for (const [list, origin] of lines) {
    if (list.length === 0) continue
    logger.info(`${PREFIX} ${c.green}✓${c.reset} ${names(list)} ${c.dim}${origin}${c.reset}`)
  }
}
