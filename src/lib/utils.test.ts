import { describe, it, expect } from "bun:test"
import { formatBytes } from "./utils"

describe("formatBytes", () => {
    it("handles zero and invalid sizes", () => {
        expect(formatBytes(0)).toBe("0 Bytes")
        expect(formatBytes(-1)).toBe("0 Bytes")
        expect(formatBytes(Number.NaN)).toBe("0 Bytes")
    })

    it("formats bytes, KB and MB", () => {
        expect(formatBytes(512)).toBe("512 Bytes")
        expect(formatBytes(1024)).toBe("1 KB")
        expect(formatBytes(1536)).toBe("1.5 KB")
        expect(formatBytes(1024 ** 2)).toBe("1 MB")
    })

    it("formats GB and TB without overflowing to undefined", () => {
        expect(formatBytes(2 * 1024 ** 3)).toBe("2 GB")
        expect(formatBytes(1024 ** 4)).toBe("1 TB")
    })

    it("clamps sizes beyond TB to the largest unit", () => {
        expect(formatBytes(1024 ** 5)).toBe("1024 TB")
    })
})
