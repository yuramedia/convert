# Contributing to Yuuume ASS Converter

Contributions are welcome — bug fixes, new features, test coverage, and documentation improvements all appreciated.

## Getting started

```bash
git clone https://github.com/yuramedia/convert
cd convert
bun install
bun run dev
```

Open [http://localhost:4321](http://localhost:4321) to see the app.

## Development workflow

```bash
bun run dev         # start dev server
bun run test        # bun test (add --watch for watch mode)
bun run lint        # bun lint (built-in; reads .oxlintrc.json)
bun run lint:eslint # secondary ESLint pass
bun run typecheck   # bun check (built-in type checker)
bun run format      # bun fmt (built-in; reads .oxfmtrc.json)
bun run build       # verify the production build
```

All tests must pass, types must check, and the build must succeed before a PR can be merged. CI runs these automatically via `.github/workflows/ci.yml` using Bun `latest` (never pinned).

## Project structure

```
src/
├── pages/             # Astro routes (pages): /, /about/, /qc/, 404
├── layouts/           # Astro layout wrappers
├── styles/            # CSS styles (Tailwind v4)
├── components/        # React UI components (Astro islands)
│   └── ui/            # Primitive UI components (shadcn/ui based)
└── lib/               # Pure conversion logic (no React)
    ├── ass-parser.ts  # ASS/SSA file parser (follows libass conventions)
    ├── ass-tags.ts    # Override tag tokenizer
    ├── srt-writer.ts  # SRT output formatter
    ├── qc-engine.ts   # Subtitle quality-check runner and fixes
    ├── qc-rules.ts    # QC rule catalog and defaults
    ├── ytt-writer.ts  # YouTube Timed Text serializer
    ├── ttml-parser.ts # TTML/DFXP XML parser (@xmldom/xmldom)
    ├── ttml-writer.ts # TTML1 / DFXP Basic / Netflix serializer
    ├── fixtures/      # TTML/DFXP round-trip fixtures
    └── converters/    # One file per output format
        ├── normal-srt.ts
        ├── keep-ts.ts
        ├── resample-ts.ts
        ├── csv-export.ts
        ├── xlsx-export.ts
        ├── ytt-export.ts
        └── ttml-export.ts
```

## Conventions

- **Tests live next to source files**: `ass-parser.ts` → `ass-parser.test.ts`. Test files import from `"bun:test"` and run via `bun test` (Bun 1.5's Vitest-compatible runner — no separate Vitest dependency or config needed).
- **Parser follows libass**: See `.agents/skills/convert-ass.md` for detailed parsing rules. When in doubt, match libass behaviour.
- **No backend**: The app is fully client-side and statically exported. Do not add API routes or server actions.
- **TypeScript strict**: `tsconfig.json` has `"strict": true` and `"types": ["bun", "node"]`. All new code must be fully typed.
- **Formatter**: `bun fmt` is the built-in formatter (reads `.oxfmtrc.json`). Run `bun run format` before committing.
- **Lint**: `bun lint` is the built-in primary linter (reads `.oxlintrc.json`); `bun run lint:eslint` is a secondary pass. Both must pass.
- **Bun version**: CI and deploy workflows use `bun-version: latest` — do not pin a specific Bun version.
- **Bundle size**: Keep heavy dependencies (`xlsx-js-style`, YTT/spreadsheet/QC modules) behind dynamic imports at point-of-use; shared defaults/types belong in dependency-free modules such as `export-options.ts` and `qc-rules.ts`.
- **Output format**: Conversion results should carry the format that produced them (see `QueuedFile.outputFormat`) so changing the active mode cannot mislabel old output.

## Submitting a pull request

1. Fork the repo (or use a feature branch if you have write access) and branch from `main`.
2. Make your changes and add or update tests where relevant.
3. Run `bun run test`, `bun run typecheck`, `bun run lint`, `bun run lint:eslint`, and `bun run build` — all must pass.
4. Open a PR with a clear description of what changed and why. Use `Closes #N` to link issues.

## Reporting issues

Open a GitHub issue with steps to reproduce, the input file (if relevant), and the expected vs actual output.
