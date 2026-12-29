import { describe, it, expect } from "bun:test"
import { parseAss } from "./ass-parser"
import { parseTtml } from "./ttml-parser"
import { DEFAULT_TTLM_OPTIONS, type TtmlExportOptions } from "./export-options"
import { assTextToTtmlInner, escapeTtmlXml, formatTtmlTime, writeTtml } from "./ttml-writer"

const SAMPLE_ASS = `[Script Info]
ScriptType: v4.00+

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,48,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,1,2,10,10,10,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.00,0:00:03.50,Default,,0,0,0,,{\\an8}{\\i1}Italic{\\i0} & <Hello>\\NLine 2
Dialogue: 0,0:00:04.00,0:00:05.00,Default,,0,0,0,,{\\b1\\c&H0000FF&}Bold red{\\b0}
`

describe("TTML writer helpers", () => {
    it("escapes XML special characters", () => {
        expect(escapeTtmlXml(`A & B < C > "D" 'E'`)).toBe("A &amp; B &lt; C &gt; &quot;D&quot; &apos;E&apos;")
    })

    it("formats clock, frames and seconds time expressions", () => {
        expect(formatTtmlTime(1500, "clock", 24)).toBe("00:00:01.500")
        expect(formatTtmlTime(1500, "frames", 24)).toBe("00:00:01:12")
        expect(formatTtmlTime(1500, "seconds", 24)).toBe("1.500s")
    })

    it("converts ASS inline tags to <span> and <br/>", () => {
        const { content, alignment } = assTextToTtmlInner("{\\an9}{\\b1\\i1}Bold ital{\\b0} plain\\NNext")
        expect(alignment).toBe(9)
        expect(content).toContain('<span tts:fontWeight="bold" tts:fontStyle="italic">Bold ital</span>')
        expect(content).toContain("<br/>")
        expect(content).toContain(" plain")
        expect(content).toContain("Next")
    })
})

describe("writeTtml profiles", () => {
    const track = parseAss(SAMPLE_ASS)
    const opts = (profile: TtmlExportOptions["profile"]): TtmlExportOptions => ({
        ...DEFAULT_TTLM_OPTIONS,
        profile,
        extension: profile === "netflix" ? "dfxp" : "ttml"
    })

    it("writes TTML 1.0 with namespaces, title, styles, regions and alignment", () => {
        const xml = writeTtml(track, opts("ttml1"), "My Movie")
        expect(xml).toContain('xmlns="http://www.w3.org/ns/ttml"')
        expect(xml).toContain('xmlns:tts="http://www.w3.org/ns/ttml#styling"')
        expect(xml).toContain('xml:lang="en"')
        expect(xml).toContain("<ttm:title>My Movie</ttm:title>")
        expect(xml).toContain('<region xml:id="bottomCenter"')
        expect(xml).toContain('<p xml:id="p1" begin="00:00:01.000" end="00:00:03.500" region="topCenter">')
        expect(xml).toContain('<span tts:fontStyle="italic">Italic</span> &amp; &lt;Hello&gt;<br/>Line 2')
        expect(xml).toContain('tts:color="#FF0000"')
    })

    it("writes DFXP Basic profile matching SubtitleEdit", () => {
        const xml = writeTtml(track, opts("dfxp-basic"))
        expect(xml).toContain('<style xml:id="basic" tts:textAlign="center"/>')
        expect(xml).toContain('<body style="basic">')
        expect(xml).not.toContain('xml:id="p1"')
        expect(xml).toContain('<p begin="00:00:01.000" end="00:00:03.500">')
    })

    it("writes Netflix Timed Text profile", () => {
        const xml = writeTtml(track, opts("netflix"), "Episode 1")
        expect(xml).toContain("<ttm:title>Netflix Subtitle for Episode 1</ttm:title>")
        expect(xml).toContain('<style xml:id="s1"')
        expect(xml).toContain('xml:id="topCenter"')
        expect(xml).toContain('xml:id="bottomCenter"')
        expect(xml).not.toContain('xml:id="topLeft"')
        expect(xml).toContain('<body style="s1" xml:id="d1">')
        expect(xml).toContain('region="topCenter"')
        expect(xml).toContain("<br/>")
        expect(xml).not.toContain("<br />")
        expect(xml).toContain('begin="00:00:04.000" end="00:00:05.000" region="bottomCenter"')
    })

    it("supports frames and seconds time formats for TTML1", () => {
        const frames = writeTtml(track, { ...opts("ttml1"), timeFormat: "frames", fps: 25 })
        expect(frames).toContain('begin="00:00:01:00"')
        expect(frames).toContain('ttp:timeBase="media" ttp:frameRate="25"')
        const ntsc = writeTtml(track, { ...opts("ttml1"), timeFormat: "frames", fps: 23.976023976 })
        expect(ntsc).toContain('ttp:frameRate="24" ttp:frameRateMultiplier="1000 1001"')
        const seconds = writeTtml(track, { ...opts("ttml1"), timeFormat: "seconds" })
        expect(seconds).toContain('begin="1.000s"')
    })

    it("maps ASS style name and style alignment to <p style> and region", () => {
        const ass = `[Script Info]
ScriptType: v4.00+
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,48,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,1,2,10,10,10,1
Style: Top,Georgia,36,&H0000FF&,&H000000FF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,2,1,8,10,10,10,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.00,0:00:02.00,Top,,0,0,0,,Sign
`
        const topTrack = parseAss(ass)
        const ttml1 = writeTtml(topTrack, opts("ttml1"))
        expect(ttml1).toContain('style xml:id="s1" tts:fontFamily="Georgia"')
        expect(ttml1).toContain('begin="00:00:01.000" end="00:00:02.000" style="s1" region="topCenter"')
        const netflix = writeTtml(topTrack, opts("netflix"))
        expect(netflix).toContain('begin="00:00:01.000" end="00:00:02.000" region="topCenter"')
    })

    it("emits all valid style refs from an event style chain", () => {
        const ass = `[Script Info]
ScriptType: v4.00+
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,48,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,1,2,10,10,10,1
Style: base,Arial,48,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,1,2,10,10,10,1
Style: extra,Arial,30,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,1,2,10,10,10,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.00,0:00:02.00,base,,0,0,0,,Chain
`
        const chainTrack = parseAss(ass)
        chainTrack.events[0].ttmlStyleIds = ["base", "extra"]
        const xml = writeTtml(chainTrack, opts("ttml1"))
        expect(xml).toContain('style="s1 s2"')
        expect(chainTrack.events[0].Effect).toBe("")
    })

    it("emits only defined TTML properties per style so partial styles do not override defaults", () => {
        const xml = `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:tts="http://www.w3.org/ns/ttml#styling">
          <head><styling>
            <style xml:id="base" tts:fontFamily="Georgia" tts:fontSize="36px"/>
            <style xml:id="extra" tts:fontSize="30px"/>
          </styling></head>
          <body><div><p begin="00:00:01.000" end="00:00:02.000" style="base extra">Chain</p></div></body>
        </tt>`
        const out = writeTtml(parseTtml(xml), opts("ttml1"))
        expect(out).toContain('<style xml:id="s0" tts:fontFamily="Georgia" tts:fontSize="36px"/>')
        expect(out).toContain('<style xml:id="s1" tts:fontSize="30px"/>')
        expect(out).not.toContain('tts:fontFamily="Arial"')
    })

    it("maps <body style> to the real body style and never emits a synthetic Default", () => {
        const xml = `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:tts="http://www.w3.org/ns/ttml#styling">
          <head><styling>
            <style xml:id="base" tts:fontFamily="Georgia"/>
            <style xml:id="extra" tts:fontSize="30px"/>
            <style xml:id="bodyStyle" tts:color="#00FF00" tts:fontWeight="bold"/>
          </styling></head>
          <body style="bodyStyle"><div>
            <p begin="00:00:01.000" end="00:00:02.000" style="base extra">Chain</p>
            <p begin="00:00:03.000" end="00:00:04.000" style="missing">Fallback</p>
          </div></body>
        </tt>`
        const out = writeTtml(parseTtml(xml), opts("ttml1"))
        // s0=base, s1=extra, s2=bodyStyle (synthetic Default is not emitted)
        expect(out).toContain('<body style="s2">')
        expect(out).toContain('<style xml:id="s0" tts:fontFamily="Georgia"/>')
        expect(out).toContain('<style xml:id="s2" tts:color="#00FF00" tts:fontWeight="bold"/>')
        expect(out).not.toContain('<style xml:id="s3"')
        expect(out).toContain('style="s0 s1"')
        expect(out).toContain('style="s2" region="bottomCenter"')
    })

    it("does not emit a body style for TTML with no <body style> and an unstyled cue", () => {
        const xml = `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:tts="http://www.w3.org/ns/ttml#styling">
          <head><styling><style xml:id="warn" tts:color="#FFFF00"/></styling></head>
          <body><div><p begin="00:00:01.000" end="00:00:02.000">Plain</p></div></body>
        </tt>`
        const track = parseTtml(xml)
        expect(track.events[0].Style).toBe("Default")
        expect(track.styles.some(s => s.Name === "Default")).toBe(true)
        const out = writeTtml(track, opts("ttml1"))
        expect(out).toContain("  <body>")
        expect(out).toContain('begin="00:00:01.000" end="00:00:02.000" region="bottomCenter">Plain</p>')
        expect(out).not.toContain(' style="s0"')
    })

    it("declares ttp:frameRate for DFXP Basic with frames timecodes", () => {
        const frames = writeTtml(track, { ...opts("dfxp-basic"), timeFormat: "frames", fps: 25 })
        expect(frames).toContain('xmlns:ttp="http://www.w3.org/ns/ttml#parameter"')
        expect(frames).toContain('ttp:timeBase="media" ttp:frameRate="25"')
        expect(frames).toContain('begin="00:00:01:00"')
    })

    it("does not reference undefined regions when includeStyling is false", () => {
        const xml = writeTtml(track, { ...opts("ttml1"), includeStyling: false })
        expect(xml).not.toContain("<layout>")
        expect(xml).not.toContain("region=")
        expect(xml).not.toContain('style="s1"')
    })
})
