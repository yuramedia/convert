import { type AssTrack } from "../ass-parser"
import { DEFAULT_TTLM_OPTIONS, type TtmlExportOptions } from "../export-options"
import { writeTtml } from "../ttml-writer"

export { DEFAULT_TTLM_OPTIONS }
export type { TtmlExportOptions }

/** Convert an AssTrack into TTML/DFXP XML for the selected profile (incl. Netflix). */
export function convertToTtml(track: AssTrack, options: Partial<TtmlExportOptions> = {}, title?: string): string {
    const opts: TtmlExportOptions = { ...DEFAULT_TTLM_OPTIONS, ...options }
    // Netflix Timed Text always uses .dfxp and clock-time HH:MM:SS.mmm
    if (opts.profile === "netflix") {
        opts.extension = "dfxp"
        opts.timeFormat = "clock"
        opts.includeStyling = false
    }
    return writeTtml(track, opts, title)
}
