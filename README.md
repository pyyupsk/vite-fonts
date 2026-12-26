# @pyyupsk/vite-fonts

[![npm](https://img.shields.io/npm/v/@pyyupsk/vite-fonts)](https://www.npmjs.com/package/@pyyupsk/vite-fonts)
[![CI](https://github.com/pyyupsk/vite-fonts/actions/workflows/ci.yml/badge.svg)](https://github.com/pyyupsk/vite-fonts/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/pyyupsk/vite-fonts)](https://github.com/pyyupsk/vite-fonts/blob/main/LICENSE)

A Vite plugin that downloads and self-hosts web fonts at build time.

[📦 Examples](https://github.com/pyyupsk/vite-fonts/tree/main/examples) · [📝 Changelog](https://github.com/pyyupsk/vite-fonts/blob/main/CHANGELOG.md) · [🐛 Issues](https://github.com/pyyupsk/vite-fonts/issues)

## Features

- 🏠 Serves the fonts from your own site, so visitors never call a font CDN
- 🔤 Google Fonts, Bunny Fonts, Fontsource, [fonts.fasu.dev](https://fonts.fasu.dev) and local files
- ⚡ Adds the stylesheet and preload links to your HTML
- 🚀 Astro integration for dev, static builds and SSR, with preloads that each page can choose
- 📐 Optional fallback fonts with matching metrics, so text moves less when the font loads
- 🎨 One CSS variable for each family, ready for Tailwind CSS v4
- 💾 Downloads a font once, then builds from the cache

## Install

You need Vite 5 or later. The Astro integration needs Astro 3.5 or later.

```sh
bun add -D @pyyupsk/vite-fonts
```

## Usage

### Vite

```ts
// vite.config.ts
import { fonts } from '@pyyupsk/vite-fonts'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [fonts('Inter')],
})
```

Then use the CSS variable:

```css
body {
  font-family: var(--font-inter);
}
```

### Astro

```ts
// astro.config.ts
import { fonts } from '@pyyupsk/vite-fonts/astro'
import { defineConfig } from 'astro/config'

export default defineConfig({
  integrations: [fonts('Inter')],
})
```

Every page preloads the fonts that the `preload` option selects. If a page needs a different set, choose it in the page or its layout:

```astro
---
import { preloads } from '@pyyupsk/fonts/meta'

Astro.locals.fontPreloads = preloads.filter((p) => p.subset === 'latin')
---
```

Use `[]` to preload nothing. If a page already has its own preload link for one of these fonts, the integration does not add more, unless the page sets `fontPreloads`.

### Other SSR frameworks

TanStack Start, React Router and SvelteKit render HTML at request time, so the plugin cannot add links to it. Add them in your document head. For example, in TanStack Start:

```tsx
// src/routes/__root.tsx
import '@pyyupsk/fonts'
import { preloads } from '@pyyupsk/fonts/meta'
import { createRootRoute } from '@tanstack/react-router'

export const Route = createRootRoute({
  head: () => ({
    links: preloads.map((p) => ({
      rel: 'preload',
      as: 'font',
      crossOrigin: 'anonymous',
      href: p.href,
      type: p.type,
    })),
  }),
})
```

### Tailwind CSS v4

If you name a family `sans`, `serif` or `mono`, the `font-sans`, `font-serif` and `font-mono` classes use it. For any other name, add the variable to your theme:

```css
@import 'tailwindcss';

@theme inline {
  --font-brand: var(--font-brand);
}
```

Now `font-brand` works too.

## Configuration

Pass one name, a list of names or an object:

```ts
fonts('Inter')
fonts(['Inter', 'JetBrains Mono:variable']) // :variable downloads the variable font
fonts({
  source: 'google',
  display: 'swap',
  families: {
    sans: {
      family: 'Inter',
      weights: [400, 700],
      styles: ['normal', 'italic'],
      fallback: ['system-ui'],
      adjustFontFallback: true,
    },
    mono: { family: 'JetBrains Mono', weights: ['variable'] },
    brand: {
      family: 'Satoshi',
      local: [{ path: './fonts/Satoshi.woff2', weight: '300 900' }],
    },
  },
})
```

The key of each family names its CSS variable, so `sans` becomes `--font-sans`.

### Options

| Option     | Default     | Description                                                                           |
| ---------- | ----------- | ------------------------------------------------------------------------------------- |
| `families` | required    | A list of names, or an object with one entry for each family                          |
| `source`   | `'google'`  | `'google'`, `'bunny'`, `'fontsource'` or `'pyyupsk'` (fonts.fasu.dev)                 |
| `inject`   | `'auto'`    | `'auto'` adds the links to your HTML. `'manual'` and `false` leave your HTML as it is |
| `preload`  | `true`      | `true`, `false` or a list of family names to preload. A family can set its own        |
| `subsets`  | `['latin']` | Subsets for every family. A family can set its own                                    |
| `display`  | `'swap'`    | `font-display` for every family. A family can set its own                             |

### Family options

| Option               | Default           | Description                                                                                                  |
| -------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------ |
| `family`             | required          | Font name                                                                                                    |
| `weights`            | `[400, 500, 700]` | Weights to download, or `['variable']`                                                                       |
| `styles`             | `['normal']`      | `'normal'`, `'italic'` or both                                                                               |
| `subsets`            | `['latin']`       | Subsets to download, such as `'thai'`                                                                        |
| `display`            | `'swap'`          | `font-display` value                                                                                         |
| `axes`               | `[]`              | Variable font axes other than `wght`                                                                         |
| `variable`           | from the key      | CSS variable name, such as `--font-sans`                                                                     |
| `fallback`           | `[]`              | Fonts to try next. The generic family, such as `sans-serif`, always comes last                               |
| `adjustFontFallback` | `false`           | `true` adds a fallback with matching metrics. Or name one: `'Arial'`, `'Times New Roman'` or `'Courier New'` |
| `preload`            | `true`            | `true` preloads weight 400 of each subset, or its first file. A list preloads those weights                  |
| `local`              | `[]`              | Your own woff2 files, in place of a download. Paths start at the folder where you run Vite                   |

## Virtual modules

| Import                | What you get                                                             |
| --------------------- | ------------------------------------------------------------------------ |
| `@pyyupsk/fonts`      | The CSS. Import it yourself when you use `inject: 'manual'`              |
| `@pyyupsk/fonts?url`  | The URL of `fonts.css`                                                   |
| `@pyyupsk/fonts/meta` | `fonts`, with the details of each family, and `preloads` for all of them |

```ts
import { fonts, preloads } from '@pyyupsk/fonts/meta'

fonts.sans.family // 'Inter'
fonts.sans.cssVar // 'var(--font-sans)'
fonts.sans.preloads // the preloads of this family only

preloads[0]
// {
//   href: '/assets/inter-400-normal-latin-<hash>.woff2',
//   type: 'font/woff2',
//   weights: [400],
//   subset: 'latin',
// }
```

`weights` is a list because several weights can share one file. A variable font has one range, such as `['100 900']`.

For types, add one of these lines to a `.d.ts` file in your project:

```ts
/// <reference types="@pyyupsk/vite-fonts/client" />
```

```ts
// Knows your family names, so fonts.snas is an error. Vite writes this file when it runs
/// <reference path="./node_modules/.vite-fonts/client.d.ts" />
```

The `path` starts at the folder of the `.d.ts` file.

## CLI

```sh
bunx vite-fonts list    # show the cached fonts
bunx vite-fonts clean   # remove them
```

Both commands look in `node_modules/.vite/fonts`, so they do not find the cache if you change `cacheDir` in Vite.

## Limits

- The first build needs a network connection. If the connection drops or the server has a temporary error (HTTP 408, 429 or 5xx), the plugin tries two more times. Any other error, such as a 404, stops the build at once
- `fontsource` has no variable fonts here. Use another source for them
- Astro 5 writes no `fonts.css` when no page has a client script, so the fonts do not load
- With Astro 4 and SSR, `fonts.css` lands in the server folder, so the fonts do not load

## Development

```sh
bun install
bun run test
bun run typecheck
bun run check
bun run build
```

See [CONTRIBUTING.md](https://github.com/pyyupsk/vite-fonts/blob/main/CONTRIBUTING.md) before you open a pull request.

## Why?

A `<link>` to Google Fonts makes the browser contact two more domains before it can show your font, and it shares each visitor's IP address with Google. You can host the files yourself, but then you write the `@font-face` rules, preload links and fallback metrics by hand. This plugin does that work from one line of configuration.

## License

[MIT](https://github.com/pyyupsk/vite-fonts/blob/main/LICENSE) License © 2026 [Pongsakorn Thipayanate](https://github.com/pyyupsk)
