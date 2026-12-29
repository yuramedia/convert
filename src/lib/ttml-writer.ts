/**
 * TTML / DFXP Writer — SubtitleEdit TimedText10 / DfxpBasic / NetflixTimedText profiles.
 *
 * Emits valid TTML XML with proper escaping, clock/frames/seconds time expressions,
 * inline formatting as <span tts:*>, <br/> line breaks, <head> styles/regions,
 * xml:lang, and Netflix-specific <ttm:title> / region / <br/> conventions.
 */

import { type AssStyle, type AssTrack } from "./ass-parser"
import { tokenizeText, type AssTag } from "./ass-tags"
import { type TtmlExportOptions, type TtmlTimeFormat } from "./export-options"

export const TTML1_NS = "http://www.w3.org/ns/ttml"
export const TTML_TTP_NS = "http://www.w3.org/ns/ttml#parameter"
export const TTML_TTS_NS = "http://www.w3.org/ns/ttml#styling"
export const TTML_TTM_NS = "http://www.w3.org/ns/ttml#metadata"

const BUILTIN_REGIONS = [
    "bottomLeft",
    "bottomCenter",
    "bottomRight",
    "centerLeft",
    "centerCenter",
    "centerRight",
    "topLeft",
    "topCenter",
    "topRight"
]

export function escapeTtmlXml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;")
        .split("")
        .filter(ch => {
            const code = ch.charCodeAt(0)
            return code >= 32 || code === 9 || code === 10 || code === 13
        })
        .join("")
}

/** ASS `&HBBGGRR` → `#RRGGBB` for TTML tts:color. */
export function assColorToTtml(color: string | undefined): string | null {
    if (!color) return null
    const hex = color.replace(/^&H/i, "").replace(/&$/, "").trim()
    if (!/^[0-9a-f]{6,8}$/i.test(hex)) return null
    const rgb = hex.length === 8 ? hex.slice(2) : hex
    return `#${rgb.slice(4, 6)}${rgb.slice(2, 4)}${rgb.slice(0, 2)}`.toUpperCase()
}

export function formatTtmlTime(ms: number, format: TtmlTimeFormat, fps: number): string {
    const safe = Math.max(0, Math.round(ms))
    const h = Math.floor(safe / 3_600_000)
    const m = Math.floor((safe % 3_600_000) / 60_000)
    const s = Math.floor((safe % 60_000) / 1000)
    const rem = safe % 1000

    switch (format) {
        case "seconds":
            return `${(safe / 1000).toFixed(3)}s`
        case "frames": {
            const f = Math.min(Math.max(0, Math.round(fps)) - 1, Math.round((rem / 1000) * fps))
            return `${pad2(h)}:${pad2(m)}:${pad2(s)}:${pad2(f)}`
        }
        default:
            return `${pad2(h)}:${pad2(m)}:${pad2(s)}.${String(rem).padStart(3, "0")}`
    }
}

function pad2(n: number): string {
    return String(n).padStart(2, "0")
}

/** Emit ttp:frameRate (+ multiplier for NTSC fractional rates) for frames timebase. */
function frameRateAttributes(fps: number): string {
    if (Math.abs(fps - 23.976023976) < 0.01) return ' ttp:frameRate="24" ttp:frameRateMultiplier="1000 1001"'
    if (Math.abs(fps - 29.97002997) < 0.01) return ' ttp:frameRate="30" ttp:frameRateMultiplier="1000 1001"'
    if (Math.abs(fps - 59.94005994) < 0.01) return ' ttp:frameRate="60" ttp:frameRateMultiplier="1000 1001"'
    return ` ttp:frameRate="${Math.max(1, Math.round(fps))}"`
}

interface InlineStyle {
    bold: boolean
    italic: boolean
    underline: boolean
    strike: boolean
    color: string | null
}

const DEFAULT_INLINE_STYLE: InlineStyle = {
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    color: null
}

function styleAttrs(style: InlineStyle): string {
    let attrs = ""
    if (style.bold) attrs += ' tts:fontWeight="bold"'
    if (style.italic) attrs += ' tts:fontStyle="italic"'
    if (style.underline) attrs += ' tts:textDecoration="underline"'
    else if (style.strike) attrs += ' tts:textDecoration="line-through"'
    if (style.color) attrs += ` tts:color="${style.color}"`
    return attrs
}

function applyTag(style: InlineStyle, tag: AssTag): void {
    const name = tag.name.toLowerCase()
    const val = tag.value.trim()
    if (name === "b") {
        if (val === "0") style.bold = false
        else if (val === "1" || val === "" || parseInt(val, 10) >= 100) style.bold = true
    } else if (name === "i") {
        style.italic = val === "" || val === "1" || (val !== "0" && !Number.isNaN(parseInt(val, 10)))
    } else if (name === "u") {
        style.underline = val === "" || val === "1" || (val !== "0" && !Number.isNaN(parseInt(val, 10)))
    } else if (name === "s") {
        style.strike = val === "" || val === "1" || (val !== "0" && !Number.isNaN(parseInt(val, 10)))
    } else if (name === "c" || name === "1c") {
        style.color = val ? assColorToTtml(val) : null
    }
}

/** Convert ASS event text into TTML paragraph children (<span>, <br/>, escaped text). */
export function assTextToTtmlInner(text: string): { content: string; alignment: number | null } {
    const segments = tokenizeText(text)
    let alignment: number | null = null
    let style: InlineStyle = { ...DEFAULT_INLINE_STYLE }
    let openStyle: InlineStyle | null = null
    let buffer = ""
    let content = ""
    let inDrawing = false
    let seenVisible = false

    const flush = (): void => {
        if (!buffer) return
        const attrs = styleAttrs(openStyle ?? style)
        content += attrs ? `<span${attrs}>${escapeTtmlXml(buffer)}</span>` : escapeTtmlXml(buffer)
        buffer = ""
        openStyle = null
    }

    for (const seg of segments) {
        if (seg.type === "tags" && seg.tags) {
            for (const tag of seg.tags) {
                const name = tag.name.toLowerCase()
                if (name === "an" || name === "a") {
                    const val = parseInt(tag.value, 10)
                    if (val >= 1 && val <= 9) alignment = val
                } else if (name === "p") {
                    inDrawing = parseInt(tag.value, 10) > 0
                    flush()
                } else if (name === "r") {
                    flush()
                    openStyle = null
                    style = { ...DEFAULT_INLINE_STYLE }
                } else if (!inDrawing) {
                    applyTag(style, tag)
                }
            }
        } else if (seg.type === "text" && !inDrawing) {
            seenVisible = true
            // Style changed -> close previous run and open a new one
            if (openStyle && styleAttrs(openStyle) !== styleAttrs(style)) {
                flush()
            }
            openStyle = { ...style }

            const processed = seg.content
                .replace(/\\N/g, "\n")
                .replace(/\\n/g, "\n")
                .replace(/\\h/g, "\u00A0")
                .replace(/[{}]/g, "")

            const lines = processed.split("\n")
            for (let i = 0; i < lines.length; i++) {
                if (i > 0) {
                    flush()
                    content += "<br/>"
                }
                buffer += lines[i]
            }
        }
    }
    flush()

    if (!seenVisible) alignment = null
    return { content, alignment }
}

function emittedTtmlStyles(track: AssTrack): AssStyle[] {
    return track.styles.filter(style => !style.ttmlSynthetic).slice(0, 24)
}

function buildHead(track: AssTrack, options: TtmlExportOptions, title: string): string {
    const safeTitle = escapeTtmlXml(title || "Subtitles")

    if (options.profile === "netflix") {
        return `  <head>
    <metadata>
      <ttm:title>Netflix Subtitle${title ? ` for ${safeTitle}` : ""}</ttm:title>
    </metadata>
    <styling>
      <style xml:id="s1" tts:fontStyle="normal" tts:fontWeight="normal" tts:color="white" tts:fontFamily="Arial" tts:fontSize="100%"/>
    </styling>
    <layout>
      <region tts:extent="80% 40%" tts:origin="10% 10%" tts:displayAlign="before" tts:textAlign="center" xml:id="topCenter"/>
      <region tts:extent="80% 40%" tts:origin="10% 50%" tts:displayAlign="after" tts:textAlign="center" xml:id="bottomCenter"/>
    </layout>
  </head>`
    }

    if (options.profile === "dfxp-basic") {
        return `  <head>
    <metadata>
      <ttm:title>${safeTitle}.dfxp</ttm:title>
    </metadata>
    <styling>
      <style xml:id="basic" tts:textAlign="center"/>
    </styling>
  </head>`
    }

    // TTML 1.0 full profile
    const styleLines = options.includeStyling
        ? emittedTtmlStyles(track).map((style, i) => {
              // Preserve only explicitly defined TTML properties so an incomplete
              // style in a chain does not overwrite earlier styles with defaults.
              const raw = style._raw
              const defined = raw
                  ? Object.entries(raw)
                        .filter(([key]) => key.startsWith("tts:"))
                        .map(([key, value]) => ` ${key}="${escapeTtmlXml(value)}"`)
                        .join("")
                  : ""
              if (defined) return `      <style xml:id="s${i}"${defined}/>`
              const color = assColorToTtml(style.PrimaryColour) ?? "#FFFFFF"
              const fontWeight = style.Bold ? "bold" : "normal"
              const fontStyle = style.Italic ? "italic" : "normal"
              return `      <style xml:id="s${i}" tts:fontFamily="${escapeTtmlXml(style.FontName || "Arial")}" tts:fontWeight="${fontWeight}" tts:fontStyle="${fontStyle}" tts:color="${color}" tts:fontSize="${Math.round(style.FontSize || 48)}px"/>`
          })
        : ['      <style xml:id="s0" tts:color="#FFFFFF" tts:fontFamily="Arial" tts:fontSize="48px"/>']

    const regions = options.includeStyling
        ? BUILTIN_REGIONS.map(id => {
              const row = id.startsWith("top") ? "before" : id.startsWith("center") ? "center" : "after"
              const col = id.endsWith("Left") ? "start" : id.endsWith("Right") ? "end" : "center"
              const y = row === "before" ? "10%" : row === "center" ? "30%" : "50%"
              return `      <region xml:id="${id}" tts:extent="80% 40%" tts:origin="10% ${y}" tts:displayAlign="${row}" tts:textAlign="${col}"/>`
          })
        : []

    const layout = regions.length > 0 ? `    <layout>\n${regions.join("\n")}\n    </layout>\n` : ""
    return `  <head>
    <metadata>
      <ttm:title>${safeTitle}</ttm:title>
    </metadata>
    <styling>
${styleLines.join("\n")}
    </styling>
${layout}  </head>`
}

export function writeTtml(track: AssTrack, options: TtmlExportOptions, title: string = "Subtitles"): string {
    const timeFormat = options.timeFormat
    const fps = Math.max(0.001, options.fps || 23.976023976)
    const lang = escapeTtmlXml(options.language || "en")
    const ttpAttrs =
        options.profile === "ttml1" || timeFormat === "frames"
            ? ` xmlns:ttp="${TTML_TTP_NS}" ttp:timeBase="media"` +
              (timeFormat === "frames" ? frameRateAttributes(fps) : "")
            : ""
    const head = buildHead(track, options, title)
    const emittedStyles = emittedTtmlStyles(track)
    const styleXmlIds = new Map(emittedStyles.map((style, i) => [style.Name, `s${i}`]))
    const bodyStyleIds =
        track.ttmlBodyStyleIds !== undefined
            ? track.ttmlBodyStyleIds.map(id => styleXmlIds.get(id)).filter((id): id is string => !!id)
            : null
    const defaultBodyStyleId = styleXmlIds.get("Default") ?? (emittedStyles.length > 0 ? "s0" : undefined)
    const ttml1BodyStyle =
        bodyStyleIds !== null ? (bodyStyleIds.length > 0 ? bodyStyleIds.join(" ") : undefined) : defaultBodyStyleId
    const bodyStyle =
        options.profile === "netflix"
            ? ' style="s1" xml:id="d1"'
            : options.profile === "dfxp-basic"
              ? ' style="basic"'
              : options.includeStyling && ttml1BodyStyle
                ? ` style="${ttml1BodyStyle}"`
                : ""

    const lines: string[] = [
        '<?xml version="1.0" encoding="utf-8"?>',
        `<tt xmlns="${TTML1_NS}" xmlns:tts="${TTML_TTS_NS}" xmlns:ttm="${TTML_TTM_NS}"${ttpAttrs} xml:lang="${lang}">`,
        head,
        "  <body" + bodyStyle + ">",
        "    <div>"
    ]

    let index = 0
    for (const event of track.events) {
        if (event.type !== "Dialogue") continue
        const { content, alignment } = assTextToTtmlInner(event.Text)
        if (!content) continue

        const styleAlignmentRaw = track.styles.find(s => s.Name === event.Style)?.Alignment
        const styleAlignment =
            styleAlignmentRaw !== undefined && styleAlignmentRaw >= 1 && styleAlignmentRaw <= 9
                ? styleAlignmentRaw
                : null
        const effectiveAlignment = alignment ?? styleAlignment

        let region = ""
        if (options.profile === "netflix") {
            region =
                effectiveAlignment !== null && effectiveAlignment >= 7 && effectiveAlignment <= 9
                    ? ' region="topCenter"'
                    : ' region="bottomCenter"'
        } else if (options.profile === "ttml1" && options.includeStyling && effectiveAlignment !== null) {
            region = ` region="${BUILTIN_REGIONS[effectiveAlignment - 1]}"`
        }

        const styleChain =
            event.ttmlStyleIds && event.ttmlStyleIds.length > 0
                ? event.ttmlStyleIds
                : event.Style !== "Default"
                  ? [event.Style]
                  : []
        const styleXmlIdsForEvent =
            options.profile === "ttml1" && options.includeStyling
                ? styleChain.map(id => styleXmlIds.get(id)).filter((id): id is string => !!id)
                : []
        const styleAttr = styleXmlIdsForEvent.length > 0 ? ` style="${styleXmlIdsForEvent.join(" ")}"` : ""

        const id = options.profile === "dfxp-basic" ? "" : ` xml:id="p${++index}"`
        const begin = formatTtmlTime(event.Start, timeFormat, fps)
        const end = formatTtmlTime(event.End, timeFormat, fps)
        lines.push(`      <p${id} begin="${begin}" end="${end}"${styleAttr}${region}>${content}</p>`)
    }

    lines.push("    </div>", "  </body>", "</tt>")
    return lines.join("\n") + "\n"
}
