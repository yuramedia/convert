/**
 * ASS Parser — follows libass (libass/ass.c) conventions
 *
 * References:
 * - libass/ass_types.h — ASS_Style, ASS_Event, ASS_Track structs
 * - libass/ass.c — string2timecode, process_style, process_event_tail
 * - Format line drives field ordering; Text is always last and consumes remaining
 */

// ─── Types (matching libass ASS_Track, ASS_Style, ASS_Event) ─────────────────

export interface ScriptInfo {
    Title: string
    ScriptType: string
    PlayResX: number
    PlayResY: number
    WrapStyle: number
    ScaledBorderAndShadow: boolean
    Timer: number
    YCbCrMatrix: string
    Kerning: boolean
    LayoutResX: number
    LayoutResY: number
    [key: string]: string | number | boolean
}

export interface AssStyle {
    Name: string
    FontName: string
    FontSize: number
    PrimaryColour: string
    SecondaryColour: string
    OutlineColour: string
    BackColour: string
    Bold: boolean
    Italic: boolean
    Underline: boolean
    StrikeOut: boolean
    ScaleX: number
    ScaleY: number
    Spacing: number
    Angle: number
    BorderStyle: number
    Outline: number
    Shadow: number
    Alignment: number
    MarginL: number
    MarginR: number
    MarginV: number
    Encoding: number
    Blur: number
    Justify: number
    /** Raw fields from file for lossless roundtrip */
    _raw: Record<string, string>
    /** Internal TTML default style synthesized for ASS compatibility; never emitted to TTML. */
    ttmlSynthetic?: boolean
}

export interface AssEvent {
    type: "Dialogue" | "Comment"
    Layer: number
    Start: number // milliseconds
    End: number // milliseconds
    Style: string
    Name: string
    MarginL: number
    MarginR: number
    MarginV: number
    Effect: string
    Text: string
    /** Internal TTML style chain (body -> div -> p) used for lossless TTML export; never written to ASS. */
    ttmlStyleIds?: string[]
}

export interface AssTrack {
    scriptInfo: ScriptInfo
    styles: AssStyle[]
    events: AssEvent[]
    styleFormat: string[]
    eventFormat: string[]
    trackType: "ASS" | "SSA" | "Unknown"
    /** Raw sections preserved for roundtrip (fonts, graphics, etc.) */
    rawSections: { name: string; lines: string[] }[]
    /** Internal TTML body-level style chain used for lossless TTML export; never written to ASS. */
    ttmlBodyStyleIds?: string[]
}

// ─── Default formats (from libass ass.c) ─────────────────────────────────────

const DEFAULT_ASS_STYLE_FORMAT =
    "Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding"

const DEFAULT_SSA_STYLE_FORMAT =
    "Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, TertiaryColour, BackColour, Bold, Italic, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, AlphaLevel, Encoding"

const DEFAULT_ASS_EVENT_FORMAT = "Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"

const DEFAULT_SSA_EVENT_FORMAT = "Marked, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"

// ─── Timestamp parsing (libass string2timecode) ──────────────────────────────

/**
 * Parse ASS timestamp `H:MM:SS.CC` → milliseconds
 * libass: tm = ((h * 60LL + m) * 60 + s) * 1000 + ms * 10LL
 * (the "ms" variable in libass is actually centiseconds)
 */
export function parseTimestamp(str: string): number {
    // libass string2timecode: sscanf("%d:%d:%d.%d") with flexible digit counts;
    // the fractional part is read as centiseconds (ms * 10).
    const match = str.trim().match(/^(-?)(\d+):(\d+):(\d+)\.(\d+)$/)
    if (!match) return 0
    const sign = match[1] === "-" ? -1 : 1
    const h = parseInt(match[2], 10)
    const m = parseInt(match[3], 10)
    const s = parseInt(match[4], 10)
    const cs = parseInt(match[5], 10)
    return sign * (((h * 60 + m) * 60 + s) * 1000 + cs * 10)
}

/**
 * Format milliseconds → ASS timestamp `H:MM:SS.CC`
 */
export function formatAssTimestamp(ms: number): string {
    const sign = ms < 0 ? "-" : ""
    // Work in integer centiseconds so rounding carries into seconds/minutes/hours
    const totalCs = Math.round(Math.abs(ms) / 10)
    const cs = totalCs % 100
    const totalSeconds = Math.floor(totalCs / 100)
    const s = totalSeconds % 60
    const totalMinutes = Math.floor(totalSeconds / 60)
    const m = totalMinutes % 60
    const h = Math.floor(totalMinutes / 60)
    return `${sign}${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`
}

// ─── Header integer & color helpers (libass parse_int_header / set_style_alpha) ──

/**
 * libass parse_int_header: accepts decimal, &H... or 0x... (base 16),
 * reduced modulo 2^32 and returned as a signed int32.
 */
export function parseIntHeader(str: string): number {
    const s = str.trim()
    const hexMatch = s.match(/^(?:&h|0x)([0-9a-f]+)/i)
    if (hexMatch) {
        return (parseInt(hexMatch[1], 16) >>> 0) | 0
    }
    const decMatch = s.match(/^[-+]?\d+/)
    if (!decMatch) return 0
    return (parseInt(decMatch[0], 10) >>> 0) | 0
}

/** Replace the alpha byte of an ASS `&HAABBGGRR` color string. */
function setColorAlpha(color: string, alpha: number): string {
    const clamped = Math.max(0, Math.min(255, alpha))
    const hex = color.replace(/^&H/i, "").replace(/&$/, "").padStart(8, "0")
    return `&H${clamped.toString(16).toUpperCase().padStart(2, "0")}${hex.slice(2, 8).toUpperCase()}`
}

/** libass next_token: leading spaces are skipped, trailing spaces preserved. */
function stripLeadingSpaces(str: string): string {
    return str.replace(/^[ \t]+/, "")
}

// ─── Parse bool (libass parse_bool) ──────────────────────────────────────────

function parseBool(str: string): boolean {
    const s = stripLeadingSpaces(str).toLowerCase()
    return s.startsWith("yes") || parseIntHeader(s) > 0
}

// ─── Parse Format line ───────────────────────────────────────────────────────

function parseFormatLine(line: string): string[] {
    // Strip "Format:" prefix
    const content = line.replace(/^Format:\s*/i, "")
    return content.split(",").map(f => f.trim())
}

// ─── SSA alignment → numpad alignment (libass numpad2align) ──────────────────

function ssaAlignmentToNumpad(alignment: number): number {
    // SSA uses different alignment values than ASS numpad
    // SSA: 1-3 = bottom, 5-7 = top, 9-11 = middle
    // ASS numpad: 1-3 = bottom, 4-6 = middle, 7-9 = top
    if (alignment >= 1 && alignment <= 3) return alignment // bottom
    if (alignment >= 5 && alignment <= 7) return alignment + 2 // top: 5→7, 6→8, 7→9
    if (alignment >= 9 && alignment <= 11) return alignment - 5 // middle: 9→4, 10→5, 11→6
    // VSFilter compat
    if (alignment === 8) return 3
    if (alignment === 4) return 11
    return alignment
}

// ─── Main Parser ─────────────────────────────────────────────────────────────

export function parseAss(content: string): AssTrack {
    // Handle BOM
    if (content.charCodeAt(0) === 0xfeff) {
        content = content.slice(1)
    }

    const lines = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n")

    const track: AssTrack = {
        scriptInfo: {
            Title: "",
            ScriptType: "v4.00+",
            PlayResX: 0,
            PlayResY: 0,
            WrapStyle: 0,
            ScaledBorderAndShadow: false,
            Timer: 100.0,
            YCbCrMatrix: "",
            Kerning: false,
            LayoutResX: 0,
            LayoutResY: 0
        },
        styles: [],
        events: [],
        styleFormat: [],
        eventFormat: [],
        trackType: "Unknown",
        rawSections: []
    }

    let currentSection = ""
    let currentRawSection: { name: string; lines: string[] } | null = null

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        const trimmed = line.trim()

        // Skip empty lines and comments (lines starting with ;)
        if (trimmed === "" || trimmed.startsWith(";")) {
            const currentLower = currentSection.toLowerCase()
            if (
                currentRawSection &&
                currentLower !== "[script info]" &&
                currentLower !== "[v4+ styles]" &&
                currentLower !== "[v4 styles]" &&
                currentLower !== "[events]"
            ) {
                currentRawSection.lines.push(line)
            }
            continue
        }

        // Section header detection
        if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
            const sectionName = trimmed
            currentSection = sectionName
            // libass matches section names case-insensitively (strncasecmp)
            const sectionLower = sectionName.toLowerCase()

            if (
                sectionLower === "[script info]" ||
                sectionLower === "[v4+ styles]" ||
                sectionLower === "[v4 styles]" ||
                sectionLower === "[events]"
            ) {
                if (sectionLower === "[v4+ styles]") track.trackType = "ASS"
                else if (sectionLower === "[v4 styles]") track.trackType = "SSA"
                currentRawSection = null
            } else {
                // Unknown section (Fonts, Graphics, Aegisub, etc.) — preserve raw
                currentRawSection = { name: sectionName, lines: [] }
                track.rawSections.push(currentRawSection)
            }
            continue
        }

        // Parse by section — preserve trailing spaces like libass 0.17.2
        // (leading spaces were already skipped by next_token)
        const lineContent = stripLeadingSpaces(line)
        const currentLower = currentSection.toLowerCase()
        switch (currentLower) {
            case "[script info]":
                parseScriptInfoLine(lineContent, track)
                break
            case "[v4+ styles]":
            case "[v4 styles]":
                parseStylesLine(lineContent, track)
                break
            case "[events]":
                parseEventsLine(lineContent, track)
                break
            default:
                if (currentRawSection) {
                    currentRawSection.lines.push(line)
                }
                break
        }
    }

    // Apply defaults if format lines were missing
    if (track.styleFormat.length === 0) {
        const defaultFmt = track.trackType === "SSA" ? DEFAULT_SSA_STYLE_FORMAT : DEFAULT_ASS_STYLE_FORMAT
        track.styleFormat = parseFormatLine("Format: " + defaultFmt)
    }
    if (track.eventFormat.length === 0) {
        const defaultFmt = track.trackType === "SSA" ? DEFAULT_SSA_EVENT_FORMAT : DEFAULT_ASS_EVENT_FORMAT
        track.eventFormat = parseFormatLine("Format: " + defaultFmt)
    }

    return track
}

// ─── Script Info parser ──────────────────────────────────────────────────────

function parseScriptInfoLine(line: string, track: AssTrack): void {
    const colonIdx = line.indexOf(":")
    if (colonIdx < 0) return

    const key = line.substring(0, colonIdx).trim()
    const value = stripLeadingSpaces(line.substring(colonIdx + 1))
    const keyLower = key.toLowerCase()

    switch (keyLower) {
        case "title":
            track.scriptInfo.Title = value
            break
        case "scripttype": {
            track.scriptInfo.ScriptType = value
            // VSFilter/libass compat: leading 'v' optional, trailing spaces ignored
            const typeMatch = value.trim().match(/^v?(4\.00)(\+)?$/i)
            if (typeMatch) track.trackType = typeMatch[2] ? "ASS" : "SSA"
            break
        }
        case "playresx":
            track.scriptInfo.PlayResX = Math.max(0, parseIntHeader(value))
            break
        case "playresy":
            track.scriptInfo.PlayResY = Math.max(0, parseIntHeader(value))
            break
        case "wrapstyle":
            track.scriptInfo.WrapStyle = Math.max(0, Math.min(3, parseIntHeader(value)))
            break
        case "scaledborderandshadow":
            track.scriptInfo.ScaledBorderAndShadow = parseBool(value)
            break
        case "timer":
            track.scriptInfo.Timer = parseFloat(value) || 100.0
            break
        case "ycbcr matrix":
            track.scriptInfo.YCbCrMatrix = value.replace(/\s+$/, "")
            break
        case "kerning":
            track.scriptInfo.Kerning = parseBool(value)
            break
        case "layoutresx":
            track.scriptInfo.LayoutResX = Math.max(0, parseIntHeader(value))
            break
        case "layoutresy":
            track.scriptInfo.LayoutResY = Math.max(0, parseIntHeader(value))
            break
        default:
            // Store unknown script info fields safely (prototype pollution guard)
            if (key !== "__proto__" && key !== "constructor" && key !== "prototype") {
                track.scriptInfo[key] = value
            }
            break
    }
}

// ─── Style parser ────────────────────────────────────────────────────────────

function parseStylesLine(line: string, track: AssTrack): void {
    if (line.toLowerCase().startsWith("format:")) {
        track.styleFormat = parseFormatLine(line)
        return
    }

    if (!line.toLowerCase().startsWith("style:")) return

    const content = line.substring(line.indexOf(":") + 1)
    // Resolve effective format BEFORE splitting (a Style line may precede its Format line)
    const format =
        track.styleFormat.length > 0
            ? track.styleFormat
            : parseFormatLine(
                  "Format: " + (track.trackType === "SSA" ? DEFAULT_SSA_STYLE_FORMAT : DEFAULT_ASS_STYLE_FORMAT)
              )
    const fields = splitFields(content, format.length)

    // Keep original-cased keys in _raw for lossless roundtrip, plus a lowercase
    // lookup for case-insensitive Format field names (libass ass_strcasecmp).
    const raw: Record<string, string> = {}
    const lookup: Record<string, string> = {}

    for (let i = 0; i < format.length && i < fields.length; i++) {
        raw[format[i]] = fields[i]
        lookup[format[i].toLowerCase()] = fields[i]
    }

    // Leading asterisks stripped from Name (libass STARREDSTRVAL); empty → Default
    let name = lookup["name"] || "Default"
    while (name.startsWith("*")) name = name.slice(1)
    if (!name) name = "Default"

    const alignment = parseIntHeader(lookup["alignment"] || "2")

    const style: AssStyle = {
        Name: name,
        FontName: lookup["fontname"] || "Arial",
        FontSize: parseFloat(lookup["fontsize"] || "48"),
        PrimaryColour: lookup["primarycolour"] || "&H00FFFFFF",
        SecondaryColour: lookup["secondarycolour"] || "&H000000FF",
        OutlineColour: lookup["outlinecolour"] || lookup["tertiarycolour"] || "&H00000000",
        BackColour: lookup["backcolour"] || "&H00000000",
        Bold: !!parseIntHeader(lookup["bold"] || "0"),
        Italic: !!parseIntHeader(lookup["italic"] || "0"),
        Underline: !!parseIntHeader(lookup["underline"] || "0"),
        StrikeOut: !!parseIntHeader(lookup["strikeout"] || "0"),
        ScaleX: Math.max(parseFloat(lookup["scalex"] || "100"), 0),
        ScaleY: Math.max(parseFloat(lookup["scaley"] || "100"), 0),
        Spacing: Math.max(parseFloat(lookup["spacing"] || "0"), 0),
        Angle: parseFloat(lookup["angle"] || "0"),
        BorderStyle: parseIntHeader(lookup["borderstyle"] || "1"),
        Outline: Math.max(parseFloat(lookup["outline"] || "2"), 0),
        Shadow: Math.max(parseFloat(lookup["shadow"] || "2"), 0),
        Alignment: track.trackType === "SSA" ? ssaAlignmentToNumpad(alignment) : alignment,
        MarginL: parseIntHeader(lookup["marginl"] || "10"),
        MarginR: parseIntHeader(lookup["marginr"] || "10"),
        MarginV: parseIntHeader(lookup["marginv"] || "10"),
        Encoding: parseIntHeader(lookup["encoding"] || "1"),
        Blur: parseFloat(lookup["blur"] || "0"),
        Justify: parseIntHeader(lookup["justify"] || "0"),
        _raw: raw
    }

    // SSA AlphaLevel: libass process_style applies it to Primary/Secondary/Outline
    // and forces BackColour alpha to 0x80 (VSFilter compatibility).
    if (lookup["alphalevel"] !== undefined) {
        const alphaLevel = parseIntHeader(lookup["alphalevel"])
        style.PrimaryColour = setColorAlpha(style.PrimaryColour, alphaLevel)
        style.SecondaryColour = setColorAlpha(style.SecondaryColour, alphaLevel)
        style.OutlineColour = setColorAlpha(style.OutlineColour, alphaLevel)
        style.BackColour = setColorAlpha(style.BackColour, 0x80)
    }

    track.styles.push(style)
}

// ─── Event parser ────────────────────────────────────────────────────────────

function parseEventsLine(line: string, track: AssTrack): void {
    if (line.toLowerCase().startsWith("format:")) {
        track.eventFormat = parseFormatLine(line)
        return
    }

    let eventType: "Dialogue" | "Comment"
    if (line.startsWith("Dialogue:")) {
        eventType = "Dialogue"
    } else if (line.startsWith("Comment:")) {
        eventType = "Comment"
    } else {
        return
    }

    const content = stripLeadingSpaces(line.substring(line.indexOf(":") + 1))
    const format =
        track.eventFormat.length > 0
            ? track.eventFormat
            : parseFormatLine(
                  "Format: " + (track.trackType === "SSA" ? DEFAULT_SSA_EVENT_FORMAT : DEFAULT_ASS_EVENT_FORMAT)
              )

    // Text is always the last field and consumes everything remaining (including commas)
    const textFieldIndex = format.findIndex(f => f.toLowerCase() === "text")
    if (textFieldIndex < 0) return // libass: format without Text cannot produce an event

    const fields = splitFieldsWithText(content, textFieldIndex)
    // libass 0.17.0: discard completely invalid/incomplete events
    if (fields.length <= textFieldIndex) return

    const lookup: Record<string, string> = {}
    for (let i = 0; i < format.length && i < fields.length; i++) {
        lookup[format[i].toLowerCase()] = fields[i]
    }

    const startMs = parseTimestamp(lookup["start"] || "0:00:00.00")
    const endMs = parseTimestamp(lookup["end"] || "0:00:00.00")

    // Trim trailing whitespace from Text (libass behavior) and unescape HTML entity artifacts
    let text = lookup["text"] || ""
    text = text.replace(/[\r\t ]+$/, "").replace(/&amp;/gi, "&")

    const event: AssEvent = {
        type: eventType,
        // SSA files use `Marked=0` (literal prefix); strip it before parsing (libass Marked= handling)
        Layer: parseLayerField(lookup["layer"], lookup["marked"]),
        Start: startMs,
        End: endMs,
        Style: lookup["style"] || "Default",
        Name: lookup["name"] || lookup["actor"] || "",
        MarginL: parseIntHeader(lookup["marginl"] || "0"),
        MarginR: parseIntHeader(lookup["marginr"] || "0"),
        MarginV: parseIntHeader(lookup["marginv"] || "0"),
        Effect: lookup["effect"] || "",
        Text: text
    }

    track.events.push(event)
}

// ─── Layer/Marked parsing (SSA Marked=N) ─────────────────────────────────────

function parseLayerField(layer: string | undefined, marked: string | undefined): number {
    const value = layer ?? marked ?? ""
    // SSA stores "Marked=0"; strip the prefix like libass does
    const normalized = value.replace(/^Marked=/i, "")
    return parseIntHeader(normalized)
}

// ─── Field splitting utilities ───────────────────────────────────────────────

/**
 * Split a comma-separated string into N fields
 */
function splitFields(str: string, maxFields: number): string[] {
    const fields: string[] = []
    let start = 0

    for (let i = 0; i < maxFields - 1; i++) {
        const commaIdx = str.indexOf(",", start)
        if (commaIdx < 0) {
            fields.push(stripLeadingSpaces(str.substring(start)))
            start = str.length
            break
        }
        fields.push(stripLeadingSpaces(str.substring(start, commaIdx)))
        start = commaIdx + 1
    }

    // Last field gets everything remaining; trailing spaces are preserved (libass 0.17.2)
    if (start < str.length) {
        fields.push(stripLeadingSpaces(str.substring(start)))
    }

    return fields
}

/**
 * Split fields where Text (last field) consumes everything after N commas
 */
function splitFieldsWithText(str: string, numFieldsBeforeText: number): string[] {
    const fields: string[] = []
    let start = 0

    for (let i = 0; i < numFieldsBeforeText; i++) {
        const commaIdx = str.indexOf(",", start)
        if (commaIdx < 0) {
            fields.push(stripLeadingSpaces(str.substring(start)))
            return fields
        }
        fields.push(stripLeadingSpaces(str.substring(start, commaIdx)))
        start = commaIdx + 1
    }

    // Text field: everything remaining (including commas), no trimming of leading space
    // libass skips leading spaces for most fields but Text preserves the raw content
    const textContent = str.substring(start)
    fields.push(textContent)

    return fields
}
