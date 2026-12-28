# Convert ASS

## Core ASS Parsing Rules

- Follows `libass/ass.c` logic.
- Fields in `[V4+ Styles]` and `[Events]` are ordered by the preceding `Format:` line.
- The `Text` field in an event is ALWAYS the last field and consumes all remaining text (including commas).
- Timestamps: `H:MM:SS.CC` (CC is centiseconds).
- Colors: `&HAABBGGRR` (note: libass byteswaps these).

## Tag Overrides

- Tags are enclosed in `{...}` and prefixed with `\`.
- Unknown text inside `{}` (not starting with `\`) is ignored (useful for comments).
- Coordinate tags use parentheses: `\pos(x,y)`, `\move(x1,y1,x2,y2)`.
- `\N` is a hard line break, `\n` a soft break, and `\h` a hard space.
- Drawing modes (`\p1` and higher) contain vector commands rather than display text.

## Output Modes

1. **Normal SRT**: Converts basic tags (`\b`, `\i`, `\u`, `\s`) to HTML (`<b>`, etc.). Strips all other tags.
2. **Keep TS**: Preserves ALL override tags (e.g., `{\pos(10,10)\c&HFFFFFF&}`) verbatim into the SRT output. Ensures `{\anN}` is present. Intended for libass players (like mpv) that can render ASS tags from SRT.
3. **Resample TS**: Rescales all coordinate-based tags (`\pos`, `\clip`, `\fs`, `\bord`, margins) based on source vs target resolution (`PlayResX/Y`). Outputs `.ass` or `.srt`.
4. **CSV / Excel**: Exports dialogue lines as tabular rows with timecodes, duration, actor, style, layer, and text. Uses `formatTimecode` (`HH:MM:SS.mmm` or SMPTE `HH:MM:SS:FF`).
5. **YTT**: Converts styling, positioning, karaoke, and `\move` into YouTube Timed Text (SRV3) XML, modeled on [YTSubConverter](https://github.com/arcusmaximus/YTSubConverter).
6. **TTML / DFXP**: Parses `.dfxp`/`.ttml`/TTML `.xml` inputs (`ttml-parser.ts`) and writes TTML 1.0, DFXP Basic or Netflix Timed Text (`ttml-writer.ts`, `converters/ttml-export.ts`), following SubtitleEdit `TimedText10`/`DfxpBasic`/`NetflixTimedText`. Supports clock/frames/seconds/ms/ticks/offset times, `<head>` styles & regions, `<span>` styling, `<br/>`, XML entities and `ttm:agent`.

## Quality Check

`qc-engine.ts` applies SubtitleEdit-style rules to an `AssTrack` and returns detected issues plus a cloned, fixed track. Text edits are applied outside `{...}` blocks so override tags are preserved. Fixes are applied iteratively per line (re-evaluating after each fix) so multiple issues can be resolved safely; the QC page mirrors this when applying selective fixes.

## Other Conventions

- Keep parsing/writing logic in `src/lib/` — pure TypeScript, no React.
- Test files live next to source files, import from `"bun:test"`, and run with `bun test`.
- The app is fully client-side and statically exported; never add API routes or server-side processing.
