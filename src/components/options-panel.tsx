"use client"

import { useState } from "react"
import { type ConversionMode } from "./mode-selector"
import { type NormalSrtOptions, YOUTUBE_SRT_PRESET } from "@/lib/converters/normal-srt"
import { type KeepTsOptions } from "@/lib/converters/keep-ts"
import { type ResampleOptions } from "@/lib/converters/resample-ts"
import {
    DEFAULT_TTLM_OPTIONS,
    DEFAULT_YTT_OPTIONS,
    RESOLUTION_PRESETS,
    FPS_PRESETS,
    TTML_LANGUAGES,
    TTML_PROFILES,
    type CsvExportOptions,
    type TtmlExportOptions,
    type XlsxExportOptions,
    type YttExportOptions
} from "@/lib/export-options"
import { Switch } from "@/components/ui/switch"
import { Input } from "@/components/ui/input"
import {
    Combobox,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxList
} from "@/components/ui/combobox"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel, FieldDescription } from "@/components/ui/field"
import { Button } from "@/components/ui/button"
import { FileCode2, Video } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"

interface CustomCheckboxProps {
    label: string
    checked: boolean
    onChange: (checked: boolean) => void
}

function CustomCheckbox({ label, checked, onChange }: CustomCheckboxProps) {
    return (
        <Field orientation="horizontal" className="w-auto py-1">
            <Checkbox id={`opt-${label}`} checked={checked} onCheckedChange={c => onChange(c === true)} />
            <FieldLabel htmlFor={`opt-${label}`} className="text-sm font-medium cursor-pointer select-none">
                {label}
            </FieldLabel>
        </Field>
    )
}

function FpsSelect({
    fps,
    onChange,
    defaultFps = 23.976023976
}: {
    fps: number | undefined
    onChange: (fps: number) => void
    defaultFps?: number
}) {
    const currentFps = fps ?? defaultFps
    const isPreset = FPS_PRESETS.some(p => Math.abs(p.value - currentFps) < 0.0001)
    const [fpsMode, setFpsMode] = useState<"preset" | "custom">(isPreset ? "preset" : "custom")
    const [prevFps, setPrevFps] = useState(fps)

    if (fps !== prevFps) {
        setPrevFps(fps)
        setFpsMode(isPreset ? "preset" : "custom")
    }

    return (
        <div className="flex flex-col gap-2">
            <Select
                value={(() => {
                    const preset = FPS_PRESETS.find(p => Math.abs(p.value - currentFps) < 0.0001)
                    return fpsMode === "preset" && preset ? preset.value.toString() : "custom"
                })()}
                onValueChange={v => {
                    if (v === "custom") {
                        setFpsMode("custom")
                    } else {
                        setFpsMode("preset")
                        onChange(parseFloat(v || "") || defaultFps)
                    }
                }}
            >
                <SelectTrigger className="w-[140px]">
                    <SelectValue>
                        {(() => {
                            const preset = FPS_PRESETS.find(p => Math.abs(p.value - currentFps) < 0.0001)
                            return fpsMode === "preset" && preset ? preset.label : "Custom"
                        })()}
                    </SelectValue>
                </SelectTrigger>
                <SelectContent>
                    <SelectGroup>
                        {FPS_PRESETS.map(p => (
                            <SelectItem key={p.value} value={p.value.toString()}>
                                {p.label}
                            </SelectItem>
                        ))}
                        <SelectItem value="custom">Custom</SelectItem>
                    </SelectGroup>
                </SelectContent>
            </Select>
            {fpsMode === "custom" && (
                <Input
                    type="number"
                    step="any"
                    value={fps ?? ""}
                    onChange={e => onChange(parseFloat(e.target.value) || 0)}
                    placeholder="Enter custom FPS"
                    className="w-[140px] animate-in slide-in-from-top-1 duration-200"
                />
            )}
        </div>
    )
}

interface OptionsPanelProps {
    mode: ConversionMode
    normalOptions: NormalSrtOptions
    setNormalOptions: (opts: NormalSrtOptions) => void
    keeptOptions: KeepTsOptions
    setKeeptOptions: (opts: KeepTsOptions) => void
    resampleOptions: ResampleOptions
    setResampleOptions: (opts: ResampleOptions) => void
    csvOptions: CsvExportOptions
    setCsvOptions: (opts: CsvExportOptions) => void
    xlsxOptions: XlsxExportOptions
    setXlsxOptions: (opts: XlsxExportOptions) => void
    yttOptions: YttExportOptions
    setYttOptions: (opts: YttExportOptions) => void
    ttmlOptions: TtmlExportOptions
    setTtmlOptions: (opts: TtmlExportOptions) => void
}

export default function OptionsPanel({
    mode,
    normalOptions,
    setNormalOptions,
    keeptOptions,
    setKeeptOptions,
    resampleOptions,
    setResampleOptions,
    csvOptions,
    setCsvOptions,
    xlsxOptions,
    setXlsxOptions,
    yttOptions,
    setYttOptions,
    ttmlOptions,
    setTtmlOptions
}: OptionsPanelProps) {
    const [fpsMode, setFpsMode] = useState<"preset" | "custom">(() => {
        const isPreset = FPS_PRESETS.some(p => Math.abs(p.value - (normalOptions.fps ?? 23.976023976)) < 0.0001)
        return isPreset ? "preset" : "custom"
    })
    const [prevFps, setPrevFps] = useState(normalOptions.fps)
    if (normalOptions.fps !== prevFps) {
        setPrevFps(normalOptions.fps)
        const isPreset = FPS_PRESETS.some(p => Math.abs(p.value - (normalOptions.fps ?? 23.976023976)) < 0.0001)
        setFpsMode(isPreset ? "preset" : "custom")
    }

    if (mode === "ttml") {
        const isNetflix = ttmlOptions.profile === "netflix"
        return (
            <Card className="animate-in fade-in duration-500">
                <CardHeader>
                    <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                        TTML / DFXP Settings
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="p-4 rounded-xl border border-warning/30 bg-warning/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-warning/10 text-warning">
                                <FileCode2 size={20} />
                            </div>
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                                    {isNetflix ? "Netflix Timed Text Preset" : "SubtitleEdit TTML / DFXP Compatibility"}
                                </h4>
                                <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                                    {isNetflix
                                        ? "Emits .dfxp with Netflix metadata, s1 style, topCenter/bottomCenter regions and <br/>."
                                        : "TTML1 styles/regions, DFXP Basic or Netflix profile with clock/frames/seconds timings."}
                                </p>
                            </div>
                        </div>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="shrink-0 text-xs border-warning/30 hover:bg-warning/10 hover:text-warning cursor-pointer"
                            onClick={() => setTtmlOptions(DEFAULT_TTLM_OPTIONS)}
                        >
                            Reset Defaults
                        </Button>
                    </div>

                    <FieldGroup>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>TTML Profile</FieldLabel>
                                <FieldDescription>
                                    Netflix forces .dfxp, clock timecodes and the Netflix style guide.
                                </FieldDescription>
                            </div>
                            <Select
                                value={ttmlOptions.profile}
                                onValueChange={v =>
                                    v && setTtmlOptions({ ...ttmlOptions, profile: v as TtmlExportOptions["profile"] })
                                }
                            >
                                <SelectTrigger className="w-[200px]">
                                    <SelectValue>
                                        {TTML_PROFILES.find(p => p.value === ttmlOptions.profile)?.label}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        {TTML_PROFILES.map(p => (
                                            <SelectItem key={p.value} value={p.value}>
                                                {p.label}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </Field>

                        <Field orientation="horizontal" className="pt-4 border-t">
                            <div className="flex-1">
                                <FieldLabel>File Extension</FieldLabel>
                                <FieldDescription>
                                    {isNetflix ? "Fixed to .dfxp for Netflix." : "Output file extension."}
                                </FieldDescription>
                            </div>
                            <Select
                                value={isNetflix ? "dfxp" : ttmlOptions.extension}
                                disabled={isNetflix}
                                onValueChange={v =>
                                    v && setTtmlOptions({ ...ttmlOptions, extension: v as "ttml" | "dfxp" })
                                }
                            >
                                <SelectTrigger className="w-[140px]">
                                    <SelectValue>.{isNetflix ? "dfxp" : ttmlOptions.extension}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="ttml">.ttml</SelectItem>
                                        <SelectItem value="dfxp">.dfxp</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </Field>

                        <Field orientation="horizontal" className="pt-4 border-t">
                            <div className="flex-1">
                                <FieldLabel>Time Expression Format</FieldLabel>
                                <FieldDescription>
                                    {isNetflix ? "Fixed to clock for Netflix." : "begin/end timecode syntax."}
                                </FieldDescription>
                            </div>
                            <Select
                                value={isNetflix ? "clock" : ttmlOptions.timeFormat}
                                disabled={isNetflix}
                                onValueChange={v =>
                                    v &&
                                    setTtmlOptions({ ...ttmlOptions, timeFormat: v as TtmlExportOptions["timeFormat"] })
                                }
                            >
                                <SelectTrigger className="w-[180px]">
                                    <SelectValue>
                                        {isNetflix
                                            ? "Clock (HH:MM:SS.mmm)"
                                            : ttmlOptions.timeFormat === "frames"
                                              ? "Frames (HH:MM:SS:FF)"
                                              : ttmlOptions.timeFormat === "seconds"
                                                ? "Seconds (12.345s)"
                                                : "Clock (HH:MM:SS.mmm)"}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="clock">Clock (HH:MM:SS.mmm)</SelectItem>
                                        <SelectItem value="frames">Frames (HH:MM:SS:FF)</SelectItem>
                                        <SelectItem value="seconds">Seconds (12.345s)</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </Field>

                        {!isNetflix && ttmlOptions.timeFormat === "frames" && (
                            <Field orientation="horizontal" className="pt-4 border-t">
                                <div className="flex-1">
                                    <FieldLabel>System FPS</FieldLabel>
                                    <FieldDescription>
                                        Declares ttp:frameRate for HH:MM:SS:FF timecodes.
                                    </FieldDescription>
                                </div>
                                <FpsSelect
                                    fps={ttmlOptions.fps}
                                    onChange={fps => setTtmlOptions({ ...ttmlOptions, fps })}
                                />
                            </Field>
                        )}

                        <Field orientation="horizontal" className="pt-4 border-t">
                            <div className="flex-1">
                                <FieldLabel htmlFor="ttml-language">xml:lang</FieldLabel>
                                <FieldDescription>
                                    Language code on the root &lt;tt&gt; element (BCP 47; custom tags allowed).
                                </FieldDescription>
                            </div>
                            <Combobox
                                items={TTML_LANGUAGES.map(lang => lang.code)}
                                value={ttmlOptions.language}
                                onValueChange={language => setTtmlOptions({ ...ttmlOptions, language: language ?? "" })}
                                inputValue={ttmlOptions.language}
                                onInputValueChange={language => setTtmlOptions({ ...ttmlOptions, language })}
                                filter={(code: string, query: string) => {
                                    const q = query.trim().toLowerCase()
                                    if (!q) return true
                                    const label = TTML_LANGUAGES.find(lang => lang.code === code)?.label ?? ""
                                    return code.toLowerCase().includes(q) || label.toLowerCase().includes(q)
                                }}
                                autoHighlight
                            >
                                <ComboboxInput
                                    id="ttml-language"
                                    className="w-[220px]"
                                    placeholder="e.g. en, ja, pt-BR"
                                    showClear
                                />
                                <ComboboxContent>
                                    <ComboboxEmpty>Use custom BCP 47 code</ComboboxEmpty>
                                    <ComboboxList>
                                        {code => (
                                            <ComboboxItem key={code} value={code}>
                                                <span className="font-mono text-xs text-muted-foreground">{code}</span>
                                                <span>{TTML_LANGUAGES.find(lang => lang.code === code)?.label}</span>
                                            </ComboboxItem>
                                        )}
                                    </ComboboxList>
                                </ComboboxContent>
                            </Combobox>
                        </Field>

                        {!isNetflix && (
                            <Field orientation="horizontal" className="pt-4 border-t">
                                <div className="flex-1">
                                    <FieldLabel>Emit &lt;head&gt; Styles &amp; Regions</FieldLabel>
                                    <FieldDescription>
                                        TTML1 only; DFXP Basic uses the single basic style.
                                    </FieldDescription>
                                </div>
                                <Switch
                                    checked={ttmlOptions.includeStyling}
                                    onCheckedChange={c => setTtmlOptions({ ...ttmlOptions, includeStyling: c })}
                                />
                            </Field>
                        )}
                    </FieldGroup>
                </CardContent>
            </Card>
        )
    }

    if (mode === "ytt") {
        return (
            <Card className="animate-in fade-in duration-500">
                <CardHeader>
                    <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                        YouTube Subtitle XML (.ytt) Settings
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="p-4 rounded-xl border border-warning/30 bg-warning/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-warning/10 text-warning">
                                <Video size={20} />
                            </div>
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                                    YouTube YTT Specification Active
                                </h4>
                                <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                                    Auto-enforces YouTube XML upload rules: Opacity 254 capping, #FEFEFE off-white fix,
                                    space hardening (\u00A0), &amp; iOS/Android dummy ID 0 headers.
                                </p>
                            </div>
                        </div>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="shrink-0 text-xs border-warning/30 hover:bg-warning/10 hover:text-warning cursor-pointer"
                            onClick={() => setYttOptions(DEFAULT_YTT_OPTIONS)}
                        >
                            Reset YouTube Defaults
                        </Button>
                    </div>

                    <FieldGroup>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <Field orientation="horizontal" className="col-span-1 md:col-span-2">
                                <div className="flex-1">
                                    <FieldLabel>Off-White Color Fix (#FEFEFE)</FieldLabel>
                                    <FieldDescription>
                                        Converts pure white (#FFFFFF) text to #FEFEFE for better shadow rendering on the
                                        YouTube Android app.
                                    </FieldDescription>
                                </div>
                                <Switch
                                    checked={yttOptions.useOffWhite}
                                    onCheckedChange={c => setYttOptions({ ...yttOptions, useOffWhite: c })}
                                />
                            </Field>

                            <Field orientation="horizontal" className="col-span-1 md:col-span-2 pt-4 border-t">
                                <div className="flex-1">
                                    <FieldLabel>Window Background Box Opacity</FieldLabel>
                                    <FieldDescription>
                                        Controls whether subtitle text appears with a background box (0 = transparent
                                        box, 255 = full box).
                                    </FieldDescription>
                                </div>
                                <Select
                                    value={String(yttOptions.wfo)}
                                    onValueChange={v =>
                                        setYttOptions({ ...yttOptions, wfo: parseInt(v ?? "0", 10) || 0 })
                                    }
                                >
                                    <SelectTrigger className="w-[180px]">
                                        <SelectValue>
                                            {yttOptions.wfo === 0 ? "Transparent (0)" : `Opaque (${yttOptions.wfo})`}
                                        </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectItem value="0">Transparent (0)</SelectItem>
                                            <SelectItem value="255">Opaque Box (255)</SelectItem>
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </Field>

                            <Field orientation="horizontal" className="col-span-1 md:col-span-2 pt-4 border-t">
                                <div className="flex-1">
                                    <FieldLabel>Convert Karaoke Timing (\k)</FieldLabel>
                                    <FieldDescription>
                                        Converts ASS karaoke tags into timed inline spans for YouTube karaoke captions.
                                    </FieldDescription>
                                </div>
                                <Switch
                                    checked={yttOptions.convertKaraoke}
                                    onCheckedChange={c => setYttOptions({ ...yttOptions, convertKaraoke: c })}
                                />
                            </Field>

                            <Field orientation="horizontal" className="col-span-1 md:col-span-2 pt-4 border-t">
                                <div className="flex-1">
                                    <FieldLabel>Convert Position &amp; Alignment (\an, \pos)</FieldLabel>
                                    <FieldDescription>
                                        Maps ASS screen alignment and \pos(x,y) coordinates to YouTube window position
                                        tags.
                                    </FieldDescription>
                                </div>
                                <Switch
                                    checked={yttOptions.convertPositioning}
                                    onCheckedChange={c => setYttOptions({ ...yttOptions, convertPositioning: c })}
                                />
                            </Field>
                        </div>
                    </FieldGroup>
                </CardContent>
            </Card>
        )
    }

    if (mode === "csv") {
        return (
            <Card className="animate-in fade-in duration-500">
                <CardHeader>
                    <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                        CSV Spreadsheet Settings
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <FieldGroup>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>HTML Tag Mapping</FieldLabel>
                                <FieldDescription>
                                    Convert basic ASS tags to HTML equivalents ({"<b>"}, etc.).
                                </FieldDescription>
                            </div>
                            <Switch
                                checked={csvOptions.useHtmlTags}
                                onCheckedChange={c => setCsvOptions({ ...csvOptions, useHtmlTags: c })}
                            />
                        </Field>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>Strip Typesetting / Signs</FieldLabel>
                                <FieldDescription>Remove signs and drawings based on position/styles.</FieldDescription>
                            </div>
                            <Switch
                                checked={csvOptions.stripSigns ?? false}
                                onCheckedChange={c => setCsvOptions({ ...csvOptions, stripSigns: c })}
                            />
                        </Field>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>Timecode Format</FieldLabel>
                                <FieldDescription>
                                    Format timestamps as Milliseconds (HH:MM:SS.mmm) or SMPTE Frames (HH:MM:SS:FF).
                                </FieldDescription>
                            </div>
                            <Select
                                value={csvOptions.timecodeFormat || "time"}
                                onValueChange={v =>
                                    setCsvOptions({ ...csvOptions, timecodeFormat: v as "time" | "smpte" })
                                }
                            >
                                <SelectTrigger className="w-[180px]">
                                    <SelectValue>
                                        {csvOptions.timecodeFormat === "smpte"
                                            ? "SMPTE (HH:MM:SS:FF)"
                                            : "Milliseconds (.mmm)"}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="time">Milliseconds (.mmm)</SelectItem>
                                        <SelectItem value="smpte">SMPTE (HH:MM:SS:FF)</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </Field>

                        {csvOptions.timecodeFormat === "smpte" && (
                            <Field orientation="horizontal" className="animate-in fade-in duration-200">
                                <div className="flex-1">
                                    <FieldLabel>Frame Rate (FPS)</FieldLabel>
                                    <FieldDescription>
                                        Frame rate used to calculate SMPTE frame numbers (FF).
                                    </FieldDescription>
                                </div>
                                <FpsSelect
                                    fps={csvOptions.fps}
                                    onChange={newFps => setCsvOptions({ ...csvOptions, fps: newFps })}
                                />
                            </Field>
                        )}

                        <div className="mt-4 pt-6 border-t border-border/50">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-3.5 gap-x-4 px-2">
                                <CustomCheckbox
                                    label="No."
                                    checked={csvOptions.showIndex}
                                    onChange={checked => setCsvOptions({ ...csvOptions, showIndex: checked })}
                                />
                                <CustomCheckbox
                                    label="Timecode In"
                                    checked={csvOptions.showStart}
                                    onChange={checked => setCsvOptions({ ...csvOptions, showStart: checked })}
                                />
                                <CustomCheckbox
                                    label="Timecode Out"
                                    checked={csvOptions.showEnd}
                                    onChange={checked => setCsvOptions({ ...csvOptions, showEnd: checked })}
                                />
                                <CustomCheckbox
                                    label="Duration"
                                    checked={csvOptions.showDuration}
                                    onChange={checked => setCsvOptions({ ...csvOptions, showDuration: checked })}
                                />
                                <CustomCheckbox
                                    label="Name"
                                    checked={csvOptions.showActor}
                                    onChange={checked => setCsvOptions({ ...csvOptions, showActor: checked })}
                                />
                                <CustomCheckbox
                                    label="Subtitle"
                                    checked={csvOptions.showText}
                                    onChange={checked => setCsvOptions({ ...csvOptions, showText: checked })}
                                />
                                <CustomCheckbox
                                    label="Style"
                                    checked={csvOptions.showStyle}
                                    onChange={checked => setCsvOptions({ ...csvOptions, showStyle: checked })}
                                />
                                <CustomCheckbox
                                    label="Layer"
                                    checked={csvOptions.showLayer}
                                    onChange={checked => setCsvOptions({ ...csvOptions, showLayer: checked })}
                                />
                            </div>
                        </div>
                    </FieldGroup>
                </CardContent>
            </Card>
        )
    }

    if (mode === "xlsx") {
        return (
            <Card className="animate-in fade-in duration-500">
                <CardHeader>
                    <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                        Excel Spreadsheet Settings
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <FieldGroup>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>HTML Tag Mapping</FieldLabel>
                                <FieldDescription>
                                    Convert basic ASS tags to HTML equivalents ({"<b>"}, etc.).
                                </FieldDescription>
                            </div>
                            <Switch
                                checked={xlsxOptions.useHtmlTags}
                                onCheckedChange={c => setXlsxOptions({ ...xlsxOptions, useHtmlTags: c })}
                            />
                        </Field>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>Strip Typesetting / Signs</FieldLabel>
                                <FieldDescription>Remove signs and drawings based on position/styles.</FieldDescription>
                            </div>
                            <Switch
                                checked={xlsxOptions.stripSigns ?? false}
                                onCheckedChange={c => setXlsxOptions({ ...xlsxOptions, stripSigns: c })}
                            />
                        </Field>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>Combined Export Mode</FieldLabel>
                                <FieldDescription>
                                    Structure multiple tracks as separate tabs or stacked in a single sheet.
                                </FieldDescription>
                            </div>
                            <Select
                                value={xlsxOptions.combinedMode || "sheets"}
                                onValueChange={v =>
                                    setXlsxOptions({ ...xlsxOptions, combinedMode: v as "sheets" | "single" })
                                }
                            >
                                <SelectTrigger className="w-[200px]">
                                    <SelectValue placeholder="Select mode">
                                        {xlsxOptions.combinedMode === "single"
                                            ? "Single Sheet (Stacked)"
                                            : "Separate Sheets (Tabs)"}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="sheets">Separate Sheets (Tabs)</SelectItem>
                                        <SelectItem value="single">Single Sheet (Stacked)</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </Field>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>Timecode Format</FieldLabel>
                                <FieldDescription>
                                    Format timestamps as Milliseconds (HH:MM:SS.mmm) or SMPTE Frames (HH:MM:SS:FF).
                                </FieldDescription>
                            </div>
                            <Select
                                value={xlsxOptions.timecodeFormat || "time"}
                                onValueChange={v =>
                                    setXlsxOptions({ ...xlsxOptions, timecodeFormat: v as "time" | "smpte" })
                                }
                            >
                                <SelectTrigger className="w-[180px]">
                                    <SelectValue>
                                        {xlsxOptions.timecodeFormat === "smpte"
                                            ? "SMPTE (HH:MM:SS:FF)"
                                            : "Milliseconds (.mmm)"}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="time">Milliseconds (.mmm)</SelectItem>
                                        <SelectItem value="smpte">SMPTE (HH:MM:SS:FF)</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </Field>

                        {xlsxOptions.timecodeFormat === "smpte" && (
                            <Field orientation="horizontal" className="animate-in fade-in duration-200">
                                <div className="flex-1">
                                    <FieldLabel>Frame Rate (FPS)</FieldLabel>
                                    <FieldDescription>
                                        Frame rate used to calculate SMPTE frame numbers (FF).
                                    </FieldDescription>
                                </div>
                                <FpsSelect
                                    fps={xlsxOptions.fps}
                                    onChange={newFps => setXlsxOptions({ ...xlsxOptions, fps: newFps })}
                                />
                            </Field>
                        )}

                        <div className="mt-4 pt-6 border-t border-border/50">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-3.5 gap-x-4 px-2">
                                <CustomCheckbox
                                    label="No."
                                    checked={xlsxOptions.showIndex}
                                    onChange={checked => setXlsxOptions({ ...xlsxOptions, showIndex: checked })}
                                />
                                <CustomCheckbox
                                    label="Timecode In"
                                    checked={xlsxOptions.showStart}
                                    onChange={checked => setXlsxOptions({ ...xlsxOptions, showStart: checked })}
                                />
                                <CustomCheckbox
                                    label="Timecode Out"
                                    checked={xlsxOptions.showEnd}
                                    onChange={checked => setXlsxOptions({ ...xlsxOptions, showEnd: checked })}
                                />
                                <CustomCheckbox
                                    label="Duration"
                                    checked={xlsxOptions.showDuration}
                                    onChange={checked => setXlsxOptions({ ...xlsxOptions, showDuration: checked })}
                                />
                                <CustomCheckbox
                                    label="Name"
                                    checked={xlsxOptions.showActor}
                                    onChange={checked => setXlsxOptions({ ...xlsxOptions, showActor: checked })}
                                />
                                <CustomCheckbox
                                    label="Subtitle"
                                    checked={xlsxOptions.showText}
                                    onChange={checked => setXlsxOptions({ ...xlsxOptions, showText: checked })}
                                />
                                <CustomCheckbox
                                    label="Style"
                                    checked={xlsxOptions.showStyle}
                                    onChange={checked => setXlsxOptions({ ...xlsxOptions, showStyle: checked })}
                                />
                                <CustomCheckbox
                                    label="Layer"
                                    checked={xlsxOptions.showLayer}
                                    onChange={checked => setXlsxOptions({ ...xlsxOptions, showLayer: checked })}
                                />
                            </div>
                        </div>
                    </FieldGroup>
                </CardContent>
            </Card>
        )
    }

    if (mode === "keepts") {
        return (
            <Card className="animate-in fade-in duration-500">
                <CardHeader>
                    <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                        Tag Preservation
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <FieldGroup>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>Explicit Alignment Injection</FieldLabel>
                                <FieldDescription>Inject \an2 tags into the output stream.</FieldDescription>
                            </div>
                            <Switch
                                checked={keeptOptions.injectAn2}
                                onCheckedChange={c => setKeeptOptions({ ...keeptOptions, injectAn2: c })}
                            />
                        </Field>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>Sign-First Ordering</FieldLabel>
                                <FieldDescription>
                                    Sort signs/TS before dialogue in SRT output so dialogue always renders on top
                                    (libass z-order).
                                </FieldDescription>
                            </div>
                            <Switch
                                checked={keeptOptions.signFirst}
                                onCheckedChange={c => setKeeptOptions({ ...keeptOptions, signFirst: c })}
                            />
                        </Field>
                    </FieldGroup>
                </CardContent>
            </Card>
        )
    }

    if (mode === "normal") {
        return (
            <Card className="animate-in fade-in duration-500">
                <CardHeader>
                    <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                        Normalization Settings
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-8">
                    <div className="p-4 rounded-xl border border-warning/30 bg-warning/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-warning/10 text-warning">
                                <Video size={20} />
                            </div>
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                                    YouTube SRT Preset
                                </h4>
                                <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                                    Applies optimal settings for YouTube SRT uploads (disables HTML tags,
                                    auto-uppercases sign/typesetting lines, merges signs with dialogue, merges
                                    duplicates).
                                </p>
                            </div>
                        </div>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="shrink-0 text-xs border-warning/30 hover:bg-warning/10 hover:text-warning cursor-pointer"
                            onClick={() =>
                                setNormalOptions({
                                    ...normalOptions,
                                    ...YOUTUBE_SRT_PRESET
                                })
                            }
                        >
                            Apply YouTube Preset
                        </Button>
                    </div>

                    <FieldGroup>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>HTML Tag Mapping</FieldLabel>
                                <FieldDescription>
                                    Convert ASS tags to {"<b>, <i>, <u>, <s>"} equivalents.
                                </FieldDescription>
                            </div>
                            <Switch
                                checked={normalOptions.useHtmlTags}
                                onCheckedChange={c => setNormalOptions({ ...normalOptions, useHtmlTags: c })}
                            />
                        </Field>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>Keep Alignment</FieldLabel>
                                <FieldDescription>
                                    Preserve \an alignment tags (e.g. \an8) from the .ass file in SRT output for
                                    libass-compatible players (mpv, VLC).
                                </FieldDescription>
                            </div>
                            <Switch
                                checked={normalOptions.keepAlignment ?? false}
                                onCheckedChange={c => setNormalOptions({ ...normalOptions, keepAlignment: c })}
                            />
                        </Field>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>Event Deduplication</FieldLabel>
                                <FieldDescription>Merge consecutive identical subtitle lines.</FieldDescription>
                            </div>
                            <Switch
                                checked={normalOptions.mergeDuplicates}
                                onCheckedChange={c => setNormalOptions({ ...normalOptions, mergeDuplicates: c })}
                            />
                        </Field>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>Empty Event Purge</FieldLabel>
                                <FieldDescription>Remove lines containing no visible text.</FieldDescription>
                            </div>
                            <Switch
                                checked={normalOptions.stripEmptyLines}
                                onCheckedChange={c => setNormalOptions({ ...normalOptions, stripEmptyLines: c })}
                            />
                        </Field>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>Strip Typesetting / Signs</FieldLabel>
                                <FieldDescription>
                                    Completely delete signs and typesetting lines. Keep unchecked to convert signs into
                                    clean plain text.
                                </FieldDescription>
                            </div>
                            <Switch
                                checked={normalOptions.stripSigns ?? false}
                                onCheckedChange={c => setNormalOptions({ ...normalOptions, stripSigns: c })}
                            />
                        </Field>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>Uppercase Signs</FieldLabel>
                                <FieldDescription>
                                    Convert detected sign/typesetting text to UPPERCASE in the output.
                                </FieldDescription>
                            </div>
                            <Switch
                                checked={normalOptions.uppercaseSigns ?? true}
                                onCheckedChange={c => setNormalOptions({ ...normalOptions, uppercaseSigns: c })}
                            />
                        </Field>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>Merge Sign Lines</FieldLabel>
                                <FieldDescription>
                                    Merge sign/typesetting lines with overlapping dialogue. Signs appear above dialogue
                                    wrapped in (parentheses), or UPPERCASE when combined with Uppercase Signs.
                                </FieldDescription>
                            </div>
                            <Switch
                                checked={normalOptions.mergeSignLines ?? false}
                                onCheckedChange={c => setNormalOptions({ ...normalOptions, mergeSignLines: c })}
                            />
                        </Field>
                        <Field orientation="horizontal">
                            <div className="flex-1">
                                <FieldLabel>Frame Gap</FieldLabel>
                                <FieldDescription>
                                    Enable SubtitleEdit-style FixShortGaps / FixShortDisplayTimes and optional legacy
                                    Snap.
                                </FieldDescription>
                            </div>
                            <Switch
                                checked={normalOptions.enableFrameGap ?? false}
                                onCheckedChange={c => setNormalOptions({ ...normalOptions, enableFrameGap: c })}
                            />
                        </Field>

                        {(normalOptions.enableFrameGap ?? false) && (
                            <Field
                                orientation="horizontal"
                                className="pl-6 border-l-2 border-primary/20 ml-2 animate-in slide-in-from-top-2 duration-200"
                            >
                                <div className="flex-1">
                                    <FieldLabel>Adjustment Mode</FieldLabel>
                                    <FieldDescription>
                                        Choose whether to apply Frame Gap or De-FrameGap.
                                    </FieldDescription>
                                </div>
                                <Select
                                    value={normalOptions.frameGapMode === "de-framegap" ? "de-framegap" : "frame-gap"}
                                    onValueChange={v =>
                                        setNormalOptions({
                                            ...normalOptions,
                                            frameGapMode: v as NormalSrtOptions["frameGapMode"]
                                        })
                                    }
                                >
                                    <SelectTrigger className="w-[180px]">
                                        <SelectValue>
                                            {normalOptions.frameGapMode === "de-framegap"
                                                ? "De-FrameGap Only"
                                                : "Frame Gap Only"}
                                        </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectItem value="de-framegap">De-FrameGap Only</SelectItem>
                                            <SelectItem value="frame-gap">Frame Gap Only</SelectItem>
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </Field>
                        )}
                    </FieldGroup>

                    {(normalOptions.enableFrameGap ?? false) && (
                        <div className="pt-6 border-t animate-in fade-in duration-300">
                            <FieldGroup className="flex-row gap-6">
                                <Field className="flex-1">
                                    <FieldLabel>System FPS</FieldLabel>
                                    <div className="flex flex-col gap-2">
                                        <Select
                                            value={(() => {
                                                const currentPreset = FPS_PRESETS.find(
                                                    p =>
                                                        Math.abs(p.value - (normalOptions.fps ?? 23.976023976)) < 0.0001
                                                )
                                                return fpsMode === "preset" && currentPreset
                                                    ? currentPreset.value.toString()
                                                    : "custom"
                                            })()}
                                            onValueChange={v => {
                                                if (v === "custom") {
                                                    setFpsMode("custom")
                                                } else {
                                                    setFpsMode("preset")
                                                    const fpsNum = parseFloat(v || "")
                                                    setNormalOptions({
                                                        ...normalOptions,
                                                        fps: fpsNum
                                                    })
                                                }
                                            }}
                                        >
                                            <SelectTrigger className="w-[140px]">
                                                <SelectValue>
                                                    {(() => {
                                                        const currentPreset = FPS_PRESETS.find(
                                                            p =>
                                                                Math.abs(
                                                                    p.value - (normalOptions.fps ?? 23.976023976)
                                                                ) < 0.0001
                                                        )
                                                        return fpsMode === "preset" && currentPreset
                                                            ? currentPreset.label
                                                            : "Custom"
                                                    })()}
                                                </SelectValue>
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    {FPS_PRESETS.map(p => (
                                                        <SelectItem key={p.value} value={p.value.toString()}>
                                                            {p.label}
                                                        </SelectItem>
                                                    ))}
                                                    <SelectItem value="custom">Custom</SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        {fpsMode === "custom" && (
                                            <Input
                                                type="number"
                                                step="any"
                                                value={normalOptions.fps ?? ""}
                                                onChange={e =>
                                                    setNormalOptions({
                                                        ...normalOptions,
                                                        fps: parseFloat(e.target.value) || 0
                                                    })
                                                }
                                                placeholder="Enter custom FPS"
                                                className="animate-in slide-in-from-top-1 duration-200"
                                            />
                                        )}
                                    </div>
                                </Field>

                                {normalOptions.frameGapMode === "de-framegap" ? (
                                    <Field className="flex-1 animate-in fade-in duration-200">
                                        <FieldLabel>De-FrameGap (Snap, legacy / non-SubtitleEdit)</FieldLabel>
                                        <div className="flex gap-2">
                                            <Input
                                                type="number"
                                                className="flex-1"
                                                value={normalOptions.snapThreshold ?? ""}
                                                onChange={e =>
                                                    setNormalOptions({
                                                        ...normalOptions,
                                                        snapThreshold: parseFloat(e.target.value) || 0
                                                    })
                                                }
                                                placeholder="0"
                                            />
                                            <Select
                                                value={normalOptions.snapUnit || "ms"}
                                                onValueChange={v =>
                                                    setNormalOptions({
                                                        ...normalOptions,
                                                        snapUnit: v as "ms" | "frames"
                                                    })
                                                }
                                            >
                                                <SelectTrigger className="w-[80px]">
                                                    <SelectValue>
                                                        {normalOptions.snapUnit === "frames" ? "fr" : "ms"}
                                                    </SelectValue>
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectGroup>
                                                        <SelectItem value="ms">ms</SelectItem>
                                                        <SelectItem value="frames">fr</SelectItem>
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </Field>
                                ) : (
                                    <Field className="flex-1 animate-in fade-in duration-200">
                                        <FieldLabel>Frame Gap (Min Gap)</FieldLabel>
                                        <div className="flex gap-2">
                                            <Input
                                                type="number"
                                                className="flex-1"
                                                value={normalOptions.minGap ?? ""}
                                                onChange={e =>
                                                    setNormalOptions({
                                                        ...normalOptions,
                                                        minGap: parseFloat(e.target.value) || 0
                                                    })
                                                }
                                                placeholder="0"
                                            />
                                            <Select
                                                value={normalOptions.gapUnit || "ms"}
                                                onValueChange={v =>
                                                    setNormalOptions({
                                                        ...normalOptions,
                                                        gapUnit: v as "ms" | "frames"
                                                    })
                                                }
                                            >
                                                <SelectTrigger className="w-[80px]">
                                                    <SelectValue>
                                                        {normalOptions.gapUnit === "frames" ? "fr" : "ms"}
                                                    </SelectValue>
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectGroup>
                                                        <SelectItem value="ms">ms</SelectItem>
                                                        <SelectItem value="frames">fr</SelectItem>
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </Field>
                                )}
                            </FieldGroup>

                            <div className="pt-4 border-t flex flex-col gap-3">
                                <Field orientation="horizontal">
                                    <div className="flex-1">
                                        <FieldLabel>Minimum Display Time (FixShortDisplayTimes)</FieldLabel>
                                        <FieldDescription>
                                            0 = off (vendor gap-only); 1000 ms = SubtitleEdit FixShortDisplayTimes.
                                        </FieldDescription>
                                    </div>
                                    <Input
                                        type="number"
                                        className="w-[100px]"
                                        value={normalOptions.minDisplayMs ?? 0}
                                        onChange={e =>
                                            setNormalOptions({
                                                ...normalOptions,
                                                minDisplayMs: parseFloat(e.target.value) || 0
                                            })
                                        }
                                    />
                                </Field>
                                <Field orientation="horizontal">
                                    <div className="flex-1">
                                        <FieldLabel>Allow Moving StartTime Earlier</FieldLabel>
                                        <FieldDescription>
                                            Shift a too-short cue earlier when there is no room to extend its end.
                                        </FieldDescription>
                                    </div>
                                    <Switch
                                        checked={normalOptions.allowMoveStartTime ?? true}
                                        onCheckedChange={c =>
                                            setNormalOptions({ ...normalOptions, allowMoveStartTime: c })
                                        }
                                    />
                                </Field>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        )
    }

    // Resample mode
    const currentResolution = `${resampleOptions.targetWidth}x${resampleOptions.targetHeight}`
    const matchesPreset = RESOLUTION_PRESETS.some(p => `${p.width}x${p.height}` === currentResolution)

    return (
        <Card className="animate-in fade-in duration-500">
            <CardHeader>
                <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Resampling Engine
                </CardTitle>
            </CardHeader>
            <CardContent>
                <FieldGroup>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <Field>
                            <FieldLabel>Target Preset</FieldLabel>
                            <Select
                                value={matchesPreset ? currentResolution : "custom"}
                                onValueChange={v => {
                                    if (!v || v === "custom") return
                                    const [w, h] = v.split("x").map(Number)
                                    setResampleOptions({ ...resampleOptions, targetWidth: w, targetHeight: h })
                                }}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select resolution">
                                        {(() => {
                                            const preset = RESOLUTION_PRESETS.find(
                                                p => `${p.width}x${p.height}` === currentResolution
                                            )
                                            return preset
                                                ? `${preset.label} (${preset.width}x${preset.height})`
                                                : "Custom Matrix"
                                        })()}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="custom">Custom Matrix</SelectItem>
                                        {RESOLUTION_PRESETS.map(p => (
                                            <SelectItem key={p.label} value={`${p.width}x${p.height}`}>
                                                {p.label} ({p.width}x{p.height})
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </Field>

                        <Field>
                            <FieldLabel>Output Format</FieldLabel>
                            <Select
                                value={resampleOptions.outputFormat}
                                onValueChange={v =>
                                    setResampleOptions({
                                        ...resampleOptions,
                                        outputFormat: v as "ass" | "srt"
                                    })
                                }
                            >
                                <SelectTrigger>
                                    <SelectValue>
                                        {resampleOptions.outputFormat === "ass" ? "ASS (.ass)" : "SRT (.srt)"}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="ass">ASS (.ass)</SelectItem>
                                        <SelectItem value="srt">SRT (.srt)</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </Field>

                        <Field className="col-span-1 md:col-span-2">
                            <FieldLabel>Custom Dimensions</FieldLabel>
                            <div className="flex items-center gap-4 max-w-full">
                                <Input
                                    type="number"
                                    min={0}
                                    value={resampleOptions.targetWidth || ""}
                                    onChange={e =>
                                        setResampleOptions({
                                            ...resampleOptions,
                                            targetWidth: Math.max(0, parseInt(e.target.value) || 0)
                                        })
                                    }
                                    placeholder="Width"
                                />
                                <span className="text-muted-foreground font-bold">×</span>
                                <Input
                                    type="number"
                                    min={0}
                                    value={resampleOptions.targetHeight || ""}
                                    onChange={e =>
                                        setResampleOptions({
                                            ...resampleOptions,
                                            targetHeight: Math.max(0, parseInt(e.target.value) || 0)
                                        })
                                    }
                                    placeholder="Height"
                                />
                            </div>
                        </Field>

                        {resampleOptions.outputFormat === "srt" ? (
                            <>
                                <Field orientation="horizontal" className="col-span-1 md:col-span-2 pt-6 border-t">
                                    <div className="flex-1">
                                        <FieldLabel>Explicit Alignment</FieldLabel>
                                        <FieldDescription>Force inject \\an2 tags.</FieldDescription>
                                    </div>
                                    <Switch
                                        checked={resampleOptions.injectAn2 ?? false}
                                        onCheckedChange={c => setResampleOptions({ ...resampleOptions, injectAn2: c })}
                                    />
                                </Field>
                                <Field orientation="horizontal" className="col-span-1 md:col-span-2">
                                    <div className="flex-1">
                                        <FieldLabel>Sign-First Ordering</FieldLabel>
                                        <FieldDescription>
                                            Sort signs/TS before dialogue so dialogue renders on top (libass z-order).
                                        </FieldDescription>
                                    </div>
                                    <Switch
                                        checked={resampleOptions.signFirst}
                                        onCheckedChange={c => setResampleOptions({ ...resampleOptions, signFirst: c })}
                                    />
                                </Field>
                            </>
                        ) : null}

                        <Field orientation="horizontal" className="col-span-1 md:col-span-2 pt-6 border-t">
                            <div className="flex-1">
                                <FieldLabel>Aspect Ratio Correction</FieldLabel>
                                <FieldDescription>
                                    Adjust rotation (\frz) and scaling (\fscx/y) for non-uniform resolution changes
                                    (e.g., anamorphic DVD).
                                </FieldDescription>
                            </div>
                            <Switch
                                checked={resampleOptions.compensateAspectRatio ?? true}
                                onCheckedChange={c =>
                                    setResampleOptions({ ...resampleOptions, compensateAspectRatio: c })
                                }
                            />
                        </Field>
                    </div>
                </FieldGroup>
            </CardContent>
        </Card>
    )
}
