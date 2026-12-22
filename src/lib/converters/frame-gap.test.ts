import { describe, it, expect } from "bun:test"
import { convertNormalSrt } from "./normal-srt"
import { parseAss } from "../ass-parser"

describe("convertNormalSrt - Frame Gap & Snap", () => {
    const SAMPLE_ASS = `[Script Info]
ScriptType: v4.00+

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.00,0:00:02.00,Default,,0000,0000,0000,,Line 1
Dialogue: 0,0:00:02.10,0:00:03.00,Default,,0000,0000,0000,,Line 2
Dialogue: 0,0:00:03.05,0:00:04.00,Default,,0000,0000,0000,,Line 3
`

    // Isolate gap/snap pass from FixShortDisplayTimes (minDisplayMs = 0)
    const GAP_OPTS = { useHtmlTags: false, mergeDuplicates: false, stripEmptyLines: false, minDisplayMs: 0 }

    it("snaps lines together within threshold", () => {
        const track = parseAss(SAMPLE_ASS)
        // Gap between 1 & 2 is 100ms. Gap between 2 & 3 is 50ms.
        // Threshold 150ms should snap BOTH.
        const srt = convertNormalSrt(track, {
            ...GAP_OPTS,
            snapThreshold: 150,
            minGap: 0
        })

        // Line 1: 1000 -> 2100 (snapped to Line 2 start)
        expect(srt).toContain("00:00:01,000 --> 00:00:02,100")
        // Line 2: 2100 -> 3050 (snapped to Line 3 start)
        expect(srt).toContain("00:00:02,100 --> 00:00:03,050")
        // Line 3: 3050 -> 4000 (unchanged)
        expect(srt).toContain("00:00:03,050 --> 00:00:04,000")
    })

    it("enforces minimum gap by shortening previous line", () => {
        const track = parseAss(SAMPLE_ASS)
        // Gap between 2 & 3 is 50ms. minGap 100ms should shorten Line 2.
        const srt = convertNormalSrt(track, {
            ...GAP_OPTS,
            snapThreshold: 0,
            minGap: 100
        })

        // Line 2 starts at 2100ms. Line 3 starts at 3050ms.
        // New end for Line 2 should be 3050 - 100 = 2950ms.
        expect(srt).toContain("00:00:02,100 --> 00:00:02,950")
    })

    it("shortens to enforce minGap even when the result is below 200ms (#37)", () => {
        const SHORT_ASS = `[Script Info]
ScriptType: v4.00+
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.00,0:00:01.25,Default,,0000,0000,0000,,Short Line
Dialogue: 0,0:00:01.30,0:00:02.00,Default,,0000,0000,0000,,Next Line
`
        const track = parseAss(SHORT_ASS)
        // Gap is 50ms. minGap 100ms would set end to 1300-100 = 1200ms.
        // Duration is exactly 200ms.
        const srt = convertNormalSrt(track, {
            ...GAP_OPTS,
            snapThreshold: 0,
            minGap: 100
        })
        expect(srt).toContain("00:00:01,000 --> 00:00:01,200")
    })

    it("handles frame-based units for gap", () => {
        const track = parseAss(SAMPLE_ASS)
        // FPS 23.976 -> 1 frame is ~41.7ms
        // Gap between 2 & 3 is 50ms. minGap of 2 frames (~83ms) should shorten Line 2.
        const srt = convertNormalSrt(track, {
            ...GAP_OPTS,
            snapThreshold: 0,
            snapUnit: "ms",
            minGap: 2,
            gapUnit: "frames",
            fps: 24000 / 1001
        })

        // Line 3 start: 3050ms
        // Expected gap: 2 * (1000/23.976) = 83.41ms
        // New end: 3050 - 83.41 = 2966.59 -> 2967ms
        expect(srt).toContain("00:00:02,100 --> 00:00:02,967")
    })
})

describe("SubtitleEdit timing parity (#37, #38)", () => {
    const makeAss = (lines: [string, string, string][]) =>
        `[Script Info]
ScriptType: v4.00+
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
` +
        lines.map(([start, end, text]) => `Dialogue: 0,${start},${end},Default,,0,0,0,,${text}`).join("\n") +
        "\n"

    const opts = {
        useHtmlTags: false,
        mergeDuplicates: false,
        stripEmptyLines: false,
        fps: 25,
        snapUnit: "ms" as const,
        gapUnit: "ms" as const
    }

    it("applies FixShortGaps without silently skipping short cues (#37)", () => {
        const track = parseAss(
            makeAss([
                ["0:00:00.00", "0:00:00.15", "A"],
                ["0:00:00.20", "0:00:01.00", "B"]
            ])
        )
        const warnings: string[] = []
        const srt = convertNormalSrt(track, {
            ...opts,
            snapThreshold: 0,
            minGap: 100,
            minDisplayMs: 0,
            onTimingWarning: m => warnings.push(m)
        })
        // A shortened from 150ms to 100ms so the 100ms gap to B is respected
        expect(srt).toContain("00:00:00,000 --> 00:00:00,100")
        expect(srt).toContain("00:00:00,200 --> 00:00:01,000")
    })

    it("applies FixShortDisplayTimes to extend short cues when there is room (#37)", () => {
        const track = parseAss(
            makeAss([
                ["0:00:00.00", "0:00:00.15", "A"],
                ["0:00:00.20", "0:00:01.00", "B"]
            ])
        )
        const warnings: string[] = []
        const srt = convertNormalSrt(track, {
            ...opts,
            snapThreshold: 0,
            minGap: 100,
            minDisplayMs: 1000,
            onTimingWarning: m => warnings.push(m)
        })
        // A cannot reach 1000ms (no room before B) -> warned; B extended to 1200ms
        expect(warnings).toHaveLength(1)
        expect(warnings[0]).toContain("still too short")
        expect(srt).toContain("00:00:00,000 --> 00:00:00,100")
        expect(srt).toContain("00:00:00,200 --> 00:00:01,200")
    })

    it("extends short cue end before next start - minBetweenLines", () => {
        const track = parseAss(
            makeAss([
                ["0:00:01.00", "0:00:01.20", "Short"],
                ["0:00:04.00", "0:00:05.00", "Next"]
            ])
        )
        const srt = convertNormalSrt(track, {
            ...opts,
            enableFrameGap: true,
            snapThreshold: 0,
            minGap: 0,
            minDisplayMs: 1000
        })
        expect(srt).toContain("00:00:01,000 --> 00:00:02,000")
    })

    it("moves StartTime earlier when a short cue has no room to extend (#37)", () => {
        const track = parseAss(
            makeAss([
                ["0:00:01.20", "0:00:01.50", "Short"],
                ["0:00:02.00", "0:00:03.00", "Next"]
            ])
        )
        const srt = convertNormalSrt(track, {
            ...opts,
            enableFrameGap: true,
            snapThreshold: 0,
            minGap: 0,
            minDisplayMs: 1000,
            allowMoveStartTime: true
        })
        // minBetween = 24ms -> end = 2000 - 24 = 1976, start = 1976 - 1000 = 976
        expect(srt).toContain("00:00:00,976 --> 00:00:01,976")
    })

    it("applies minGap after legacy snap in both mode (#38)", () => {
        const track = parseAss(
            makeAss([
                ["0:00:01.00", "0:00:02.00", "A"],
                ["0:00:02.10", "0:00:03.00", "B"]
            ])
        )
        const srt = convertNormalSrt(track, {
            ...opts,
            frameGapMode: "both",
            snapThreshold: 150,
            minGap: 100,
            minDisplayMs: 0
        })
        // Snap would set A end = 2100, then FixShortGaps shortens to 2100 - 100 = 2000
        expect(srt).toContain("00:00:01,000 --> 00:00:02,000")
    })

    it("keeps snap as an explicit legacy non-SubtitleEdit option (#38)", () => {
        const track = parseAss(
            makeAss([
                ["0:00:00.00", "0:00:10.00", "A"],
                ["0:00:10.10", "0:00:11.00", "B"]
            ])
        )
        const srt = convertNormalSrt(track, {
            ...opts,
            frameGapMode: "de-framegap",
            snapThreshold: 1500,
            minDisplayMs: 0
        })
        // Legacy snap still closes the 100ms gap (explicitly non-SubtitleEdit)
        expect(srt).toContain("00:00:00,000 --> 00:00:10,100")
    })

    it("defaults to vendor 2-frame gap only (minDisplayMs = 0)", () => {
        const track = parseAss(
            makeAss([
                ["0:00:01.00", "0:00:02.00", "Short A"],
                ["0:00:02.04", "0:00:03.00", "B"],
                ["0:00:05.00", "0:00:05.10", "Short C"]
            ])
        )
        const srt = convertNormalSrt(track, {
            useHtmlTags: false,
            keepAlignment: false,
            enableFrameGap: true,
            minGap: 2,
            gapUnit: "frames",
            fps: 23.976023976,
            snapThreshold: 0
        })
        // Gap A->B was 40ms (~1 frame), shortened to 2 frames (~83ms)
        expect(srt).toContain("00:00:01,000 --> 00:00:01,957")
        // Short C (100ms) is NOT stretched because minDisplayMs defaults to 0
        expect(srt).toContain("00:00:05,000 --> 00:00:05,100")
    })

    it("never emits a negative end time when minGap exceeds next start (#39 review)", () => {
        const track = parseAss(
            makeAss([
                ["0:00:00.00", "0:00:00.05", "A"],
                ["0:00:00.06", "0:00:00.20", "B"]
            ])
        )
        const warnings: string[] = []
        const srt = convertNormalSrt(track, {
            ...opts,
            snapThreshold: 0,
            minGap: 100,
            minDisplayMs: 0,
            onTimingWarning: m => warnings.push(m)
        })
        expect(srt).toContain("00:00:00,000 --> 00:00:00,050")
        expect(srt).not.toContain("-->-")
        expect(warnings).toHaveLength(1)
        expect(warnings[0]).toContain("cannot enforce")
    })
})
