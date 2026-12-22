import { describe, it, expect } from "bun:test"
import { parseAss } from "../ass-parser"
import { convertResampleTs } from "./resample-ts"

const SAMPLE_ASS = `[Script Info]
Title: Resample Test
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720
LayoutResX: 1920
LayoutResY: 1080
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,48,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,2,1,2,10,10,10,1
Style: Signs,Arial,30,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,2,0,1,3,2,8,20,20,15,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.00,0:00:05.00,Default,,0000,0000,0000,,Hello World
Dialogue: 0,0:00:05.00,0:00:10.00,Signs,,0010,0010,0005,,{\\pos(640,360)\\fs24\\bord3\\shad1.5\\blur2}Sign
Dialogue: 0,0:00:10.00,0:00:15.00,Signs,,0000,0000,0000,,{\\move(100,200,500,400,0,1000)\\fsp2}Moving
Dialogue: 0,0:00:15.00,0:00:20.00,Default,,0000,0000,0000,,{\\clip(100,50,600,350)}Clipped
Dialogue: 0,0:00:20.00,0:00:25.00,Default,,0000,0000,0000,,{\\org(640,360)\\frz45}Rotated
Dialogue: 0,0:00:25.00,0:00:30.00,Default,,0000,0000,0000,,{\\xbord2\\ybord3\\xshad1\\yshad2}Dir
Dialogue: 0,0:00:30.00,0:00:35.00,Default,,0000,0000,0000,,{\\t(0,500,\\fs48\\bord5)}Anim
Dialogue: 0,0:00:35.00,0:00:40.00,Signs,,0000,0000,0000,,{\\iclip(200,100,800,500)}IClip
Dialogue: 0,0:00:40.00,0:00:45.00,Default,,0000,0000,0000,,{\\be4\\fsp3}Effects
Dialogue: 0,0:00:45.00,0:00:50.00,Default,,0020,0030,0040,,Margins
Dialogue: 0,0:00:50.00,0:00:55.00,Signs,,0000,0000,0000,,{\\clip(1,m 100 200 l 300 400 500 200)}DrawClip
Dialogue: 0,0:00:52.00,0:00:57.00,Signs,,0000,0000,0000,,{\\clip(m 666 576 l 784 476 826 456)}ScalelessClip
Dialogue: 0,0:00:55.00,0:01:00.00,Default,,0000,0000,0000,,{\\t(0,1000,2,\\fs72\\blur5)}AccelAnim
Dialogue: 0,0:01:00.00,0:01:05.00,Default,,0000,0000,0000,,{\\fad(500,1000)}Fade
Dialogue: 0,0:01:05.00,0:01:10.00,Default,,0000,0000,0000,,{\\b1\\i1}BI{\\b0\\i0} N
Dialogue: 0,0:01:10.00,0:01:15.00,Default,,0000,0000,0000,,{\\clip()\\t(18,8819,\\clip())\\fs40}EmptyClip
Dialogue: 0,0:01:15.00,0:01:20.00,Signs,,0000,0000,0000,,{\\an9\\bord2\\pos(100,200)\\p1}m 0 0 l 100 0 100 100 0 100
`

const track = parseAss(SAMPLE_ASS)
const opts1080 = {
    sourceWidth: 1280,
    sourceHeight: 720,
    targetWidth: 1920,
    targetHeight: 1080,
    outputFormat: "ass" as const
}

// ─── Script Info ────────────────────────────────────────────────────────────

describe("resample — Script Info", () => {
    const result = parseAss(convertResampleTs(track, opts1080))

    it("updates PlayRes", () => {
        expect(result.scriptInfo.PlayResX).toBe(1920)
        expect(result.scriptInfo.PlayResY).toBe(1080)
    })

    it("scales LayoutRes proportionally", () => {
        expect(result.scriptInfo.LayoutResX).toBe(2880)
        expect(result.scriptInfo.LayoutResY).toBe(1620)
    })

    it("keeps LayoutRes=0 when not set", () => {
        const noLayout = SAMPLE_ASS.replace("LayoutResX: 1920\n", "").replace("LayoutResY: 1080\n", "")
        const r = parseAss(convertResampleTs(parseAss(noLayout), opts1080))
        expect(r.scriptInfo.LayoutResX).toBe(0)
        expect(r.scriptInfo.LayoutResY).toBe(0)
    })
})

// ─── Style scaling ──────────────────────────────────────────────────────────

describe("resample — Styles (1.5x)", () => {
    const result = parseAss(convertResampleTs(track, opts1080))
    const def = result.styles.find(s => s.Name === "Default")!
    const signs = result.styles.find(s => s.Name === "Signs")!

    it("scales FontSize by ry", () => {
        expect(def.FontSize).toBe(72) // 48*1.5
        expect(signs.FontSize).toBe(45) // 30*1.5
    })

    it("scales Spacing by rx", () => {
        expect(signs.Spacing).toBe(3) // 2*1.5
    })

    it("scales Outline by max(rx,ry)", () => {
        expect(def.Outline).toBe(3) // 2*1.5
    })

    it("scales Shadow by max(rx,ry)", () => {
        expect(def.Shadow).toBe(1.5) // 1*1.5
    })

    it("scales MarginL/R by rx", () => {
        expect(def.MarginL).toBe(15)
        expect(def.MarginR).toBe(15)
    })

    it("scales MarginV by ry", () => {
        expect(def.MarginV).toBe(15)
    })
})

// ─── Override tags ──────────────────────────────────────────────────────────

describe("resample — Override tags (1.5x)", () => {
    const result = parseAss(convertResampleTs(track, opts1080))

    it("scales \\pos(x,y)", () => {
        expect(result.events[1].Text).toContain("\\pos(960,540)")
    })

    it("scales \\fs", () => {
        expect(result.events[1].Text).toContain("\\fs36")
    })

    it("scales \\bord by max(rx,ry)", () => {
        expect(result.events[1].Text).toContain("\\bord4.5")
    })

    it("scales \\shad by max(rx,ry)", () => {
        expect(result.events[1].Text).toContain("\\shad2.25")
    })

    it("scales \\blur by max(rx,ry)", () => {
        expect(result.events[1].Text).toContain("\\blur3")
    })

    it("scales \\move preserving timing", () => {
        expect(result.events[2].Text).toContain("\\move(150,300,750,600,0,1000)")
    })

    it("scales \\fsp by rx", () => {
        expect(result.events[2].Text).toContain("\\fsp3")
    })

    it("scales \\clip rect", () => {
        expect(result.events[3].Text).toContain("\\clip(150,75,900,525)")
    })

    it("scales \\org", () => {
        expect(result.events[4].Text).toContain("\\org(960,540)")
    })

    it("scales \\xbord by rx, \\ybord by ry", () => {
        expect(result.events[5].Text).toContain("\\xbord3")
        expect(result.events[5].Text).toContain("\\ybord4.5")
    })

    it("scales \\xshad by rx, \\yshad by ry", () => {
        expect(result.events[5].Text).toContain("\\xshad1.5")
        expect(result.events[5].Text).toContain("\\yshad3")
    })

    it("scales \\iclip rect", () => {
        expect(result.events[7].Text).toContain("\\iclip(300,150,1200,750)")
    })

    it("scales \\be by max(rx,ry)", () => {
        expect(result.events[8].Text).toContain("\\be6")
    })

    it("does NOT scale \\fad timing", () => {
        expect(result.events[13].Text).toContain("\\fad(500,1000)")
    })

    it("passes through non-scalable tags", () => {
        expect(result.events[4].Text).toContain("\\frz45")
        expect(result.events[14].Text).toContain("\\b1")
        expect(result.events[14].Text).toContain("\\i1")
    })

    it("handles empty \\clip() without producing NaN", () => {
        const text = result.events[15].Text
        expect(text).not.toContain("NaN")
        expect(text).toContain("\\clip()")
        expect(text).toContain("\\fs60") // 40*1.5
    })
})

// ─── \\t() animation ────────────────────────────────────────────────────────

describe("resample — \\t() animation", () => {
    const result = parseAss(convertResampleTs(track, opts1080))

    it("preserves timing, scales inner tags", () => {
        expect(result.events[6].Text).toContain("\\t(0,500,\\fs72\\bord7.5)")
    })

    it("handles accel parameter", () => {
        expect(result.events[12].Text).toContain("\\t(0,1000,2,\\fs108\\blur7.5)")
    })
})

// ─── Drawing clips ──────────────────────────────────────────────────────────

describe("resample — Drawing clips", () => {
    const result = parseAss(convertResampleTs(track, opts1080))

    it("scales drawing coordinates in clip", () => {
        expect(result.events[10].Text).toContain("150 300")
        expect(result.events[10].Text).toContain("450 600")
    })

    it("scales drawing coordinates in \\p1 text segments", () => {
        // m 0 0 l 100 0 100 100 0 100 → m 0 0 l 150 0 150 150 0 150 (1.5x)
        const text = result.events[16].Text
        expect(text).toContain("\\p1")
        expect(text).toContain("150 0 150 150 0 150")
    })

    it("scales scale-less drawing clip (\\clip(m x y l ...))", () => {
        // \clip(m 666 576 l 784 476 826 456) → scale coords by 1.5x
        const text = result.events[11].Text
        expect(text).toContain("\\clip(")
        expect(text).toContain("999 864")
        expect(text).toContain("1176 714")
        expect(text).toContain("1239 684")
    })
})

// ─── Event margins ──────────────────────────────────────────────────────────

describe("resample — Event margins", () => {
    const result = parseAss(convertResampleTs(track, opts1080))

    it("scales event MarginL/R by rx", () => {
        expect(result.events[9].MarginL).toBe(30) // 20*1.5
        expect(result.events[9].MarginR).toBe(45) // 30*1.5
    })

    it("scales event MarginV by ry", () => {
        expect(result.events[9].MarginV).toBe(60) // 40*1.5
    })
})

// ─── Anamorphic ─────────────────────────────────────────────────────────────

describe("resample — Anamorphic (rx≠ry)", () => {
    const anaOpts = {
        sourceWidth: 1280,
        sourceHeight: 720,
        targetWidth: 1920,
        targetHeight: 720,
        outputFormat: "ass" as const
    }
    const result = parseAss(convertResampleTs(track, anaOpts))

    it("FontSize scales by ry only (unchanged)", () => {
        expect(result.styles.find(s => s.Name === "Default")!.FontSize).toBe(48)
    })

    it("MarginL scales by rx=1.5", () => {
        expect(result.styles.find(s => s.Name === "Default")!.MarginL).toBe(15)
    })

    it("MarginV scales by ry=1.0 (unchanged)", () => {
        expect(result.styles.find(s => s.Name === "Default")!.MarginV).toBe(10)
    })

    it("\\pos x scales by rx, y by ry", () => {
        expect(result.events[1].Text).toContain("\\pos(960,360)")
    })

    it("adjusts \\frz for non-uniform scaling", () => {
        // \frz45 with rx=1.5, ry=1.0
        // new_angle = atan2(1.0 * sin(45), 1.5 * cos(45)) = atan2(0.707, 1.0605) = 33.69
        expect(result.events[4].Text).toContain("\\frz33.69")
    })

    it("scales \\fscx and \\fscy", () => {
        const withScale = `[Events]\nDialogue: 0,0:00:00.00,0:00:05.00,Default,,0,0,0,,{\\fscx100\\fscy100}Test`
        const res = convertResampleTs(parseAss(withScale), anaOpts)
        expect(res).toContain("\\fscx150") // 100 * (1.5 / 1.0)
        expect(res).toContain("\\fscy100") // 100 (unchanged)

        // Test with ry != 1.0
        const anaOpts2 = {
            ...anaOpts,
            targetHeight: 360 // ry = 0.5, rx = 1.5
        }
        const res2 = convertResampleTs(parseAss(withScale), anaOpts2)
        expect(res2).toContain("\\fscx300") // 100 * (1.5 / 0.5)
        expect(res2).toContain("\\fscy100") // 100 (unchanged)
    })

    it("scales \\fax and \\fay", () => {
        const withShear = `[Events]\nDialogue: 0,0:00:00.00,0:00:05.00,Default,,0,0,0,,{\\fax0.5\\fay0.5}Test`
        const res = convertResampleTs(parseAss(withShear), anaOpts)
        // rx=1.5, ry=1.0
        // fax_new = 0.5 * (1.0 / 1.5) = 0.33
        // fay_new = 0.5 * (1.5 / 1.0) = 0.75
        expect(res).toContain("\\fax0.33")
        expect(res).toContain("\\fay0.75")
    })
})

// ─── SRT output ─────────────────────────────────────────────────────────────

describe("resample — SRT output", () => {
    const srt = convertResampleTs(track, { ...opts1080, outputFormat: "srt" })

    it("outputs valid SRT format", () => {
        expect(srt).toContain("1\n")
        expect(srt).toContain("-->")
    })

    it("contains resampled tags", () => {
        expect(srt).toContain("\\pos(960,540)")
    })
})

// ─── Does not mutate original ───────────────────────────────────────────────

describe("resample — Immutability", () => {
    it("does not mutate original track", () => {
        const original = parseAss(SAMPLE_ASS)
        const origPlayResX = original.scriptInfo.PlayResX
        const origFontSize = original.styles[0].FontSize

        convertResampleTs(original, opts1080)

        expect(original.scriptInfo.PlayResX).toBe(origPlayResX)
        expect(original.styles[0].FontSize).toBe(origFontSize)
    })
})

// ─── Bug fixes ──────────────────────────────────────────────────────────────

describe("resample — Bug fixes", () => {
    it("prioritizes track's own PlayResX/PlayResY over global fallback options", () => {
        // Track has 640x360 PlayRes, but options specify 1920x1080 source width/height.
        // It should use 640x360 as source and scale up to 1280x720 (2x scaling).
        const track640 = parseAss(`[Script Info]
PlayResX: 640
PlayResY: 360

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.00,0:00:05.00,Default,,0000,0000,0000,,{\\pos(100,200)}Test`)

        const res = convertResampleTs(track640, {
            sourceWidth: 1920,
            sourceHeight: 1080,
            targetWidth: 1280,
            targetHeight: 720,
            outputFormat: "ass"
        })

        // If it used 640x360 -> 1280x720, scaling factor rx=ry=2. \pos(100,200) -> \pos(200,400)
        // If it used 1920x1080 -> 1280x720, scaling factor rx=ry=0.667. \pos(100,200) -> \pos(66.67,133.33)
        expect(res).toContain("\\pos(200,400)")
    })

    it("safely handles empty tag values without producing NaN", () => {
        const trackWithEmptyTag = parseAss(`[Script Info]
PlayResX: 640
PlayResY: 360

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.00,0:00:05.00,Default,,0000,0000,0000,,{\\blur\\bord\\shad\\be\\pos(100,200)}Test`)

        const res = convertResampleTs(trackWithEmptyTag, {
            sourceWidth: 640,
            sourceHeight: 360,
            targetWidth: 1280,
            targetHeight: 720,
            outputFormat: "ass"
        })

        expect(res).not.toContain("NaN")
        expect(res).toContain("\\blur")
        expect(res).toContain("\\bord")
        expect(res).toContain("\\shad")
        expect(res).toContain("\\be")
    })
})

describe("relative \\fs resampling (#29)", () => {
    it("keeps +/- relative font-size values unchanged while scaling absolute ones", () => {
        const ass = `[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,48,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,1,2,10,10,10,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.00,0:00:05.00,Default,,0,0,0,,{\\fs+20}Bigger{\\fs-10}Smaller{\\fs36}Absolute
`
        const res = convertResampleTs(parseAss(ass), {
            sourceWidth: 1920,
            sourceHeight: 1080,
            targetWidth: 1280,
            targetHeight: 720,
            outputFormat: "ass"
        })
        expect(res).toContain("\\fs+20")
        expect(res).toContain("\\fs-10")
        expect(res).toContain("\\fs24")
        expect(res).not.toContain("\\fs13.33")
    })
})

describe("invalid drawing clip validation (#32)", () => {
    it("does not rescale invalid vector clip commands", () => {
        const ass = `[Script Info]
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,48,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,1,2,10,10,10,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.00,0:00:05.00,Default,,0,0,0,,{\\clip(1,l 100 200 300 400)}Bad clip
`
        const res = convertResampleTs(parseAss(ass), {
            sourceWidth: 1280,
            sourceHeight: 720,
            targetWidth: 1920,
            targetHeight: 1080,
            outputFormat: "ass"
        })
        expect(res).toContain("\\clip(1,l 100 200 300 400)")
        expect(res).not.toContain("l 150 300 450 600")
    })
})
