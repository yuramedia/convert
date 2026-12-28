# Astro 7 + React 19 — Static Site

This project uses **Astro 7** with **React 19 islands** and **Tailwind CSS v4**. Fully static output (`output: "static"`), deployed to GitHub Pages.

Read the relevant guides before writing any code:

- `node_modules/astro/dist/docs/` — Astro API reference
- `.mcp.json` — Astro Docs MCP server for live docs

Follow @.agents/ for project-specific rules.

## App scope

Fully client-side subtitle toolkit: ASS/SSA/SRT/TTML/DFXP (and spreadsheet) input with seven output modes — Normal SRT, Keep TS, Resample, CSV, Excel, YouTube Timed Text (YTT), and TTML/DFXP (TTML1, DFXP Basic, Netflix) — plus a `/qc/` quality-check page. Keep pure logic in `src/lib/` and heavy dependencies behind dynamic imports.

Tooling uses Bun 1.5's built-in `bun check`, `bun lint`, `bun fmt`, and `bun test`; CI uses `bun-version: latest` (do not pin).
