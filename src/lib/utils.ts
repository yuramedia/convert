import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}

const BYTE_UNITS = ["Bytes", "KB", "MB", "GB", "TB"] as const

/**
 * Human-readable file size. Supports up to TB; larger values are clamped to
 * the last unit instead of overflowing into `undefined`.
 */
export function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 Bytes"
    const k = 1024
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), BYTE_UNITS.length - 1)
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + BYTE_UNITS[i]
}

/**
 * Trim ASCII whitespace while preserving non-breaking spaces (U+00A0)
 * produced by ASS \h — String.prototype.trim() would strip them.
 */
export function trimPreservingNbsp(str: string): string {
    return str.replace(/^[ \t\r\n\f\v\uFEFF]+|[ \t\r\n\f\v\uFEFF]+$/g, "")
}

/**
 * 0-based column index → spreadsheet-style letters (0 → "A", 25 → "Z", 26 → "AA", …)
 */
export function getColumnLetter(index: number): string {
    let letters = ""
    let n = index
    while (n >= 0) {
        letters = String.fromCharCode(65 + (n % 26)) + letters
        n = Math.floor(n / 26) - 1
    }
    return letters
}
