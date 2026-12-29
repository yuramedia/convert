/**
 * TTML / DFXP Parser — SubtitleEdit TimedText10 / NetflixTimedText compatible subset.
 *
 * Supports TTML1 (`http://www.w3.org/ns/ttml`) and legacy DFXP (`ttaf1`) namespaces,
 * clock/frames/seconds/ms/ticks time expressions, offset-time (`+...`), `dur`,
 * style inheritance from <head><styling>, <head><layout> regions, inline <span>
 * formatting, <br/>, XML entities, and ttm:agent speaker metadata.
 */

import { DOMParser } from "@xmldom/xmldom"

import { type AssEvent, type AssStyle, type AssTrack } from "./ass-parser"

type XmlElement = NonNullable<ReturnType<DOMParser["parseFromString"]>["documentElement"]>

export const TTML_NS = "http://www.w3.org/ns/ttml"
export const TTAF1_NS = "http://www.w3.org/2006/10/ttaf1"
export const TTAF1_OLD_NS = "http://www.w3.org/2006/04/ttaf1"

export type TtmlProfile = "ttml1" | "dfxp-basic" | "netflix" | "imsc1" | "unknown"

export interface TtmlParseResult {
    track: AssTrack
    profile: TtmlProfile
    language: string
    frameRate: number
    effectiveFrameRate: number
    timeBase: string
    regions: string[]
    styles: string[]
}

interface TtmlStyle {
    fontStyle?: string
    fontWeight?: string
    textDecoration?: string
    color?: string
    fontFamily?: string
    fontSize?: string
    textAlign?: string
    displayAlign?: string
    origin?: string
    extent?: string
}

const COLOR_NAMES: Record<string, string> = {
    white: "#FFFFFF",
    black: "#000000",
    red: "#FF0000",
    green: "#008000",
    blue: "#0000FF",
    yellow: "#FFFF00",
    cyan: "#00FFFF",
    aqua: "#00FFFF",
    magenta: "#FF00FF",
    fuchsia: "#FF00FF",
    gray: "#808080",
    grey: "#808080",
    silver: "#C0C0C0",
    maroon: "#800000",
    olive: "#808000",
    lime: "#00FF00",
    teal: "#008080",
    navy: "#000080",
    purple: "#800080",
    orange: "#FFA500"
}

const BUILTIN_REGION_ALIGNMENT: Record<string, number> = {
    topleft: 7,
    topcenter: 8,
    topright: 9,
    centerleft: 4,
    centercenter: 5,
    centerright: 6,
    bottomleft: 1,
    bottomcenter: 2,
    bottomright: 3
}

/** Quick check used by the upload dropzone before invoking the full parser. */
export function isTtmlContent(content: string): boolean {
    const head = content.slice(0, 4096)
    if (!/<tt[\s>]/i.test(head)) return false
    return /xmlns(?::\w+)?=["'][^"']*(?:http:\/\/www\.w3\.org\/ns\/ttml|ttaf1)/i.test(head)
}

export function detectTtmlProfile(content: string): TtmlProfile {
    if (content.includes(">Netflix Subtitle")) return "netflix"
    if (content.includes('<style xml:id="basic"') && content.includes('<body style="basic"')) return "dfxp-basic"
    if (content.includes("profile/imsc1")) return "imsc1"
    if (isTtmlContent(content)) return "ttml1"
    return "unknown"
}

/** Parse a TTML time expression into milliseconds (relative to parentOffsetMs for offset-time). */
export function parseTtmlTime(
    expression: string,
    fps: number,
    _timeBase: string = "media",
    parentOffsetMs: number = 0
): number | null {
    let expr = expression.trim()
    if (!expr) return null

    const isOffset = expr.startsWith("+") || expr.startsWith("-")
    const sign = expr.startsWith("-") ? -1 : 1
    if (isOffset) expr = expr.slice(1)

    const effectiveFps = Math.max(0.001, fps || 23.976)
    let ms: number

    if (/ms$/i.test(expr)) {
        ms = parseFloat(expr.slice(0, -2).replace(",", "."))
    } else if (/s$/i.test(expr)) {
        ms = parseFloat(expr.slice(0, -1).replace(",", ".")) * 1000
    } else if (/t$/i.test(expr)) {
        // TTML ticks = 1/10,000,000 second = 0.0001 ms
        ms = parseFloat(expr.slice(0, -1)) / 10_000
    } else if (/f$/i.test(expr) && !/[:.,;]/.test(expr)) {
        ms = (parseFloat(expr.slice(0, -1)) / effectiveFps) * 1000
    } else {
        const fractionSep = /[,.]/.test(expr) ? /[,.:;]/ : /[:;]/
        const parts = expr.split(fractionSep)
        const nums = parts.map(p => parseInt(p, 10))
        if (nums.some(n => Number.isNaN(n))) return null

        // HH:MM:SS:FF (4 colon-separated integer parts, no decimal fraction)
        const isFrameSyntax = expr.split(":").length === 4 && !/[.,]/.test(expr) && parts.length === 4
        if (nums.length >= 4 && (isFrameSyntax || fractionSep.test(":"))) {
            const secs = (nums[0] * 60 + nums[1]) * 60 + nums[2]
            if (isFrameSyntax) {
                ms = (secs + nums[3] / effectiveFps) * 1000
            } else {
                const frac = parseFloat("0." + parts[3])
                ms = (secs + frac) * 1000
            }
        } else if (nums.length === 3) {
            const secs = (nums[0] * 60 + nums[1]) * 60 + nums[2]
            const frac = fractionSep.test(".") || fractionSep.test(",") ? parseFloat("0." + (parts[3] ?? "0")) : 0
            ms = (secs + frac) * 1000
        } else if (nums.length === 2) {
            const secs = nums[0] * 60 + nums[1]
            const frac = /[.,]/.test(expr) ? parseFloat("0." + (parts[2] ?? "0")) : 0
            ms = (secs + frac) * 1000
        } else {
            ms = parseFloat(expr.replace(",", ".")) * 1000
        }
    }

    if (!Number.isFinite(ms)) return null
    return isOffset ? parentOffsetMs + sign * ms : ms
}

/** Convert #RRGGBB or a CSS colour name to an ASS `&HBBGGRR` colour string. */
export function ttmlColorToAss(color: string | undefined): string | null {
    if (!color) return null
    const value = COLOR_NAMES[color.trim().toLowerCase()] ?? color.trim()
    const hex = value.replace(/^#/, "")
    if (!/^[0-9a-f]{6}$/i.test(hex)) return null
    return `&H${hex.slice(4, 6)}${hex.slice(2, 4)}${hex.slice(0, 2)}&`
}

function localName(node: { nodeName: string; localName?: string | null }): string {
    return (node.localName || node.nodeName.split(":").pop() || "").toLowerCase()
}

function getAttr(element: XmlElement, name: string): string | undefined {
    const direct = element.getAttribute(name)
    if (direct !== null && direct !== undefined) return direct
    const attrs = element.attributes
    for (let i = 0; i < attrs.length; i++) {
        const attr = attrs.item(i)
        if (attr && localName(attr) === name.toLowerCase()) return attr.value
    }
    return undefined
}

function descendants(element: XmlElement, name: string): XmlElement[] {
    const result: XmlElement[] = []
    const visit = (node: XmlElement): void => {
        for (let i = 0; i < node.childNodes.length; i++) {
            const child = node.childNodes.item(i)
            if (child && child.nodeType === 1) {
                const el = child as XmlElement
                if (localName(el) === name) result.push(el)
                visit(el)
            }
        }
    }
    visit(element)
    return result
}

function parseTimeBaseAttributes(root: XmlElement): {
    frameRate: number
    effectiveFrameRate: number
    timeBase: string
} {
    const rawFps = parseFloat(getAttr(root, "frameRate") ?? "")
    const frameRate = Number.isFinite(rawFps) && rawFps > 0 ? rawFps : 23.976023976
    const multiplier = getAttr(root, "frameRateMultiplier")?.trim().split(/\s+/)
    let ratio = 1
    if (multiplier && multiplier.length === 2) {
        const num = parseFloat(multiplier[0])
        const den = parseFloat(multiplier[1])
        if (Number.isFinite(num) && Number.isFinite(den) && den > 0) ratio = num / den
    }
    return {
        frameRate,
        effectiveFrameRate: Math.max(0.001, frameRate * ratio),
        timeBase: (getAttr(root, "timeBase") ?? "media").toLowerCase()
    }
}

function parseStyleAttrs(element: XmlElement): TtmlStyle {
    return {
        fontStyle: getAttr(element, "fontStyle"),
        fontWeight: getAttr(element, "fontWeight"),
        textDecoration: getAttr(element, "textDecoration"),
        color: getAttr(element, "color"),
        fontFamily: getAttr(element, "fontFamily"),
        fontSize: getAttr(element, "fontSize"),
        textAlign: getAttr(element, "textAlign"),
        displayAlign: getAttr(element, "displayAlign"),
        origin: getAttr(element, "origin"),
        extent: getAttr(element, "extent")
    }
}

function mergeStyle(parent: TtmlStyle, next: TtmlStyle): TtmlStyle {
    const merged: TtmlStyle = { ...parent }
    for (const key of Object.keys(next) as (keyof TtmlStyle)[]) {
        if (next[key] !== undefined) merged[key] = next[key]
    }
    return merged
}

function resolveStyleIds(idsAttr: string | undefined, styles: Map<string, TtmlStyle>): TtmlStyle {
    let style: TtmlStyle = {}
    if (!idsAttr) return style
    for (const id of idsAttr.trim().split(/\s+/)) {
        const found = styles.get(id)
        if (found) style = mergeStyle(style, found)
    }
    return style
}

function styleFor(element: XmlElement, styles: Map<string, TtmlStyle>): TtmlStyle {
    return mergeStyle(resolveStyleIds(getAttr(element, "style"), styles), parseStyleAttrs(element))
}

function regionToAlignment(id: string | undefined, style: TtmlStyle | undefined): number | null {
    if (!id) return null
    const builtin = BUILTIN_REGION_ALIGNMENT[id.toLowerCase()]
    if (builtin !== undefined) return builtin

    // Only explicit layout properties produce an alignment so an inner style
    // with explicit alignment is not masked by an outer default.
    if (style && (style.displayAlign !== undefined || style.textAlign !== undefined || style.origin !== undefined)) {
        const vertical = style.displayAlign === "before" ? "top" : style.displayAlign === "center" ? "middle" : "bottom"
        const horizontal =
            style.textAlign === "start" || style.textAlign === "left"
                ? "left"
                : style.textAlign === "end" || style.textAlign === "right"
                  ? "right"
                  : "center"
        const row = vertical === "top" ? 7 : vertical === "middle" ? 4 : 1
        return row + (horizontal === "left" ? 0 : horizontal === "center" ? 1 : 2)
    }
    return null
}

function collectText(
    node: XmlElement,
    parentStyle: TtmlStyle,
    styles: Map<string, TtmlStyle>,
    preserveSpace: boolean,
    defaultAssColor: string
): string {
    let result = ""
    const openTags: string[] = []
    let lastColor: string | null = null

    const setToggle = (name: "b" | "i" | "u" | "s", on: boolean): void => {
        const idx = openTags.indexOf(name)
        if (on && idx < 0) {
            result += `{\\${name}1}`
            openTags.push(name)
        } else if (!on && idx >= 0) {
            result += `{\\${name}0}`
            openTags.splice(idx, 1)
        }
    }

    const applyStyle = (style: TtmlStyle): void => {
        setToggle("i", style.fontStyle === "italic")
        setToggle("b", style.fontWeight === "bold" || /^[4-9]\d\d$|bold/i.test(style.fontWeight ?? ""))
        setToggle("u", style.textDecoration === "underline")
        setToggle("s", style.textDecoration === "line-through")
        const color = ttmlColorToAss(style.color)
        if (color !== lastColor) result += `{\\c${color ?? defaultAssColor}}`
        lastColor = color
    }

    const closeAll = (): void => {
        for (let i = openTags.length - 1; i >= 0; i--) result += `{\\${openTags[i]}0}`
        openTags.length = 0
    }

    const visit = (element: XmlElement, inherited: TtmlStyle): void => {
        const current = mergeStyle(inherited, styleFor(element, styles))
        applyStyle(current)

        for (let i = 0; i < element.childNodes.length; i++) {
            const child = element.childNodes.item(i)
            if (!child) continue
            if (child.nodeType === 3 || child.nodeType === 4) {
                // Text / CDATA — DOMParser decodes XML entities for us
                applyStyle(current)
                result += child.nodeValue ?? ""
            } else if (child.nodeType === 1) {
                const el = child as XmlElement
                const tag = localName(el)
                if (tag === "br") {
                    closeAll()
                    result += "\\N"
                } else if (tag === "span") {
                    visit(el, current)
                    applyStyle(current) // restore parent's style after nested span
                }
                // ignore unknown decorative elements (metadata, etc.)
            }
        }
    }

    visit(node, parentStyle)
    closeAll()
    let output = result.replace(/\{\\[bius]0\}\{\\[bius]1\}/g, "").replace(/\{\\[bius]1\}\{\\[bius]0\}/g, "")
    if (!preserveSpace) {
        // TTML xml:space="default": collapse whitespace runs to one space and
        // trim around forced breaks / paragraph edges; xml:space="preserve" keeps them.
        output = output
            .split("\\N")
            .map(line => line.replace(/[\t\r\n ]+/g, " ").replace(/^ +| +$/g, ""))
            .join("\\N")
    }
    return output
}

function fontSizeToAss(size: string | undefined): number {
    if (!size) return 48
    const px = size.match(/^([\d.]+)\s*px$/i)
    if (px) return Math.max(1, parseFloat(px[1]))
    const pt = size.match(/^([\d.]+)\s*pt$/i)
    if (pt) return Math.max(1, parseFloat(pt[1]) * 1.333)
    const pct = size.match(/^([\d.]+)\s*%$/)
    if (pct) return Math.max(1, (parseFloat(pct[1]) / 100) * 48)
    const num = parseFloat(size)
    return Number.isFinite(num) && num > 0 ? num : 48
}

function makeDefaultStyle(): AssStyle {
    return {
        Name: "Default",
        FontName: "Arial",
        FontSize: 48,
        PrimaryColour: "&H00FFFFFF",
        SecondaryColour: "&H000000FF",
        OutlineColour: "&H00000000",
        BackColour: "&H00000000",
        Bold: false,
        Italic: false,
        Underline: false,
        StrikeOut: false,
        ScaleX: 100,
        ScaleY: 100,
        Spacing: 0,
        Angle: 0,
        BorderStyle: 1,
        Outline: 2,
        Shadow: 2,
        Alignment: 2,
        MarginL: 10,
        MarginR: 10,
        MarginV: 10,
        Encoding: 1,
        Blur: 0,
        Justify: 0,
        _raw: {}
    }
}

/** Parse TTML/DFXP content into a detailed result including detected profile and metadata. */
export function parseTtmlDetailed(content: string): TtmlParseResult {
    if (!isTtmlContent(content)) throw new Error("Not a TTML/DFXP document")

    const parser = new DOMParser({
        onError: (level: string, message: unknown) => {
            if (level !== "warning") throw new Error(`Invalid TTML XML: ${String(message)}`)
        }
    })
    const doc = parser.parseFromString(content.replace(/^\uFEFF/, ""), "text/xml")
    const root = doc?.documentElement
    if (!root || localName(root) !== "tt") throw new Error("Invalid TTML root element")

    const rootStyle = styleFor(root, new Map())
    const { frameRate, effectiveFrameRate, timeBase } = parseTimeBaseAttributes(root)
    const language = getAttr(root, "lang") ?? "en"
    const profile = detectTtmlProfile(content)

    // Read <head><styling><style> and <head><layout><region>
    const styles = new Map<string, TtmlStyle>()
    const regions = new Map<string, TtmlStyle>()
    const agentNames = new Map<string, string>()
    const head = descendants(root, "head")[0]

    if (head) {
        for (const styleEl of descendants(head, "style")) {
            const id = getAttr(styleEl, "id")
            if (id)
                styles.set(id, mergeStyle(resolveStyleIds(getAttr(styleEl, "style"), styles), parseStyleAttrs(styleEl)))
        }
        for (const regionEl of descendants(head, "region")) {
            const id = getAttr(regionEl, "id")
            if (id)
                regions.set(
                    id,
                    mergeStyle(resolveStyleIds(getAttr(regionEl, "style"), styles), parseStyleAttrs(regionEl))
                )
        }
        for (const agentEl of descendants(head, "agent")) {
            const id = getAttr(agentEl, "id")
            if (id) {
                const nameEl = descendants(agentEl, "name")[0]
                agentNames.set(id, (nameEl?.textContent ?? getAttr(agentEl, "name") ?? "").trim())
            }
        }
    }

    // Build AssStyles from <styling> definitions plus a synthetic Default if absent,
    // so ASS output never references a missing style. The writer skips synthetic styles.
    const assStyles: AssStyle[] = []
    for (const [id, style] of styles) {
        const color = ttmlColorToAss(style.color)
        const raw: Record<string, string> = {}
        if (style.fontFamily !== undefined) raw["tts:fontFamily"] = style.fontFamily
        if (style.fontSize !== undefined) raw["tts:fontSize"] = style.fontSize
        if (style.color !== undefined) raw["tts:color"] = style.color
        if (style.fontWeight !== undefined) raw["tts:fontWeight"] = style.fontWeight
        if (style.fontStyle !== undefined) raw["tts:fontStyle"] = style.fontStyle
        if (style.textDecoration !== undefined) raw["tts:textDecoration"] = style.textDecoration
        if (style.textAlign !== undefined) raw["tts:textAlign"] = style.textAlign
        if (style.displayAlign !== undefined) raw["tts:displayAlign"] = style.displayAlign

        assStyles.push({
            ...makeDefaultStyle(),
            Name: id,
            FontName: style.fontFamily ?? "Arial",
            FontSize: fontSizeToAss(style.fontSize),
            PrimaryColour: color ?? "&H00FFFFFF",
            Bold: style.fontWeight === "bold" || /^[4-9]\d\d$/.test(style.fontWeight ?? ""),
            Italic: style.fontStyle === "italic",
            Underline: style.textDecoration === "underline",
            StrikeOut: style.textDecoration === "line-through",
            Alignment: regionToAlignment(id, style) ?? 2,
            _raw: raw
        })
    }
    if (!styles.has("Default")) assStyles.unshift({ ...makeDefaultStyle(), ttmlSynthetic: true })

    // Parse cues from all <p> elements (usually in <body><div>)
    const events: AssEvent[] = []
    const body = descendants(root, "body")[0]
    const paragraphs = body ? descendants(body, "p") : []
    const bodyStyle = body ? mergeStyle(rootStyle, styleFor(body, styles)) : rootStyle
    const bodyStyleIds = body
        ? [...new Set((getAttr(body, "style") ?? "").trim().split(/\s+/))].filter(id => styles.has(id))
        : []

    for (const p of paragraphs) {
        const parentDiv = (() => {
            let node = p.parentNode
            while (node && node.nodeType === 1 && localName(node) !== "div") node = node.parentNode
            return node && node.nodeType === 1 ? (node as XmlElement) : undefined
        })()
        const divStyle = parentDiv ? mergeStyle(bodyStyle, styleFor(parentDiv, styles)) : bodyStyle

        const beginAttr = getAttr(p, "begin")
        const endAttr = getAttr(p, "end")
        const durAttr = getAttr(p, "dur")
        const beginMs = beginAttr ? parseTtmlTime(beginAttr, effectiveFrameRate, timeBase) : null
        if (beginMs === null) continue

        let endMs = endAttr ? parseTtmlTime(endAttr, effectiveFrameRate, timeBase, beginMs) : null
        if (endMs === null && durAttr) {
            const durMs = parseTtmlTime(durAttr, effectiveFrameRate, timeBase, 0)
            if (durMs !== null) endMs = beginMs + durMs
        }
        if (endMs === null || endMs <= beginMs) continue

        // Cascade order body -> div -> p: later (innermost) styles win on re-read.
        const cascadeIds = [
            ...(body ? (getAttr(body, "style") ?? "").trim().split(/\s+/) : []),
            ...(parentDiv ? (getAttr(parentDiv, "style") ?? "").trim().split(/\s+/) : []),
            ...(getAttr(p, "style") ?? "").trim().split(/\s+/)
        ]
        const lastPos = new Map<string, number>()
        cascadeIds.forEach((id, i) => {
            if (id) lastPos.set(id, i)
        })
        const validStyleIds = [...lastPos.entries()]
            .filter(([id]) => styles.has(id))
            .sort((a, b) => a[1] - b[1])
            .map(([id]) => id)
        const styleId = validStyleIds[validStyleIds.length - 1]
        const regionId = getAttr(p, "region")
        const styleAlignment =
            [...validStyleIds]
                .reverse()
                .map(id => regionToAlignment(id, styles.get(id)))
                .find(a => a !== null) ?? null
        const alignment =
            (regionId ? regionToAlignment(regionId, regions.get(regionId)) : null) ?? styleAlignment ?? null

        const defaultAssColor = ttmlColorToAss(divStyle.color) ?? "&H00FFFFFF&"
        const preserveSpace =
            [
                getAttr(p, "space"),
                parentDiv ? getAttr(parentDiv, "space") : undefined,
                body ? getAttr(body, "space") : undefined,
                getAttr(root, "space")
            ].find(value => value !== undefined) === "preserve"
        let text = collectText(p, divStyle, styles, preserveSpace, defaultAssColor)
        if (!text.trim()) continue

        if (alignment !== null && alignment !== 2) text = `{\\an${alignment}}` + text

        const agentId = getAttr(p, "agent")
        events.push({
            type: "Dialogue",
            Layer: 0,
            Start: Math.round(beginMs),
            End: Math.round(endMs),
            Style: styleId ?? "Default",
            Name: agentId ? (agentNames.get(agentId) ?? "") : "",
            MarginL: 0,
            MarginR: 0,
            MarginV: 0,
            Effect: "",
            Text: text,
            ttmlStyleIds: validStyleIds.filter(id => !bodyStyleIds.includes(id))
        })
    }

    events.sort((a, b) => a.Start - b.Start || a.End - b.End)

    const track: AssTrack = {
        scriptInfo: {
            Title: "TTML Import",
            ScriptType: "v4.00+",
            PlayResX: 1920,
            PlayResY: 1080,
            WrapStyle: 0,
            ScaledBorderAndShadow: true,
            Timer: 100,
            YCbCrMatrix: "",
            Kerning: true,
            LayoutResX: 1920,
            LayoutResY: 1080
        },
        styles: assStyles,
        events,
        ttmlBodyStyleIds: bodyStyleIds,
        styleFormat: [
            "Name",
            "Fontname",
            "Fontsize",
            "PrimaryColour",
            "SecondaryColour",
            "OutlineColour",
            "BackColour",
            "Bold",
            "Italic",
            "Underline",
            "StrikeOut",
            "ScaleX",
            "ScaleY",
            "Spacing",
            "Angle",
            "BorderStyle",
            "Outline",
            "Shadow",
            "Alignment",
            "MarginL",
            "MarginR",
            "MarginV",
            "Encoding"
        ],
        eventFormat: ["Layer", "Start", "End", "Style", "Name", "MarginL", "MarginR", "MarginV", "Effect", "Text"],
        trackType: "ASS",
        rawSections: []
    }

    return {
        track,
        profile,
        language,
        frameRate,
        effectiveFrameRate,
        timeBase,
        regions: [...regions.keys()],
        styles: [...styles.keys()]
    }
}

/** Parse TTML/DFXP content into an AssTrack for use in all conversion modes. */
export function parseTtml(content: string): AssTrack {
    return parseTtmlDetailed(content).track
}
