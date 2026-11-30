import type { FontSource, FontSourceDef } from '@/types'

import { fontsource } from './fontsource'
import { bunny, google } from './google'
import { pyyupsk } from './pyyupsk'

export const SOURCES: Record<FontSource, FontSourceDef> = { google, bunny, fontsource, pyyupsk }
