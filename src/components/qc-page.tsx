"use client"

import { useState, useCallback, useRef, useMemo } from "react"
import {
    ShieldCheck,
    FileSearch,
    Upload,
    FileText,
    X,
    Download,
    CheckCircle2,
    AlertTriangle,
    Info,
    RotateCcw,
    Settings2
} from "lucide-react"
import { AppHeader, PageShell } from "@/components/app-chrome"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { AssTrack } from "@/lib/ass-parser"
import type { SrtEntry } from "@/lib/srt-writer"
// Rule metadata is dependency-free; the analysis engine itself is dynamically
// imported at point-of-use (loadFile / handleRerun) to keep the island lean.
import {
    QC_RULES,
    DEFAULT_QC_OPTIONS,
    type QcIssue,
    type QcResult,
    type QcOptions,
    type QcCategory,
    type QcSeverity
} from "@/lib/qc-rules"

// ─── Types ───────────────────────────────────────────────────────────────────

interface LoadedFile {
    name: string
    track: AssTrack
    format: "ass" | "srt" | "ttml" | "dfxp" | "xml"
}

// ─── Severity config ─────────────────────────────────────────────────────────

const SEVERITY_CONFIG: Record<QcSeverity, { color: string; bg: string; icon: React.ReactNode; label: string }> = {
    error: {
        color: "text-destructive-foreground",
        bg: "bg-destructive/10 border-destructive/30",
        icon: <X size={14} className="text-destructive-foreground" />,
        label: "Error"
    },
    warning: {
        color: "text-warning",
        bg: "bg-warning/10 border-warning/30",
        icon: <AlertTriangle size={14} className="text-warning" />,
        label: "Warning"
    },
    info: {
        color: "text-info",
        bg: "bg-info/10 border-info/30",
        icon: <Info size={14} className="text-info" />,
        label: "Info"
    }
}

const CATEGORY_LABELS: Record<QcCategory, string> = {
    text: "Text",
    punctuation: "Punctuation",
    timing: "Timing",
    formatting: "Formatting",
    casing: "Casing"
}

/** O(1) rule lookups for rendered rows (instead of Array.find per row per render) */
const QC_RULES_MAP = new Map(QC_RULES.map(r => [r.id, r]))

// ─── Component ───────────────────────────────────────────────────────────────

export default function QcPage() {
    const [file, setFile] = useState<LoadedFile | null>(null)
    const [result, setResult] = useState<QcResult | null>(null)
    const [isDragOver, setIsDragOver] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [showSettings, setShowSettings] = useState(false)
    const [showDiff, setShowDiff] = useState(false)
    const [excludedIssues, setExcludedIssues] = useState<Set<string>>(new Set())
    const [options, setOptions] = useState<QcOptions>(DEFAULT_QC_OPTIONS)
    const [filterSeverity, setFilterSeverity] = useState<QcSeverity | "all">("all")
    const [filterCategory, setFilterCategory] = useState<QcCategory | "all">("all")
    const [page, setPage] = useState(1)
    const inputRef = useRef<HTMLInputElement>(null)

    // ─── File Handling ───────────────────────────────────────────────────────

    const loadFile = useCallback(
        async (rawFile: File) => {
            if (isLoading) return
            setIsLoading(true)
            try {
                // Engine + parsers are loaded on demand
                const [{ parseAss }, { parseSrt }, { isTtmlContent, parseTtml }, { runQualityCheck }] =
                    await Promise.all([
                        import("@/lib/ass-parser"),
                        import("@/lib/srt-parser"),
                        import("@/lib/ttml-parser"),
                        import("@/lib/qc-engine")
                    ])

                const text = await rawFile.text()
                const isSrt = /\.srt$/i.test(rawFile.name)
                const isTtml = /\.(dfxp|ttml|xml)$/i.test(rawFile.name)
                if (isTtml && !isTtmlContent(text)) {
                    alert(`"${rawFile.name}" is not a valid TTML/DFXP document.`)
                    return
                }
                const track = isTtml ? parseTtml(text) : isSrt ? parseSrt(text) : parseAss(text)
                const format: LoadedFile["format"] = isTtml
                    ? (rawFile.name.split(".").pop()?.toLowerCase() as "dfxp" | "ttml" | "xml")
                    : isSrt
                      ? "srt"
                      : "ass"
                const loaded: LoadedFile = { name: rawFile.name, track, format }
                setFile(loaded)

                // Run QC immediately
                const qcResult = runQualityCheck(track, options)
                setResult(qcResult)
                setExcludedIssues(new Set())
            } catch (err) {
                console.error("Failed to load subtitle file:", err)
                alert(`Failed to parse "${rawFile.name}". Please ensure it's a valid subtitle file.`)
            } finally {
                setIsLoading(false)
            }
        },
        [options, isLoading]
    )

    const handleDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault()
            setIsDragOver(false)
            const droppedFile = e.dataTransfer.files[0]
            if (droppedFile && /\.(ass|ssa|srt|dfxp|ttml|xml)$/i.test(droppedFile.name)) {
                loadFile(droppedFile)
            }
        },
        [loadFile]
    )

    const handleFileInput = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            const selected = e.target.files?.[0]
            if (selected) loadFile(selected)
        },
        [loadFile]
    )

    const handleRerun = useCallback(async () => {
        if (!file) return
        const { runQualityCheck } = await import("@/lib/qc-engine")
        const qcResult = runQualityCheck(file.track, options)
        setResult(qcResult)
        setExcludedIssues(new Set())
    }, [file, options])

    const handleClear = useCallback(() => {
        setFile(null)
        setResult(null)
        setExcludedIssues(new Set())
    }, [])

    // ─── Toggle Rules ────────────────────────────────────────────────────────

    const toggleRule = useCallback((ruleId: string) => {
        setOptions(prev => {
            const next = new Set(prev.enabledRules)
            if (next.has(ruleId)) {
                next.delete(ruleId)
            } else {
                next.add(ruleId)
            }
            return { ...prev, enabledRules: next }
        })
    }, [])

    const toggleIssueExclusion = useCallback((issueId: string) => {
        setExcludedIssues(prev => {
            const next = new Set(prev)
            if (next.has(issueId)) {
                next.delete(issueId)
            } else {
                next.add(issueId)
            }
            return next
        })
    }, [])

    // ─── Download Fixed File ─────────────────────────────────────────────────

    const handleDownload = useCallback(async () => {
        if (!result || !file) return

        // Apply only non-excluded fixes
        const fixedTrack = await applySelectiveFixes(file.track, result.issues, excludedIssues, options)
        let output: string
        let ext: string

        if (file.format === "srt") {
            const { writeSrt } = await import("@/lib/srt-writer")
            // Convert AssTrack events to SrtEntry[]
            const entries: SrtEntry[] = fixedTrack.events
                .filter(e => e.type === "Dialogue")
                .map((e, i) => ({
                    index: i + 1,
                    startMs: e.Start,
                    endMs: e.End,
                    text: e.Text.replace(/\\N/g, "\n")
                }))
            output = writeSrt(entries)
            ext = "srt"
        } else if (file.format === "ttml" || file.format === "dfxp" || file.format === "xml") {
            const { convertToTtml } = await import("@/lib/converters/ttml-export")
            const isDfxp = file.format === "dfxp"
            output = convertToTtml(fixedTrack, { profile: "ttml1", extension: isDfxp ? "dfxp" : "ttml" })
            ext = isDfxp ? "dfxp" : "ttml"
        } else {
            const { writeAss } = await import("@/lib/ass-writer")
            output = writeAss(fixedTrack)
            ext = "ass"
        }

        const blob = new Blob([output], { type: "text/plain;charset=utf-8" })
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        const baseName = file.name.replace(/\.[^/.]+$/, "")
        a.download = `${baseName}_fixed.${ext}`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
    }, [result, file, excludedIssues, options])

    // ─── Filtered issues ─────────────────────────────────────────────────────

    const filteredIssues = useMemo(
        () =>
            result
                ? result.issues.filter(issue => {
                      if (filterSeverity !== "all" && issue.severity !== filterSeverity) return false
                      if (filterCategory !== "all" && issue.category !== filterCategory) return false
                      return true
                  })
                : [],
        [result, filterSeverity, filterCategory]
    )

    const pageSize = 50
    const totalPages = Math.ceil(filteredIssues.length / pageSize) || 1

    // Reset to page 1 whenever the filters change so we never show a blank page
    const [lastFilterKey, setLastFilterKey] = useState(`${filterSeverity}|${filterCategory}`)
    const filterKey = `${filterSeverity}|${filterCategory}`
    if (filterKey !== lastFilterKey) {
        setLastFilterKey(filterKey)
        setPage(1)
    }

    const visibleIssues = filteredIssues.slice((page - 1) * pageSize, page * pageSize)

    // ─── Render ──────────────────────────────────────────────────────────────

    return (
        <PageShell
            current="qc"
            header={
                <AppHeader
                    title="Subtitle"
                    titleAccent="Quality Check"
                    description="Detect and auto-fix common subtitle errors. Client-side, zero server."
                    primaryIcon={<ShieldCheck size={18} />}
                    secondaryIcon={<FileSearch size={18} />}
                    accent="success"
                />
            }
        >
            <Input
                ref={inputRef}
                type="file"
                accept=".ass,.ssa,.srt,.dfxp,.ttml,.xml"
                className="hidden"
                onChange={handleFileInput}
            />
            {!file ? (
                <button
                    type="button"
                    aria-label="Upload subtitle file"
                    aria-busy={isLoading}
                    className={`w-full border-2 border-dashed rounded-xl transition-all duration-300 group ${
                        isDragOver
                            ? "border-success bg-success/5"
                            : "border-border bg-card hover:border-primary/50 hover:bg-muted/30"
                    } p-12 cursor-pointer flex flex-col items-center justify-center gap-2`}
                    onDragOver={e => {
                        e.preventDefault()
                        setIsDragOver(true)
                    }}
                    onDragLeave={() => setIsDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => inputRef.current?.click()}
                    onKeyDown={e => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            inputRef.current?.click()
                        }
                    }}
                >
                    {isLoading ? (
                        <Spinner className="size-5 text-success" />
                    ) : (
                        <div
                            className="w-10 h-10 rounded-full bg-muted border border-border flex items-center justify-center group-hover:scale-105 transition-transform"
                            aria-hidden="true"
                        >
                            <Upload
                                size={20}
                                className="text-muted-foreground group-hover:text-success transition-colors"
                            />
                        </div>
                    )}
                    <div className="space-y-0.5">
                        <p className="text-sm font-bold text-foreground">
                            {isDragOver ? "Drop your subtitle file" : "Upload Subtitle Files"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Drag and drop .ass, .ssa, .srt, .dfxp, .ttml here or click to browse
                        </p>
                    </div>
                </button>
            ) : (
                <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                    {/* File Info Bar */}
                    <Card className="p-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <FileText size={16} className="text-success" />
                                <span className="text-sm font-semibold text-foreground">{file.name}</span>
                                <Badge variant="outline" className="text-[10px] uppercase">
                                    {file.format}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                    {file.track.events.filter(e => e.type === "Dialogue").length} lines
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => setShowSettings(!showSettings)}
                                    aria-label="Toggle rule settings"
                                    title="Settings"
                                >
                                    <Settings2 size={14} />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={handleRerun}
                                    aria-label="Re-run quality check"
                                    title="Re-run quality check"
                                >
                                    <RotateCcw size={14} />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={handleClear}
                                    aria-label="Clear loaded file"
                                    title="Clear"
                                >
                                    <X size={14} />
                                </Button>
                            </div>
                        </div>
                    </Card>

                    {/* Settings Panel — FieldGroup layout like options-panel */}
                    {showSettings && (
                        <Card className="p-5 flex flex-col gap-6 animate-in fade-in slide-in-from-top-2 duration-300">
                            <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground leading-none">
                                QC Rules
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                                {(["text", "punctuation", "timing", "formatting", "casing"] as QcCategory[]).map(
                                    category => (
                                        <div key={category} className="space-y-1">
                                            <h4 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
                                                {CATEGORY_LABELS[category]}
                                            </h4>
                                            {QC_RULES.filter(r => r.category === category).map(rule => (
                                                <Field key={rule.id} orientation="horizontal" className="py-1">
                                                    <div className="flex-1 min-w-0">
                                                        <FieldLabel
                                                            htmlFor={`qc-rule-${rule.id}`}
                                                            className="text-xs font-medium text-foreground"
                                                        >
                                                            {rule.name}
                                                        </FieldLabel>
                                                        <FieldDescription className="text-[10px] leading-tight truncate">
                                                            {rule.description}
                                                        </FieldDescription>
                                                    </div>
                                                    <Switch
                                                        id={`qc-rule-${rule.id}`}
                                                        size="sm"
                                                        checked={options.enabledRules.has(rule.id)}
                                                        onCheckedChange={() => toggleRule(rule.id)}
                                                    />
                                                </Field>
                                            ))}
                                        </div>
                                    )
                                )}
                            </div>
                            <Separator />
                            <FieldGroup className="flex-row gap-6 flex-wrap">
                                <Field orientation="horizontal" className="flex-1 min-w-[180px]">
                                    <FieldLabel htmlFor="qc-max-line-length">Max line length</FieldLabel>
                                    <Input
                                        id="qc-max-line-length"
                                        type="number"
                                        className="w-20 h-8 text-center"
                                        value={options.maxLineLength}
                                        onChange={e =>
                                            setOptions(prev => ({
                                                ...prev,
                                                maxLineLength: parseInt(e.target.value) || 42
                                            }))
                                        }
                                    />
                                </Field>
                                <Field orientation="horizontal" className="flex-1 min-w-[180px]">
                                    <FieldLabel htmlFor="qc-min-gap-ms">Min gap (ms)</FieldLabel>
                                    <Input
                                        id="qc-min-gap-ms"
                                        type="number"
                                        className="w-20 h-8 text-center"
                                        value={options.minGapMs}
                                        onChange={e =>
                                            setOptions(prev => ({
                                                ...prev,
                                                minGapMs: parseInt(e.target.value) || 24
                                            }))
                                        }
                                    />
                                </Field>
                                <Field orientation="horizontal" className="flex-1 min-w-[180px]">
                                    <FieldLabel htmlFor="qc-convert-ellipsis">Convert ... → …</FieldLabel>
                                    <Switch
                                        id="qc-convert-ellipsis"
                                        size="sm"
                                        checked={options.convertEllipsis}
                                        onCheckedChange={v => setOptions(prev => ({ ...prev, convertEllipsis: v }))}
                                    />
                                </Field>
                            </FieldGroup>
                            <div className="flex justify-end">
                                <Button
                                    onClick={handleRerun}
                                    className="bg-success hover:bg-success/80 text-success-foreground font-bold px-6 h-9 text-sm"
                                >
                                    Re-run Check
                                </Button>
                            </div>
                        </Card>
                    )}

                    {/* Results */}
                    {result && (
                        <div className="space-y-6 animate-in fade-in duration-500">
                            {/* Stats Bar */}
                            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                                <StatCard label="Total Issues" value={result.stats.total} className="text-foreground" />
                                <StatCard
                                    label="Errors"
                                    value={result.stats.errors}
                                    className="text-destructive-foreground"
                                    onClick={() => {
                                        setFilterSeverity(filterSeverity === "error" ? "all" : "error")
                                        setPage(1)
                                    }}
                                    active={filterSeverity === "error"}
                                />
                                <StatCard
                                    label="Warnings"
                                    value={result.stats.warnings}
                                    className="text-warning"
                                    onClick={() => {
                                        setFilterSeverity(filterSeverity === "warning" ? "all" : "warning")
                                        setPage(1)
                                    }}
                                    active={filterSeverity === "warning"}
                                />
                                <StatCard
                                    label="Info"
                                    value={result.stats.info}
                                    className="text-info"
                                    onClick={() => {
                                        setFilterSeverity(filterSeverity === "info" ? "all" : "info")
                                        setPage(1)
                                    }}
                                    active={filterSeverity === "info"}
                                />
                                <StatCard label="Auto-fixable" value={result.stats.fixable} className="text-success" />
                            </div>
                            {/* Category filter pills and Show Diff toggle */}
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70 mr-1">
                                        Filter:
                                    </span>
                                    <ToggleGroup
                                        variant="outline"
                                        spacing={1}
                                        value={[filterCategory]}
                                        onValueChange={v =>
                                            v[0] && (setFilterCategory(v[0] as QcCategory | "all"), setPage(1))
                                        }
                                    >
                                        <ToggleGroupItem
                                            value="all"
                                            className="rounded-full px-3 py-1 text-[11px] font-semibold"
                                        >
                                            All
                                        </ToggleGroupItem>
                                        {(
                                            ["text", "punctuation", "timing", "formatting", "casing"] as QcCategory[]
                                        ).map(cat => (
                                            <ToggleGroupItem
                                                key={cat}
                                                value={cat}
                                                className="rounded-full px-3 py-1 text-[11px] font-semibold"
                                            >
                                                {CATEGORY_LABELS[cat]}
                                                {result.issues.filter(i => i.category === cat).length > 0 && (
                                                    <span className="ml-1.5 text-[9px] opacity-70">
                                                        {result.issues.filter(i => i.category === cat).length}
                                                    </span>
                                                )}
                                            </ToggleGroupItem>
                                        ))}
                                    </ToggleGroup>
                                </div>
                                <Field orientation="horizontal" className="w-auto">
                                    <FieldLabel
                                        htmlFor="qc-show-diff"
                                        className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground"
                                    >
                                        Show Diff
                                    </FieldLabel>
                                    <Switch
                                        id="qc-show-diff"
                                        size="sm"
                                        checked={showDiff}
                                        onCheckedChange={setShowDiff}
                                    />
                                </Field>
                            </div>

                            {/* Issues Table */}
                            {filteredIssues.length > 0 ? (
                                <div className="flex flex-col gap-2">
                                    <Card className="overflow-hidden p-0">
                                        <Table>
                                            <TableHeader>
                                                <TableRow className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:bg-transparent">
                                                    <TableHead className="w-12">Fix</TableHead>
                                                    <TableHead className="w-16">Line</TableHead>
                                                    <TableHead className="w-24">Severity</TableHead>
                                                    <TableHead className="w-32">Rule</TableHead>
                                                    <TableHead>Details</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {visibleIssues.map(issue => (
                                                    <IssueRow
                                                        key={issue.id}
                                                        issue={issue}
                                                        excluded={excludedIssues.has(issue.id)}
                                                        showDiff={showDiff}
                                                        onToggle={() => toggleIssueExclusion(issue.id)}
                                                    />
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </Card>
                                    {totalPages > 1 && (
                                        <div className="flex items-center justify-between px-3 py-2 text-xs text-muted-foreground bg-muted/40 rounded border border-border">
                                            <span>
                                                Showing {Math.min((page - 1) * pageSize + 1, filteredIssues.length)}–
                                                {Math.min(page * pageSize, filteredIssues.length)} of{" "}
                                                {filteredIssues.length} issues
                                            </span>
                                            <div className="flex items-center gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    disabled={page === 1}
                                                    onClick={() => setPage(p => Math.max(1, p - 1))}
                                                    className="h-7 px-2 text-xs"
                                                >
                                                    Previous
                                                </Button>
                                                <span className="px-2 font-mono text-foreground">
                                                    {page} / {totalPages}
                                                </span>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    disabled={page >= totalPages}
                                                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                                    className="h-7 px-2 text-xs"
                                                >
                                                    Next
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <Alert className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                                    <CheckCircle2 size={28} className="text-success" />
                                    <AlertTitle className="line-clamp-none text-sm font-semibold">
                                        {result.stats.total === 0
                                            ? "No issues found — your subtitle is clean!"
                                            : "No issues match current filters"}
                                    </AlertTitle>
                                    <AlertDescription className="text-xs">
                                        {result.stats.total === 0
                                            ? "SubtitleEdit-style checks found nothing to fix."
                                            : "Try adjusting the severity or category filters above."}
                                    </AlertDescription>
                                </Alert>
                            )}

                            {/* Action Bar */}
                            {result.stats.total > 0 && (
                                <div className="flex justify-end">
                                    <Button
                                        onClick={handleDownload}
                                        disabled={result.stats.fixable === 0}
                                        className="bg-success hover:bg-success/80 text-success-foreground font-bold px-6 h-11"
                                    >
                                        <Download size={16} />
                                        Download Fixed File
                                    </Button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
        </PageShell>
    )
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function StatCard({
    label,
    value,
    className,
    onClick,
    active
}: {
    label: string
    value: number
    className?: string
    onClick?: () => void
    active?: boolean
}) {
    return (
        <Button
            type="button"
            variant="outline"
            aria-pressed={active}
            onClick={onClick}
            disabled={!onClick}
            className={`h-auto flex-col gap-1 py-3 px-3 ${active ? "border-success/50 bg-success/5" : ""} ${
                onClick ? "cursor-pointer" : "cursor-default"
            } ${className ?? ""}`}
        >
            <span className={`text-2xl font-extrabold tabular-nums ${className ?? ""}`}>{value}</span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
        </Button>
    )
}

function IssueRow({
    issue,
    excluded,
    showDiff,
    onToggle
}: {
    issue: QcIssue
    excluded: boolean
    showDiff: boolean
    onToggle: () => void
}) {
    const sev = SEVERITY_CONFIG[issue.severity]
    const rule = QC_RULES_MAP.get(issue.ruleId)

    return (
        <TableRow className={excluded ? "opacity-40" : ""}>
            <TableCell>
                {issue.fixed !== null ? (
                    <Checkbox
                        checked={!excluded}
                        onCheckedChange={onToggle}
                        aria-label={`Apply fix: ${issue.message}`}
                    />
                ) : (
                    <span className="text-muted-foreground/50">—</span>
                )}
            </TableCell>
            <TableCell>
                <span className="text-xs font-mono text-muted-foreground">#{issue.lineIndex + 1}</span>
            </TableCell>
            <TableCell>
                <Badge variant="outline" className={`gap-1 text-[10px] font-bold uppercase ${sev.bg}`}>
                    {sev.icon}
                    {sev.label}
                </Badge>
            </TableCell>
            <TableCell>
                <span className="text-xs font-medium text-muted-foreground">{rule?.name || issue.ruleId}</span>
            </TableCell>
            <TableCell className="whitespace-normal">
                <p className="text-xs text-foreground">{issue.message}</p>
                {showDiff && (
                    <div className="mt-2 space-y-1">
                        {issue.fixed !== null ? (
                            <>
                                <div className="flex items-start gap-2">
                                    <span className="text-[10px] font-bold text-destructive-foreground/70 w-7 shrink-0 pt-0.5">
                                        OLD
                                    </span>
                                    <code className="text-[11px] font-mono text-destructive-foreground/80 bg-destructive/5 px-2 py-0.5 rounded break-all leading-relaxed">
                                        {displayText(issue.original)}
                                    </code>
                                </div>
                                <div className="flex items-start gap-2">
                                    <span className="text-[10px] font-bold text-success/70 w-7 shrink-0 pt-0.5">
                                        NEW
                                    </span>
                                    <code className="text-[11px] font-mono text-success/80 bg-success/5 px-2 py-0.5 rounded break-all leading-relaxed">
                                        {displayText(issue.fixed)}
                                    </code>
                                </div>
                            </>
                        ) : (
                            <div className="flex items-start gap-2">
                                <span className="text-[10px] font-bold text-muted-foreground/70 w-7 shrink-0 pt-0.5">
                                    LINE
                                </span>
                                <code className="text-[11px] font-mono text-muted-foreground bg-muted/40 px-2 py-0.5 rounded break-all leading-relaxed">
                                    {displayText(issue.original)}
                                </code>
                            </div>
                        )}
                    </div>
                )}
            </TableCell>
        </TableRow>
    )
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Display text with visible markers for whitespace */
function displayText(text: string): string {
    return text
}

/**
 * Apply selective fixes based on excluded issue IDs.
 * Returns a new cloned track with only non-excluded auto-fixes applied.
 */
async function applySelectiveFixes(
    originalTrack: AssTrack,
    issues: QcIssue[],
    excluded: Set<string>,
    options: QcOptions
): Promise<AssTrack> {
    // Loaded on demand — avoids pulling the QC engine into the initial island bundle.
    const { checkEventRules } = await import("@/lib/qc-engine")

    // Deep clone the track
    const track: AssTrack = {
        ...originalTrack,
        scriptInfo: { ...originalTrack.scriptInfo },
        styles: originalTrack.styles.map(s => ({ ...s, _raw: { ...s._raw } })),
        events: originalTrack.events.map(e => ({ ...e })),
        styleFormat: [...originalTrack.styleFormat],
        eventFormat: [...originalTrack.eventFormat],
        rawSections: originalTrack.rawSections.map(s => ({ ...s, lines: [...s.lines] }))
    }

    const candidateLines = new Set(
        issues.filter(issue => issue.fixed !== null && !excluded.has(issue.id)).map(issue => issue.lineIndex)
    )
    const indicesToRemove = new Set<number>()
    const MAX_FIX_PASSES = 10

    // Re-evaluate each line after every fix so multiple non-excluded fixes
    // can land without overwriting each other's stale text.
    for (const lineIndex of candidateLines) {
        const event = track.events[lineIndex]
        if (!event || event.type !== "Dialogue") continue
        let currentText = event.Text
        let shouldRemove = false

        for (let pass = 0; pass < MAX_FIX_PASSES; pass++) {
            const probe = { ...event, Text: currentText }
            const nextFix = checkEventRules(probe, lineIndex, options).find(
                issue => issue.fixed !== null && !excluded.has(issue.id)
            )
            if (!nextFix) break

            if (nextFix.ruleId === "remove-empty-lines" && nextFix.fixed === "") {
                shouldRemove = true
                break
            }
            currentText = nextFix.fixed!
        }

        if (shouldRemove) indicesToRemove.add(lineIndex)
        else if (currentText !== event.Text) {
            track.events[lineIndex] = { ...event, Text: currentText }
        }
    }

    if (indicesToRemove.size > 0) {
        track.events = track.events.filter((_, i) => !indicesToRemove.has(i))
    }

    return track
}
