import { describe, it, expect } from "bun:test"
import { parseAss } from "../ass-parser"
import { writeAss } from "../ass-writer"
import { parseTtml, parseTtmlDetailed } from "../ttml-parser"
import { convertNormalSrt } from "./normal-srt"
import { convertToTtml } from "./ttml-export"

const fixture = (name: string) => Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).text()

describe("TTML/DFXP round-trip with SubtitleEdit fixtures", () => {
    it("parses TTML1 namespaces, styles, regions and line breaks, then round-trips", async () => {
        const xml = await fixture("ttml1-namespaces.ttml")
        const result = parseTtmlDetailed(xml)
        expect(result.profile).toBe("ttml1")
        expect(result.language).toBe("en")
        expect(result.regions).toContain("topCenter")
        expect(result.styles).toContain("warn")
        expect(result.track.events).toHaveLength(2)
        expect(result.track.events[0].Text).toContain("Hello & welcome\\Nto <TTML>")
        expect(result.track.events[1].Text).toContain("{\\an8}")
        expect(result.track.events[1].Text).toContain("{\\b1}")

        const out = convertToTtml(result.track, { profile: "ttml1" })
        const reparsed = parseTtmlDetailed(out)
        expect(reparsed.track.events).toHaveLength(2)
        expect(reparsed.track.events[0].Start).toBe(1000)
        expect(reparsed.track.events[0].Text).toContain("Hello & welcome\\Nto <TTML>")
    })

    it("parses DFXP Basic fixture and exports DFXP Basic profile", async () => {
        const xml = await fixture("dfxp-basic.dfxp")
        const result = parseTtmlDetailed(xml)
        expect(result.profile).toBe("dfxp-basic")
        expect(result.track.events).toHaveLength(2)
        expect(result.track.events[1].Text).toContain("{\\b1}Bold{\\b0}")
        expect(result.track.events[1].Text).toContain("\\N")

        const out = convertToTtml(result.track, { profile: "dfxp-basic" })
        expect(out).toContain('<style xml:id="basic" tts:textAlign="center"/>')
        expect(parseTtml(out).events).toHaveLength(2)
    })

    it("parses and generates Netflix Timed Text profile", async () => {
        const xml = await fixture("netflix.dfxp")
        const result = parseTtmlDetailed(xml)
        expect(result.profile).toBe("netflix")
        expect(result.track.events[0].Text).toContain("{\\an8}")
        expect(result.track.events[0].Text).toContain("{\\i1}")

        const out = convertToTtml(result.track, { profile: "netflix" }, "Episode 1")
        expect(out).toContain("<ttm:title>Netflix Subtitle for Episode 1</ttm:title>")
        expect(out).toContain("<br/>")
        expect(out).toContain('region="topCenter"')
        const reparsed = parseTtmlDetailed(out)
        expect(reparsed.profile).toBe("netflix")
        expect(reparsed.track.events[0].Text).toContain("{\\an8}")
        expect(reparsed.track.events[0].Text).toContain("{\\i1}")
    })

    it("parses frame-rate, seconds, ms, ticks and offset time expressions", async () => {
        const xml = await fixture("time-expressions.ttml")
        const { effectiveFrameRate, track } = parseTtmlDetailed(xml)
        expect(effectiveFrameRate).toBeCloseTo(23.976, 2)
        // "10000000t" = 1000ms < begin 5000, so that cue is discarded
        expect(track.events.map(e => [e.Start, e.End])).toEqual([
            [0, 2000],
            [3500, 5000],
            [7000, 8000]
        ])
        expect(track.events[0].Text).toBe("Frames")
        expect(track.events[1].Text).toBe("Seconds and duration")
        expect(track.events[2].Text).toBe("Offset duration")
    })

    it("exports bottomCenter region for explicit inner bottom alignment over outer top", () => {
        const xml = `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:tts="http://www.w3.org/ns/ttml#styling">
          <head><styling>
            <style xml:id="top" tts:displayAlign="before" tts:textAlign="center"/>
            <style xml:id="bottom" tts:displayAlign="after" tts:textAlign="center"/>
          </styling></head>
          <body style="top"><div><p begin="00:00:01.000" end="00:00:02.000" style="bottom">Bottom</p></div></body>
        </tt>`
        const out = convertToTtml(parseTtml(xml), { profile: "ttml1" })
        expect(out).toContain('region="bottomCenter"')
        expect(out).not.toContain('region="topCenter"')
    })

    it("preserves body style and default style across repeated round-trips", () => {
        const xml = `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:tts="http://www.w3.org/ns/ttml#styling">
          <head><styling>
            <style xml:id="base" tts:fontFamily="Georgia"/>
            <style xml:id="extra" tts:fontSize="30px"/>
            <style xml:id="bodyStyle" tts:color="#00FF00" tts:fontWeight="bold"/>
          </styling></head>
          <body style="bodyStyle"><div>
            <p begin="00:00:01.000" end="00:00:02.000" style="base extra">Chain</p>
            <p begin="00:00:03.000" end="00:00:04.000">Fallback</p>
          </div></body>
        </tt>`
        let current = xml
        const snapshots: string[] = []
        for (let i = 0; i < 4; i++) {
            const track = parseTtml(current)
            snapshots.push(
                JSON.stringify([
                    track.styles.map(s => [s.Name, s._raw, !!s.ttmlSynthetic]),
                    track.ttmlBodyStyleIds,
                    track.events.map(e => [e.Style, e.ttmlStyleIds])
                ])
            )
            current = convertToTtml(track, { profile: "ttml1" })
        }
        expect(snapshots[1]).toBe(snapshots[2])
        expect(snapshots[2]).toBe(snapshots[3])
        expect(current).toContain('<body style="s2">')
    })

    it("does not grow styles or style chains across repeated round-trips", async () => {
        let xml = await fixture("ttml1-namespaces.ttml")
        const counts: [number, number][] = []
        for (let i = 0; i < 4; i++) {
            const track = parseTtml(xml)
            counts.push([track.styles.length, (track.events[1].ttmlStyleIds ?? []).length])
            xml = convertToTtml(track, { profile: "ttml1" })
        }
        expect(counts[1]).toEqual(counts[2])
        expect(counts[2]).toEqual(counts[3])
        expect(counts[3][0]).toBeLessThanOrEqual(counts[0][0] + 1)
    })

    it("does not leak internal TTML style metadata into ASS Effect", async () => {
        const track = parseTtml(await fixture("ttml1-namespaces.ttml"))
        const ass = writeAss(track)
        expect(ass).not.toContain("ttml-styles")
        expect(ass).toMatch(/Dialogue: 0,0:00:01\.00,0:00:03\.00,s0,,0,0,0,,/)
        expect(ass).not.toContain("TtmlProfile")
    })

    it("feeds parsed TTML into existing conversion modes (Normal SRT)", async () => {
        const track = parseTtml(await fixture("ttml1-namespaces.ttml"))
        const srt = convertNormalSrt(track, { useHtmlTags: true, keepAlignment: true })
        expect(srt).toContain("00:00:01,000 --> 00:00:03,000")
        expect(srt).toContain("<i>italic</i>")
    })

    it("ASS -> Netflix DFXP -> ASS/SRT round-trip preserves timing and inline styling", () => {
        const ass = `[Script Info]
ScriptType: v4.00+
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,48,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,1,2,10,10,10,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.00,0:00:02.50,Default,,0,0,0,,{\\an8\\b1}Bold{\\b0}\\NT Second
`
        const out = convertToTtml(parseAss(ass), { profile: "netflix" }, "Test")
        const back = parseTtml(out)
        expect(back.events).toHaveLength(1)
        expect(back.events[0].Start).toBe(1000)
        expect(back.events[0].End).toBe(2500)
        expect(back.events[0].Text).toContain("{\\an8}")
        expect(back.events[0].Text).toContain("{\\b1}Bold{\\b0}")
        expect(back.events[0].Text).toContain("\\NT Second")
        expect(convertNormalSrt(back, { useHtmlTags: true, keepAlignment: true })).toContain(
            "{\\an8}<b>Bold</b>\nT Second"
        )
    })
})
