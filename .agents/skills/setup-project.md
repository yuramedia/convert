# Setup Project

## Stack

- Astro 7 (static output, file-based routing)
- React 19 (as Astro islands via `@astrojs/react`)
- TailwindCSS v4 with shadcn/ui primitives
- TypeScript strict, Bun runtime
- Vitest for tests; oxlint/oxfmt for lint and formatting

## Commands

- Dev Server: `bun run dev`
- Build: `bun run build`
- Preview: `bun start`
- Test: `bun run test` (vitest)
- Type check: `bunx tsc --noEmit`
- Lint: `bun run lint` (oxlint), `bun run lint:eslint` (secondary)
- Format: `bun run format` (oxfmt)

## Architecture

- **Fully client-side**: There are no API routes or backend components. All parsing, conversion, and QC happens in the browser to reduce latency and server costs.
- **Static output**: `astro.config.mjs` sets `output: "static"`. No server-side rendering or API routes.
- **React islands**: Interactive components use `client:load` in `.astro` page wrappers (`/`, `/about/`, `/qc/`). Pure TS/JS stays in `src/lib/`.
- **Routes**: Main converter at `/`, quality check at `/qc/`, about at `/about/`, plus a custom 404.
- **Conversion modes**: Normal SRT, Keep TS, Resample TS, CSV, Excel (XLSX), and YouTube Timed Text (YTT). Inputs can be subtitle files (`.ass/.ssa/.srt`) or spreadsheets (`.csv/.tsv/.xlsx/.xls/.txt`) with column mapping.
- **Bundle discipline**: Heavy modules (`xlsx-js-style`, spreadsheet parser, QC engine, YTT pipeline) are dynamically imported at point-of-use. Shared defaults and types live in dependency-free modules (`export-options.ts`, `qc-rules.ts`).
- **Converted output format**: `QueuedFile.outputFormat` is captured at conversion time and drives preview/download extensions — never derive it from the currently selected mode.
- **GitHub Pages deployment**: The CI/CD pipeline builds and deploys to GitHub Pages via `.github/workflows/deploy.yml`. Build output goes to `dist/`.
- **Vercel deployment**: `vercel.json` includes security headers for Vercel hosting as an alternative.
- **PWA**: `public/sw.js`, `manifest.json`, and icons are shipped with the static build; the build ID is injected for cache busting.

## Testing

- Test runner: **Vitest** (`bun run test` / `vitest run`)
- All test files are in `src/lib/**/*.test.ts`, colocated with their source files
- Tests import from `"vitest"` — do NOT use Bun's native test runner
- CI runs lint, type check, tests, and build on every pull request
