/**
 * Shared option types and defaults for export converters.
 *
 * Kept dependency-free so UI shells can import defaults without pulling
 * heavy implementation modules (xlsx-js-style, ytt pipeline) into the
 * initial bundle.
 */

// ─── Shared Types ────────────────────────────────────────────────────────────

export type TimecodeFormat = "time" | "smpte"

export interface FpsPreset {
    label: string
    value: number
}

export const FPS_PRESETS: FpsPreset[] = [
    { label: "23.976", value: 23.976023976 },
    { label: "24", value: 24 },
    { label: "25", value: 25 },
    { label: "29.97", value: 29.97002997 },
    { label: "30", value: 30 },
    { label: "50", value: 50 },
    { label: "59.94", value: 59.94005994 },
    { label: "60", value: 60 }
]

// ─── CSV ─────────────────────────────────────────────────────────────────────

export interface CsvExportOptions {
    useHtmlTags: boolean
    stripSigns?: boolean
    showIndex: boolean
    showStart: boolean
    showEnd: boolean
    showDuration: boolean
    showActor: boolean
    showStyle: boolean
    showLayer: boolean
    showText: boolean
    timecodeFormat?: TimecodeFormat
    fps?: number
}

export const DEFAULT_CSV_OPTIONS: Required<CsvExportOptions> = {
    useHtmlTags: true,
    stripSigns: false,
    showIndex: true,
    showStart: true,
    showEnd: true,
    showDuration: true,
    showActor: true,
    showStyle: false,
    showLayer: false,
    showText: true,
    timecodeFormat: "time",
    fps: 23.976023976
}

// ─── XLSX ────────────────────────────────────────────────────────────────────

export interface XlsxExportOptions {
    useHtmlTags: boolean
    stripSigns?: boolean
    showIndex: boolean
    showStart: boolean
    showEnd: boolean
    showDuration: boolean
    showActor: boolean
    showStyle: boolean
    showLayer: boolean
    showText: boolean
    combinedMode?: "sheets" | "single"
    timecodeFormat?: TimecodeFormat
    fps?: number
}

export const DEFAULT_XLSX_OPTIONS: Required<XlsxExportOptions> = {
    useHtmlTags: true,
    stripSigns: false,
    showIndex: true,
    showStart: true,
    showEnd: true,
    showDuration: true,
    showActor: true,
    showStyle: false,
    showLayer: false,
    showText: true,
    combinedMode: "sheets",
    timecodeFormat: "time",
    fps: 23.976023976
}

// ─── YTT ─────────────────────────────────────────────────────────────────────

export interface YttExportOptions {
    /** Background box opacity override: 0 = use style-derived value, >0 = force this opacity on all pens (default: 0) */
    wfo: number
    /** Convert pure white (#FFFFFF) to off-white (#FEFEFE) for YouTube Android compatibility (default: true) */
    useOffWhite: boolean
    /** Convert ASS \k karaoke tags to inline timed spans <s> (default: true) */
    convertKaraoke: boolean
    /** Convert ASS alignment (\an) and position (\pos) tags to window positions <wp> (default: true) */
    convertPositioning: boolean
    /** Apply YouTube player enhancement workarounds (italic prefetch, dark text hack, etc.) per YTSubConverter (default: true) */
    applyEnhancements: boolean
}

export const DEFAULT_YTT_OPTIONS: YttExportOptions = {
    wfo: 0,
    useOffWhite: true,
    convertKaraoke: true,
    convertPositioning: true,
    applyEnhancements: true
}

// ─── TTML / DFXP ─────────────────────────────────────────────────────────────

export type TtmlProfile = "ttml1" | "dfxp-basic" | "netflix"
export type TtmlTimeFormat = "clock" | "frames" | "seconds"

export interface TtmlExportOptions {
    /** Target TTML/DFXP profile. "netflix" emits Netflix Timed Text style guide output. */
    profile: TtmlProfile
    /** Output file extension (NetflixTimedText uses .dfxp). */
    extension: "ttml" | "dfxp"
    /** xml:lang value on the root <tt> element. */
    language: string
    /** begin/end time expression format. */
    timeFormat: TtmlTimeFormat
    /** Frame rate used for "frames" time format and ttp:frameRate. */
    fps: number
    /** Emit <head> <styling> and <layout> definitions. */
    includeStyling: boolean
}

export const TTML_PROFILES: { label: string; value: TtmlProfile; description: string }[] = [
    { label: "TTML 1.0", value: "ttml1", description: "Full TTML1 with styles and 9 regions" },
    { label: "DFXP Basic", value: "dfxp-basic", description: "SubtitleEdit DFXP Basic profile" },
    { label: "Netflix Timed Text", value: "netflix", description: "Netflix .dfxp style guide" }
]

/** Common BCP 47 language tags suggested in the xml:lang combobox (any valid tag is allowed). */
export const TTML_LANGUAGES: { code: string; label: string }[] = [
    { code: "en", label: "English" },
    { code: "en-US", label: "English (US)" },
    { code: "en-GB", label: "English (UK)" },
    { code: "ja", label: "Japanese" },
    { code: "ko", label: "Korean" },
    { code: "zh-Hans", label: "Chinese (Simplified)" },
    { code: "zh-Hant", label: "Chinese (Traditional)" },
    { code: "es", label: "Spanish" },
    { code: "fr", label: "French" },
    { code: "de", label: "German" },
    { code: "it", label: "Italian" },
    { code: "pt", label: "Portuguese" },
    { code: "pt-BR", label: "Portuguese (Brazil)" },
    { code: "id", label: "Indonesian" },
    { code: "ms", label: "Malay" },
    { code: "th", label: "Thai" },
    { code: "vi", label: "Vietnamese" },
    { code: "ar", label: "Arabic" },
    { code: "hi", label: "Hindi" },
    { code: "ru", label: "Russian" },
    { code: "nl", label: "Dutch" },
    { code: "pl", label: "Polish" },
    { code: "sv", label: "Swedish" },
    { code: "tr", label: "Turkish" }
]

export const DEFAULT_TTLM_OPTIONS: TtmlExportOptions = {
    profile: "ttml1",
    extension: "ttml",
    language: "en",
    timeFormat: "clock",
    fps: 23.976023976,
    includeStyling: true
}

// ─── Resample ────────────────────────────────────────────────────────────────

/** Resolution presets shared by the resampler UI. Lives here (not in
 *  resample-ts.ts) so UI shells don't pull the conversion engine into the
 *  initial bundle just to render a dropdown. */
export const RESOLUTION_PRESETS: { label: string; width: number; height: number }[] = [
    { label: "640×360 (nHD widescreen)", width: 640, height: 360 },
    { label: "640×480 (VGA fullscreen)", width: 640, height: 480 },
    { label: "720×480 (NTSC storage)", width: 720, height: 480 },
    { label: "848×480 (NTSC display 16:9)", width: 848, height: 480 },
    { label: "720×576 (PAL storage)", width: 720, height: 576 },
    { label: "1024×576 (PAL display 16:9)", width: 1024, height: 576 },
    { label: "1280×720 (HD 720p)", width: 1280, height: 720 },
    { label: "1920×1080 (FHD 1080p)", width: 1920, height: 1080 },
    { label: "2560×1440 (QHD 1440p)", width: 2560, height: 1440 },
    { label: "3840×2160 (4K UHD 2160p)", width: 3840, height: 2160 },
    { label: "1080×1920 (FHD vertical)", width: 1080, height: 1920 }
]
