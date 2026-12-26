# Changelog

## [0.5.1](https://github.com/pyyupsk/vite-fonts/compare/vite-fonts-v0.5.0...vite-fonts-v0.5.1) (2026-12-26)


### 🐛 Bug Fixes

* reuse identical fonts in Astro builds ([0362acd](https://github.com/pyyupsk/vite-fonts/commit/0362acdaab4e2649e819898d877c85bf812ed339))
* support Node 18 for Google and Bunny fonts ([b03bb5c](https://github.com/pyyupsk/vite-fonts/commit/b03bb5c9bf5124c8dc39052aba99308581cbff14))
* update fontkit to 3.1.1 ([a06b142](https://github.com/pyyupsk/vite-fonts/commit/a06b1426567ff6219335950c03b4e644385be803))
* write fonts.css for Astro 4 and 5 builds ([1682764](https://github.com/pyyupsk/vite-fonts/commit/168276438f1f278bb1a742666f8f472681304f33))

## [0.5.0](https://github.com/pyyupsk/vite-fonts/compare/vite-fonts-v0.4.2...vite-fonts-v0.5.0) (2026-12-26)

### ✨ Features

- add weights and subset to font preloads ([5e136b8](https://github.com/pyyupsk/vite-fonts/commit/5e136b882471f407be0a7e21ddb46f8cbf50f803))
- let Astro pages choose their font preloads ([777356d](https://github.com/pyyupsk/vite-fonts/commit/777356d4f34c429d5bfb6b0e154c396458c334c9))

### 🐛 Bug Fixes

- drop stale length headers from Astro pages ([f33a798](https://github.com/pyyupsk/vite-fonts/commit/f33a7980d5c632fab7e792c95d064bf905991e12))
- keep dev font links out of built HTML ([e99382b](https://github.com/pyyupsk/vite-fonts/commit/e99382b78e14c3e95dd01353818792fa0208a7d8))
- load font metadata in static Astro pages ([6edd5e2](https://github.com/pyyupsk/vite-fonts/commit/6edd5e243459a50b01caf05e8b649b12eca953f3))
- recognize woff2 fonts by their bytes ([0f3bcd7](https://github.com/pyyupsk/vite-fonts/commit/0f3bcd7e7ae4cd990f8a61486972eb6803f0ad74))
- retry failed font downloads ([16f1351](https://github.com/pyyupsk/vite-fonts/commit/16f1351a52fca93a5d5aa92633e51e52d40d9aa5))

### 📚 Documentation

- rewrite the README ([21ae032](https://github.com/pyyupsk/vite-fonts/commit/21ae0327827186921e5fac24c4eef0db500dd495))
- say which failed downloads are retried ([16f9a12](https://github.com/pyyupsk/vite-fonts/commit/16f9a12fc4f6eebe02b5f237fd40b67764563afc))

## [0.4.2](https://github.com/pyyupsk/vite-fonts/compare/vite-fonts-v0.4.1...vite-fonts-v0.4.2) (2026-11-30)

### 🐛 Bug Fixes

- accept TypeScript 6 by dropping the unused typescript peer dependency ([#25](https://github.com/pyyupsk/vite-fonts/issues/25)) ([9b8e030](https://github.com/pyyupsk/vite-fonts/commit/9b8e03043c19f40262c9208008e1e5235b130b93))
- apply vite base to font, preload and stylesheet URLs ([#29](https://github.com/pyyupsk/vite-fonts/issues/29)) ([d3e092a](https://github.com/pyyupsk/vite-fonts/commit/d3e092ad19cade0df34a1ce9268c49518f823d83)), closes [#28](https://github.com/pyyupsk/vite-fonts/issues/28)
- download a family again when a cached file is missing ([bb46e08](https://github.com/pyyupsk/vite-fonts/commit/bb46e085ede6a39bc7b22428d0afbaa9cab1e32a))
- end the fallback stack with the generic family of the font category, and only once ([#24](https://github.com/pyyupsk/vite-fonts/issues/24)) ([9b8e030](https://github.com/pyyupsk/vite-fonts/commit/9b8e03043c19f40262c9208008e1e5235b130b93))
- fail the build instead of writing a bare file name when a cached font file cannot be read ([bb46e08](https://github.com/pyyupsk/vite-fonts/commit/bb46e085ede6a39bc7b22428d0afbaa9cab1e32a))
- generated client.d.ts lists weights with commas so it compiles ([bb46e08](https://github.com/pyyupsk/vite-fonts/commit/bb46e085ede6a39bc7b22428d0afbaa9cab1e32a))
- inject 'manual' and false no longer add links to built HTML or through the Astro middleware ([bb46e08](https://github.com/pyyupsk/vite-fonts/commit/bb46e085ede6a39bc7b22428d0afbaa9cab1e32a))
- keep local files of families with the same file name apart in the cache ([bb46e08](https://github.com/pyyupsk/vite-fonts/commit/bb46e085ede6a39bc7b22428d0afbaa9cab1e32a))
- measure fallback metrics from the latin subset file ([9b8e030](https://github.com/pyyupsk/vite-fonts/commit/9b8e03043c19f40262c9208008e1e5235b130b93))
- measure the web font width the same way as the system fonts, so size-adjust matches ([#22](https://github.com/pyyupsk/vite-fonts/issues/22)) ([9b8e030](https://github.com/pyyupsk/vite-fonts/commit/9b8e03043c19f40262c9208008e1e5235b130b93))
- name the configured source in font errors ([bb46e08](https://github.com/pyyupsk/vite-fonts/commit/bb46e085ede6a39bc7b22428d0afbaa9cab1e32a))
- resolve @pyyupsk/fonts?url to the fonts.css URL ([#23](https://github.com/pyyupsk/vite-fonts/issues/23)) ([9b8e030](https://github.com/pyyupsk/vite-fonts/commit/9b8e03043c19f40262c9208008e1e5235b130b93))
- retry Bunny variable fonts with the weight range from metadata ([bb46e08](https://github.com/pyyupsk/vite-fonts/commit/bb46e085ede6a39bc7b22428d0afbaa9cab1e32a))
- return an error for failed body reads and unexpected source metadata ([bb46e08](https://github.com/pyyupsk/vite-fonts/commit/bb46e085ede6a39bc7b22428d0afbaa9cab1e32a))
- skip the fallback family when adjustFontFallback names an unknown font ([bb46e08](https://github.com/pyyupsk/vite-fonts/commit/bb46e085ede6a39bc7b22428d0afbaa9cab1e32a))
- take the serif and monospace category from Capsize data ([9b8e030](https://github.com/pyyupsk/vite-fonts/commit/9b8e03043c19f40262c9208008e1e5235b130b93))
- top-level preload list selects the families to preload ([bb46e08](https://github.com/pyyupsk/vite-fonts/commit/bb46e085ede6a39bc7b22428d0afbaa9cab1e32a))

### ♻️ Refactors

- untangle sources, cache, virtual modules and html injection ([bb46e08](https://github.com/pyyupsk/vite-fonts/commit/bb46e085ede6a39bc7b22428d0afbaa9cab1e32a))

## [0.4.1](https://github.com/pyyupsk/vite-fonts/compare/vite-fonts-v0.4.0...vite-fonts-v0.4.1) (2026-10-19)

### 🐛 Bug Fixes

- preload every subset and variable weight ranges ([#20](https://github.com/pyyupsk/vite-fonts/issues/20)) ([9d5ccef](https://github.com/pyyupsk/vite-fonts/commit/9d5ccef5467f1231910aad702214ca30923a4629))

## [0.4.0](https://github.com/pyyupsk/vite-fonts/compare/vite-fonts-v0.3.1...vite-fonts-v0.4.0) (2026-10-02)

### ✨ Features

- expose font preload URLs in @pyyupsk/fonts/meta for SSR ([#18](https://github.com/pyyupsk/vite-fonts/issues/18)) ([e048d5f](https://github.com/pyyupsk/vite-fonts/commit/e048d5fd1a7f8c4bbffe1505a85a674a21e188c0))

## [0.3.1](https://github.com/pyyupsk/vite-fonts/compare/vite-fonts-v0.3.0...vite-fonts-v0.3.1) (2026-09-29)

### 🐛 Bug Fixes

- bump astro to ^7.2.8 for security patches ([#14](https://github.com/pyyupsk/vite-fonts/issues/14)) ([01dd52d](https://github.com/pyyupsk/vite-fonts/commit/01dd52d5cb3df8f15155707a4f59e24de70d99bb))
- preload fonts in nested Astro static pages ([#12](https://github.com/pyyupsk/vite-fonts/issues/12)) ([1f0acf9](https://github.com/pyyupsk/vite-fonts/commit/1f0acf9a9edf1ba28355be24f1a4437549dc7d8e))

## [0.3.0](https://github.com/pyyupsk/vite-fonts/compare/vite-fonts-v0.2.0...vite-fonts-v0.3.0) (2026-06-24)

### ✨ Features

- add pyyupsk font source ([#9](https://github.com/pyyupsk/vite-fonts/issues/9)) ([5eaf290](https://github.com/pyyupsk/vite-fonts/commit/5eaf29088c9f62f8ce62b7ae77423802663dc999))

## [0.2.0](https://github.com/pyyupsk/vite-fonts/compare/vite-fonts-v0.1.1...vite-fonts-v0.2.0) (2026-06-17)

### ✨ Features

- add fontsource as a font source ([#6](https://github.com/pyyupsk/vite-fonts/issues/6)) ([73d2b9c](https://github.com/pyyupsk/vite-fonts/commit/73d2b9cc1c5916ddcb3bb670ceba5df3a1e5e38d))

### 🐛 Bug Fixes

- preserve variable font weight range and emit fonts.css to disk ([#8](https://github.com/pyyupsk/vite-fonts/issues/8)) ([965e185](https://github.com/pyyupsk/vite-fonts/commit/965e18538142ce1925429fa99bceee7fa73f7d64))

## [0.1.1](https://github.com/pyyupsk/vite-fonts/compare/vite-fonts-v0.1.0...vite-fonts-v0.1.1) (2026-06-15)

### 🐛 Bug Fixes

- add setup-node to resolve npm auth in publish job ([#2](https://github.com/pyyupsk/vite-fonts/issues/2)) ([f6f6781](https://github.com/pyyupsk/vite-fonts/commit/f6f67816ae9a1fcb2a36a0a9e24e4ce87d43548e))
- resolve variable fonts with non-standard wght axis minimum ([#5](https://github.com/pyyupsk/vite-fonts/issues/5)) ([6b06281](https://github.com/pyyupsk/vite-fonts/commit/6b0628152c1541b168bb861bd87c5466dd938055))

## 0.1.0 (2026-06-15)

### ✨ Features

- Vite plugin that downloads and self-hosts web fonts at build time
- Google Fonts support via CSS API v2 ([3f5479e](https://github.com/pyyupsk/vite-fonts/commit/3f5479eb3decf8798a16b89b40b16947c926c766))
- Bunny Fonts source support ([8ef5df8](https://github.com/pyyupsk/vite-fonts/commit/8ef5df8dcad775c158c9b8eefad488aa5e731f36))
- Virtual module `@pyyupsk/fonts` with full TypeScript declarations ([bf5a65d](https://github.com/pyyupsk/vite-fonts/commit/bf5a65d73ec1f5c18ebbbc6ad5135eca4c6f1b19))
- Font fallback metrics via `adjustFontFallback` to minimize layout shift ([a6b4378](https://github.com/pyyupsk/vite-fonts/commit/a6b43788f27f0c51719cf3f87bef77c01a3a0233))
- Manifest-based font cache with automatic invalidation ([135fde3](https://github.com/pyyupsk/vite-fonts/commit/135fde369f9ffd04280b129945537d62dc506c39))
- CLI (`vite-fonts clean/list`) ([9238930](https://github.com/pyyupsk/vite-fonts/commit/9238930613310292052864b9fd9fcb82ce037cfa))
- Astro SSR integration ([06fd52a](https://github.com/pyyupsk/vite-fonts/commit/06fd52a798a19eb237b6a6b76350ea81c053c972))
- Fuzzy font name suggestions in error messages ([80aecc1](https://github.com/pyyupsk/vite-fonts/commit/80aecc102e2aaad31126cfda04cdeee53677e6e8))
