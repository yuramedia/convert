# Yuuume ASS Converter

A fully client-side, static subtitle toolkit for fansubbing workflows. Upload ASS/SSA/SRT/TTML/DFXP subtitles (or a spreadsheet), pick an output mode, adjust the options, and download the result — nothing is uploaded to a server.

## Features

- **Seven conversion modes**: Normal SRT, Keep TS, Resample, CSV, Excel (`.xlsx`), YouTube Timed Text (`.ytt`), and TTML/DFXP (incl. Netflix Timed Text preset).
- **Spreadsheet import**: `.csv`, `.tsv`, `.xlsx`, `.xls`, `.txt` with auto-detected column mapping and optional per-episode splitting.
- **Quality Check** page: SubtitleEdit-style rules with severity/category filters, selective auto-fixes, diff view, and fixed-file download.
- **Editable preview**: edit SRT timecodes/text or spreadsheet cells directly, then download the updated file.
- **Batch processing**: queue multiple files, download individually or as a combined Excel workbook.
- **PWA**: service worker, manifest, installable icons, and cache-busting per deploy.
- **High-quality standards**: strict TypeScript, Bun 1.5's built-in check/lint/fmt/test toolkit, and a comprehensive test suite.

## Getting Started

### Prerequisites

- **Bun 1.5+** — provides the built-in type checker, linter, formatter, and test runner. CI uses `bun-version: latest` (never pinned).
- Package manager: Bun (built-in), npm, yarn, or pnpm

### Installation

```bash
git clone https://github.com/yuramedia/convert
cd convert
bun install
# or: npm install / yarn install / pnpm install
```

### Development

```bash
bun run dev     # dev server at http://localhost:4321
bun run build   # static production build into dist/
bun start       # preview the production build
```

## Usage

1. **Upload files**: drag and drop `.ass`, `.ssa`, `.srt`, `.dfxp`, `.ttml`, TTML `.xml`, or spreadsheet files onto the dropzone.
2. **Map columns** (spreadsheets only): confirm the detected start/end/duration/text/actor/style/layer columns and whether the first row is a header. Multi-episode sheets are split automatically.
3. **Choose a mode** and adjust its options.
4. **Convert**, then review and optionally edit the output in the preview.
5. **Download** the converted file(s), or a combined Excel workbook when using the Excel mode.

## Conversion modes

| Mode      | Output            | Description                                                                                    |
| --------- | ----------------- | ---------------------------------------------------------------------------------------------- |
| Normal    | `.srt`            | Strips override tags; maps `\b`, `\i`, `\u`, `\s` to HTML.                                     |
| Keep TS   | `.srt`            | Preserves all ASS override tags verbatim for libass players (mpv/VLC), with `{\anN}` handling. |
| Resample  | `.ass` / `.srt`   | Rescales coordinates, sizes, margins, drawings, and rotations from source to target `PlayRes`. |
| CSV       | `.csv`            | Tabular export with configurable columns and timecode format.                                  |
| Excel     | `.xlsx`           | Styled workbook export; supports combined multi-episode sheets.                                |
| YTT       | `.ytt`            | YouTube Timed Text (SRV3) XML with styling, positioning, karaoke, and YouTube workarounds.     |
| TTML/DFXP | `.ttml` / `.dfxp` | W3C Timed Text XML with TTML1, DFXP Basic and Netflix Timed Text profiles.                     |

### Normal SRT

Converts basic ASS tags to HTML (`<b>`, `<i>`, `<u>`, `<s>`) and strips the rest. Handles `\N`/`\n`/`\h`, sign/typesetting detection (`stripSigns`, `uppercaseSigns`, `mergeSignLines`), alignment injection (`{\anN}`), and frame-gap / de-frame-gap timing adjustments. A YouTube-oriented preset is available.

### Keep TS

Keeps every `{}` override block exactly as authored, ensures an alignment tag is present, and orders signs before dialogue inside overlapping groups so dialogue renders on top in libass-based players.

### Resample TS

Scales `\pos`, `\move`, `\org`, `\clip`, `\iclip`, `\fs`, `\bord`, `\shad`, margins, drawings, and — when the aspect ratio changes — rotations and `\fscx`. Uses each file's own `PlayResX/Y` when available, which makes mixed batch resampling safe. Outputs `.ass` or `.srt`.

### CSV / Excel

Exports No., Timecode In/Out, Duration, Name, Style, Layer, and Subtitle columns. Supports standard (`HH:MM:SS.mmm`) or SMPTE (`HH:MM:SS:FF`) timecodes with an FPS preset, optional HTML mapping, and sign stripping. Excel output includes styled headers, merged title rows, and safe sheet names.

### YTT (YouTube subtitles)

Generates `<timedtext format="3">` XML modeled on [YTSubConverter](https://github.com/arcusmaximus/YTSubConverter): bold/italic/underline, colors and transparency, background box, glow/shadow, font family and size mapping, alignment/`\pos`, frame-stepped `\move` snapshots, and karaoke `\k` spans. Also applies YouTube workarounds (off-white `#FEFEFE`, opacity capped at 254, dummy id=0 entries, zero-width space, dark-text overlay, italic prefetch).

### TTML / DFXP (incl. Netflix)

Import `.dfxp`, `.ttml`, and TTML `.xml` files (TTML1 `http://www.w3.org/ns/ttml` and legacy DFXP `ttaf1` namespaces) and export in three SubtitleEdit-compatible profiles:

- **TTML 1.0**: `<head>` metadata, `<styling>` from ASS styles, 9 built-in regions, clock/frames/seconds timecodes.
- **DFXP Basic**: SubtitleEdit `DfxpBasic` structure (`<style xml:id="basic">`, `<body style="basic">`).
- **Netflix Timed Text**: forces `.dfxp` + `HH:MM:SS.mmm` clock times, `<ttm:title>Netflix Subtitle…</ttm:title>`, `s1` style, `topCenter`/`bottomCenter` regions, `<br/>` line breaks and inline `tts:*` spans.

Supported TTML subset: `begin`/`end`/`dur` (clock-time, frames with `ttp:frameRate`/`frameRateMultiplier`, seconds, milliseconds, ticks, offset-time), `<br/>`, XML entities, `<span>` styling inherited from `<head><styling>` (`fontStyle`, `fontWeight`, `textDecoration`, `color`, `fontFamily`, `fontSize`), `<head><layout>` regions (built-in and `displayAlign`/`textAlign` custom regions mapped to `{\anN}`), and `ttm:agent` speaker metadata. Unsupported layout/styling is ignored predictably; the XML root is checked before parsing.

## Quality Check

Open **Quality Check** in the app header to load an `.ass`, `.ssa`, `.srt`, `.dfxp`, or `.ttml` file. The engine follows SubtitleEdit's default rule set across text, punctuation, timing, formatting, and casing. Issues can be filtered by severity/category, fixes can be excluded individually, diffs can be shown, and the result is downloaded as `_fixed.ass`, `_fixed.srt`, `_fixed.ttml`, or `_fixed.dfxp`.

## Project structure

```
src/
├── pages/                  # Astro routes: index, about, qc, 404
├── layouts/                # BaseLayout.astro (metadata, PWA, service worker)
├── styles/                 # globals.css (Tailwind v4 + shadcn theme)
├── components/             # React islands
│   ├── home-page.tsx       # Upload → convert → preview → download orchestration
│   ├── qc-page.tsx         # Quality Check island
│   ├── file-dropzone.tsx   # File queue + spreadsheet mapping entry
│   ├── mode-selector.tsx   # Seven conversion modes
│   ├── options-panel.tsx   # Per-mode settings
│   ├── output-preview.tsx  # Editable SRT/XLSX preview + downloads
│   ├── column-mapper.tsx   # Spreadsheet column mapping
│   └── ui/                 # shadcn/ui primitives
└── lib/                    # Pure conversion logic (no React)
    ├── ass-parser.ts       # ASS/SSA parser (libass conventions)
    ├── ass-tags.ts         # Override tag tokenizer
    ├── ass-writer.ts       # ASS writer for resample output
    ├── srt-parser.ts       # SRT parser / HTML → ASS tags
    ├── srt-writer.ts       # SRT formatter, dedupe, reindex
    ├── qc-engine.ts        # QC rule runner and auto-fixes
    ├── qc-rules.ts         # Rule catalog and defaults
    ├── spreadsheet-parser.ts # XLSX/CSV → AssTrack, episode detection
    ├── export-options.ts   # Shared option types/defaults and presets
    ├── timecode.ts         # Time / SMPTE formatting
    ├── ytt-writer.ts       # YTT XML serializer
    ├── ttml-parser.ts      # TTML/DFXP XML parser (SubtitleEdit subset)
    ├── ttml-writer.ts      # TTML1 / DFXP Basic / Netflix writer
    ├── fixtures/           # TTML/DFXP round-trip fixtures
    ├── move-animation.ts   # Frame-stepped \move expansion
    ├── utils.ts            # Small pure helpers
    └── converters/         # One module per output format
        ├── normal-srt.ts
        ├── keep-ts.ts
        ├── resample-ts.ts
        ├── csv-export.ts
        ├── xlsx-export.ts
        ├── ytt-export.ts
        └── ttml-export.ts
```

Pure TypeScript lives in `src/lib/`; React components only handle UI. Heavy modules (XLSX, YTT, TTML/DFXP + `@xmldom/xmldom`, spreadsheet parsing, QC engine) are dynamically imported at point-of-use to keep the initial bundle small.

## Available scripts

| Script                | Command                 | Purpose                                    |
| --------------------- | ----------------------- | ------------------------------------------ |
| `bun run dev`         | `astro dev`             | Development server                         |
| `bun run build`       | `astro build`           | Static production build                    |
| `bun start`           | `astro preview`         | Preview the build                          |
| `bun run lint`        | `bun lint --no-script`  | Built-in linter (reads `.oxlintrc.json`)   |
| `bun run lint:eslint` | `eslint`                | Secondary ESLint pass                      |
| `bun run typecheck`   | `bun check --no-script` | Built-in TypeScript type checker           |
| `bun run format`      | `bun fmt .`             | Built-in formatter (reads `.oxfmtrc.json`) |
| `bun run test`        | `bun test`              | Built-in Vitest-compatible test runner     |

CI runs `lint`, `typecheck`, `test`, and `build` on Bun `latest` (unpinned). All checks must pass before a PR can be merged.

## Technologies

- **Astro 7** — static generation with file-based routing and islands
- **React 19** — interactive components (`client:load`)
- **TypeScript** — strict mode
- **Tailwind CSS v4** + **shadcn/ui** + **lucide-react** — styling and UI
- **Bun 1.5 toolkit** — built-in `bun check`, `bun lint`, `bun fmt`, and `bun test` (Vitest-compatible; tests import from `bun:test`)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Contributions — bug fixes, new formats, test coverage, and documentation — are welcome.

## License

MIT — see [LICENSE](LICENSE).

## Acknowledgments

- Built with [Astro](https://astro.build/) and [React](https://react.dev/)
- UI components from [shadcn/ui](https://ui.shadcn.com/)
- Icons from [Lucide](https://lucide.dev/)
- ASS parsing follows [libass](https://github.com/libass/libass) conventions
- YTT output modeled on [YTSubConverter](https://github.com/arcusmaximus/YTSubConverter)
