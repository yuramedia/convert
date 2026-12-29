import { describe, it, expect } from "bun:test"
import {
    detectTtmlProfile,
    isTtmlContent,
    parseTtml,
    parseTtmlDetailed,
    parseTtmlTime,
    ttmlColorToAss
} from "./ttml-parser"

const TTML1_SAMPLE = `<?xml version="1.0" encoding="utf-8"?>
<tt xmlns="http://www.w3.org/ns/ttml" xmlns:tts="http://www.w3.org/ns/ttml#styling" xml:lang="id">
  <head>
    <styling>
      <style xml:id="s1" tts:fontStyle="italic" tts:color="#FF0000"/>
    </styling>
    <layout>
      <region xml:id="topCenter" tts:origin="10% 10%" tts:extent="80% 40%" tts:displayAlign="before" tts:textAlign="center"/>
      <region xml:id="customTop" tts:displayAlign="before" tts:textAlign="start"/>
    </layout>
  </head>
  <body>
    <div>
      <p begin="00:00:01.000" end="00:00:03.500">Hello &amp; &lt;World&gt;<br/>Second line</p>
      <p begin="00:00:04.000" end="00:00:05.000" style="s1">Styled <span tts:fontWeight="bold">bold</span> text</p>
      <p begin="00:00:06.000" end="00:00:07.000" region="topCenter">Top cue</p>
      <p begin="00:00:08.000" end="00:00:09.000" region="customTop">Custom region cue</p>
    </div>
  </body>
</tt>`

const NETFLIX_SAMPLE = `<?xml version="1.0" encoding="utf-8"?>
<tt xmlns="http://www.w3.org/ns/ttml" xmlns:ttm="http://www.w3.org/ns/ttml#metadata" xmlns:tts="http://www.w3.org/ns/ttml#styling" xml:lang="en">
  <head>
    <metadata><ttm:title>Netflix Subtitle</ttm:title></metadata>
    <styling><style xml:id="s1" tts:color="white" tts:fontFamily="Arial"/></styling>
    <layout>
      <region xml:id="topCenter" tts:origin="10% 10%" tts:displayAlign="before" tts:textAlign="center"/>
      <region xml:id="bottomCenter" tts:origin="10% 50%" tts:displayAlign="after" tts:textAlign="center"/>
    </layout>
  </head>
  <body style="s1" xml:id="d1">
    <div>
      <p xml:id="p1" begin="00:00:01.000" end="00:00:03.000" region="topCenter"><span tts:fontStyle="italic">Italic</span><br/>Line 2</p>
    </div>
  </body>
</tt>`

describe("TTML detection", () => {
    it("detects TTML content and profiles", () => {
        expect(isTtmlContent(TTML1_SAMPLE)).toBe(true)
        expect(detectTtmlProfile(TTML1_SAMPLE)).toBe("ttml1")
        expect(detectTtmlProfile(NETFLIX_SAMPLE)).toBe("netflix")
        expect(
            detectTtmlProfile(
                `<tt xmlns="http://www.w3.org/ns/ttml"><head><style xml:id="basic" tts:textAlign="center"/></head><body style="basic"><div/></body></tt>`
            )
        ).toBe("dfxp-basic")
        expect(
            detectTtmlProfile(
                `<tt xmlns="http://www.w3.org/ns/ttml" ttp:profile="http://www.w3.org/ns/ttml/profile/imsc1"><body/></tt>`
            )
        ).toBe("imsc1")
        expect(isTtmlContent("<html><body>hi</body></html>")).toBe(false)
    })
})

describe("TTML time expressions", () => {
    it("parses clock time with 3 or 2 fraction digits", () => {
        expect(parseTtmlTime("00:00:01.500", 24)).toBe(1500)
        expect(parseTtmlTime("01:02:03.45", 24)).toBe(3723450)
        expect(parseTtmlTime("00:01:02,250", 24)).toBe(62250)
    })

    it("parses frames, seconds, ms and ticks", () => {
        expect(parseTtmlTime("120.5s", 24)).toBe(120500)
        expect(parseTtmlTime("1500ms", 24)).toBe(1500)
        expect(parseTtmlTime("1000000t", 24)).toBe(100)
        expect(parseTtmlTime("24f", 24)).toBe(1000)
        expect(Math.round(parseTtmlTime("00:00:01:12", 24, "frames") ?? 0)).toBe(1500)
    })

    it("parses offset-time relative to parent", () => {
        expect(parseTtmlTime("+1.5s", 24, "media", 2000)).toBe(3500)
        expect(parseTtmlTime("-500ms", 24, "media", 2000)).toBe(1500)
    })

    it("converts colours from #RRGGBB to ASS &HBBGGRR", () => {
        expect(ttmlColorToAss("#FF0000")).toBe("&H0000FF&")
        expect(ttmlColorToAss("blue")).toBe("&HFF0000&")
        expect(ttmlColorToAss("not-a-color")).toBeNull()
    })
})

describe("parseTtmlDetailed", () => {
    it("parses TTML1 cues, entities, breaks, styles and regions", () => {
        const result = parseTtmlDetailed(TTML1_SAMPLE)
        expect(result.profile).toBe("ttml1")
        expect(result.language).toBe("id")
        expect(result.track.events).toHaveLength(4)

        const first = result.track.events[0]
        expect(first.Start).toBe(1000)
        expect(first.End).toBe(3500)
        expect(first.Text).toBe("Hello & <World>\\NSecond line")

        const second = result.track.events[1]
        expect(second.Text).toContain("{\\i1}")
        expect(second.Text).toContain("{\\c&H0000FF&}")
        expect(second.Text).toContain("{\\b1}bold{\\b0}")

        expect(result.track.events[2].Text).toBe("{\\an8}Top cue")
        expect(result.track.events[3].Text).toBe("{\\an7}Custom region cue")
    })

    it("parses Netflix profile cues and stripping inline spans", () => {
        const result = parseTtmlDetailed(NETFLIX_SAMPLE)
        expect(result.profile).toBe("netflix")
        expect(result.track.events).toHaveLength(1)
        expect(result.track.events[0].Text).toContain("{\\an8}")
        expect(result.track.events[0].Text).toContain("{\\i1}Italic{\\i0}")
        expect(result.track.events[0].Text).toContain("\\N")
        expect(result.track.events[0].Text).toContain("Line 2")
    })

    it("supports legacy ttaf1 namespace and prefixed elements", () => {
        const xml = `<tt xmlns="http://www.w3.org/2006/10/ttaf1">
          <body><div><p begin="0:00:01.00" end="0:00:02.00">Legacy</p></div></body>
        </tt>`
        const track = parseTtml(xml)
        expect(track.events).toHaveLength(1)
        expect(track.events[0].Text).toBe("Legacy")
    })

    it("supports dur instead of end and ttm:agent speaker metadata", () => {
        const xml = `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:ttm="http://www.w3.org/ns/ttml#metadata">
          <head><metadata><ttm:agent xml:id="a1"><ttm:name>Actor</ttm:name></ttm:agent></metadata></head>
          <body><div><p begin="00:00:01.000" dur="1.5s" ttm:agent="a1">Hi</p></div></body>
        </tt>`
        const track = parseTtml(xml)
        expect(track.events[0].Start).toBe(1000)
        expect(track.events[0].End).toBe(2500)
        expect(track.events[0].Name).toBe("Actor")
    })

    it("rejects malformed XML and non-TTML input", () => {
        expect(() => parseTtml("<html/>")).toThrow()
        expect(() => parseTtml(`<tt xmlns="http://www.w3.org/ns/ttml"><body><p>`)).toThrow()
    })

    it("maps TTML <style> to AssTrack styles, event.Style and alignment", () => {
        const xml = `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:tts="http://www.w3.org/ns/ttml#styling">
          <head><styling>
            <style xml:id="Top" tts:fontFamily="Georgia" tts:fontSize="36px" tts:color="#FF0000" tts:fontWeight="bold" tts:displayAlign="before" tts:textAlign="center"/>
          </styling></head>
          <body><div><p begin="00:00:01.000" end="00:00:02.000" style="Top">Top sign</p></div></body>
        </tt>`
        const track = parseTtml(xml)
        const style = track.styles.find(s => s.Name === "Top")
        expect(style).toBeDefined()
        expect(style!.FontName).toBe("Georgia")
        expect(style!.FontSize).toBe(36)
        expect(style!.Bold).toBe(true)
        expect(style!.PrimaryColour).toBe("&H0000FF&")
        expect(style!.Alignment).toBe(8)
        expect(track.events[0].Style).toBe("Top")
        expect(track.events[0].Text).toContain("{\\an8}")
        expect(track.events[0].Text).toContain("Top sign")
    })

    it("resets tts:color when leaving a coloured span", () => {
        const xml = `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:tts="http://www.w3.org/ns/ttml#styling">
          <body><div><p begin="00:00:01.000" end="00:00:02.000">before <span tts:color="#FF0000">red</span> plain</p></div></body>
        </tt>`
        expect(parseTtml(xml).events[0].Text).toContain("{\\c&H00FFFFFF&} plain")
    })

    it("honours explicit inner bottom alignment over outer top alignment", () => {
        const xml = `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:tts="http://www.w3.org/ns/ttml#styling">
          <head><styling>
            <style xml:id="top" tts:displayAlign="before" tts:textAlign="center"/>
            <style xml:id="bottom" tts:displayAlign="after" tts:textAlign="center"/>
          </styling></head>
          <body style="top"><div><p begin="00:00:01.000" end="00:00:02.000" style="bottom">Bottom</p></div></body>
        </tt>`
        // Alignment 2 is the ASS default, so no {\anN} tag is injected and the
        // outer top alignment must not leak through.
        expect(parseTtml(xml).events[0].Text).toBe("Bottom")
    })

    it("preserves style chains and falls back to body style when p style is unknown", () => {
        const xml = `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:tts="http://www.w3.org/ns/ttml#styling">
          <head><styling>
            <style xml:id="base" tts:fontFamily="Arial"/>
            <style xml:id="extra" tts:fontSize="30px"/>
            <style xml:id="bodyStyle" tts:color="#00FF00"/>
          </styling></head>
          <body style="bodyStyle"><div>
            <p begin="00:00:01.000" end="00:00:02.000" style="base extra">Chain</p>
            <p begin="00:00:03.000" end="00:00:04.000" style="missing">Fallback</p>
          </div></body>
        </tt>`
        const track = parseTtml(xml)
        // Cascade order: body -> div -> p (innermost wins on re-read)
        expect(track.events[0].Style).toBe("extra")
        expect(track.events[0].Effect).toBe("")
        expect(track.events[0].ttmlStyleIds).toEqual(["base", "extra"])
        expect(track.events[1].Style).toBe("bodyStyle")
        expect(track.events[1].ttmlStyleIds).toEqual([])
    })

    it("keeps a Default style and records the real body style chain", () => {
        const xml = `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:tts="http://www.w3.org/ns/ttml#styling">
          <head><styling>
            <style xml:id="base" tts:fontFamily="Georgia"/>
            <style xml:id="extra" tts:fontSize="30px"/>
            <style xml:id="bodyStyle" tts:color="#00FF00" tts:fontWeight="bold"/>
          </styling></head>
          <body style="bodyStyle"><div>
            <p begin="00:00:01.000" end="00:00:02.000" style="missing">Fallback</p>
            <p begin="00:00:03.000" end="00:00:04.000">Plain</p>
          </div></body>
        </tt>`
        const track = parseTtml(xml)
        expect(track.styles.some(s => s.Name === "Default")).toBe(true)
        expect(track.ttmlBodyStyleIds).toEqual(["bodyStyle"])
        expect(track.events[0].Style).toBe("bodyStyle")
        expect(track.events[1].Style).toBe("bodyStyle")
    })

    it("inherits xml:space=preserve from root/body/div", () => {
        const xml = `<tt xmlns="http://www.w3.org/ns/ttml" xml:space="preserve">
          <body><div><p begin="00:00:01.000" end="00:00:02.000">  a   b  </p></div></body>
        </tt>`
        expect(parseTtml(xml).events[0].Text).toBe("  a   b  ")
    })

    it("normalizes pretty-print whitespace unless xml:space=preserve", () => {
        const xml = `<tt xmlns="http://www.w3.org/ns/ttml">
          <body><div>
            <p begin="00:00:01.000" end="00:00:02.000">
              Hello
              <span>world</span>
            </p>
            <p begin="00:00:03.000" end="00:00:04.000" xml:space="preserve">  Kept   spaces  </p>
          </div></body>
        </tt>`
        const events = parseTtml(xml).events
        expect(events[0].Text).toBe("Hello world")
        expect(events[1].Text).toBe("  Kept   spaces  ")
    })
})
