# Yuuume ASS Converter — Agent Skills

ASS/SSA/SRT/TTML/DFXP subtitle converter and quality-check tool. Fully client-side, zero server. Built with Astro 7, React 19 islands, Tailwind CSS v4, and Bun 1.5's built-in check/lint/fmt/test toolkit (CI uses `latest`, unpinned). Outputs SRT, ASS, CSV, XLSX, YTT, and TTML/DFXP (incl. Netflix Timed Text).

When working on this project, agents should consult:

- `setup-project.md`: Stack, commands, architecture, bundle discipline, and testing.
- `convert-ass.md`: Core ASS parsing rules, tag overrides, output modes, and QC behavior.
