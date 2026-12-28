"use client"

import { Copy, Download, Check, FileCode, AlertCircle, Table2, Code, Pencil } from "lucide-react"
import { useState, useMemo, useCallback, useRef, useEffect } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { type QueuedFile } from "./file-dropzone"
import { parseSrtCues, parseSrtTimestamp, tryParseSrtTimestamp } from "@/lib/srt-parser"
import { formatSrtTimestamp, writeSrt, type SrtEntry } from "@/lib/srt-writer"
import { cn } from "@/lib/utils"

interface OutputPreviewProps {
    files: QueuedFile[]
    activePreviewId: string | null
    onSelectPreview: (id: string) => void
    onDownloadAll: () => void
    onDownloadCombined?: () => void
    onUpdateOutput?: (fileId: string, newContent: string) => void
    onUpdateXlsxData?: (fileId: string, newData: Record<string, string | number>[]) => void
}

// ─── Editable Cell Component ─────────────────────────────────────────────────

interface EditableCellProps {
    value: string
    onCommit: (newValue: string) => void
    className?: string
    isTimecode?: boolean
    multiline?: boolean
    /** Wrap long values instead of truncating them to one line */
    wrap?: boolean
    /** When false, committing an empty value reverts the edit instead of saving it */
    required?: boolean
    ariaLabel?: string
}

function EditableCell({
    value,
    onCommit,
    className = "",
    isTimecode = false,
    multiline = false,
    wrap = false,
    required = false,
    ariaLabel
}: EditableCellProps) {
    const [editing, setEditing] = useState(false)
    const [editValue, setEditValue] = useState(value)
    const [modified, setModified] = useState(false)
    const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null)

    useEffect(() => {
        if (editing && inputRef.current) {
            inputRef.current.focus()
            inputRef.current.select()
        }
    }, [editing])

    const [prevValue, setPrevValue] = useState(value)
    if (value !== prevValue) {
        setPrevValue(value)
        if (!editing) {
            setEditValue(value)
            setModified(false)
        }
    }

    const startEditing = useCallback(() => setEditing(true), [])

    const handleCellKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                startEditing()
            }
        },
        [startEditing]
    )

    const commit = useCallback(() => {
        const trimmed = editValue.trim()
        if (trimmed !== value) {
            // Validate timecode format if this is a timecode cell.
            // tryParse distinguishes invalid input from a genuine 00:00:00,000.
            if (isTimecode && tryParseSrtTimestamp(trimmed) === null) {
                setEditValue(value)
                setEditing(false)
                return
            }
            // Required cells (e.g. subtitle text) cannot be emptied — an empty
            // text would make writeSrt silently drop the whole cue.
            if (required && trimmed === "") {
                setEditValue(value)
                setEditing(false)
                return
            }
            onCommit(trimmed)
            setModified(true)
        }
        setEditing(false)
    }, [editValue, value, onCommit, isTimecode, required])

    const cancel = useCallback(() => {
        setEditValue(value)
        setEditing(false)
    }, [value])

    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault()
                cancel()
            } else if (e.key === "Enter" && !multiline) {
                e.preventDefault()
                commit()
            } else if (e.key === "Enter" && multiline && !e.shiftKey) {
                e.preventDefault()
                commit()
            }
        },
        [commit, cancel, multiline]
    )

    if (editing) {
        const sharedProps = {
            value: editValue,
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setEditValue(e.target.value),
            onBlur: commit,
            onKeyDown: handleKeyDown,
            autoComplete: "off" as const,
            spellCheck: false,
            className: cn("h-8", isTimecode && "font-mono tabular-nums")
        }

        return (
            <TableCell className={cn("p-0", className)}>
                {multiline ? (
                    <Textarea
                        ref={inputRef as React.RefObject<HTMLTextAreaElement>}
                        {...sharedProps}
                        rows={Math.max(2, editValue.split("\n").length)}
                        className={cn(sharedProps.className, "min-h-[2rem] resize-y rounded-none border-primary/50")}
                    />
                ) : (
                    <Input
                        ref={inputRef as React.RefObject<HTMLInputElement>}
                        type="text"
                        {...sharedProps}
                        className={cn(sharedProps.className, "rounded-none border-primary/50")}
                    />
                )}
            </TableCell>
        )
    }

    return (
        <TableCell className={cn("group/cell relative p-0", className, modified && "bg-primary/5")}>
            <Button
                type="button"
                variant="ghost"
                onClick={startEditing}
                onKeyDown={handleCellKeyDown}
                aria-label={ariaLabel ?? "Edit cell"}
                title="Click to edit"
                className={cn(
                    "block h-auto w-full justify-start rounded-none px-3 py-3 text-left font-normal",
                    wrap ? "whitespace-normal" : "whitespace-nowrap"
                )}
            >
                <span
                    className={cn(
                        wrap ? "block whitespace-pre-wrap break-words" : "truncate",
                        isTimecode && "font-mono tabular-nums"
                    )}
                >
                    {value || <span className="italic text-muted-foreground/60">empty</span>}
                </span>
                <Pencil
                    size={10}
                    className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground/50 opacity-0 group-hover/cell:opacity-100 transition-opacity"
                    aria-hidden="true"
                />
            </Button>
        </TableCell>
    )
}

// ─── SRT Table View ──────────────────────────────────────────────────────────

interface SrtTableEntry {
    index: number
    startMs: number
    endMs: number
    text: string
}

interface SrtTableViewProps {
    entries: SrtTableEntry[]
    onUpdate: (entries: SrtTableEntry[]) => void
}

function SrtTableView({ entries, onUpdate }: SrtTableViewProps) {
    const [page, setPage] = useState(1)
    const pageSize = 100
    const totalPages = Math.ceil(entries.length / pageSize) || 1

    const [lastTotalPages, setLastTotalPages] = useState(totalPages)
    if (totalPages !== lastTotalPages) {
        setLastTotalPages(totalPages)
        if (page > totalPages) setPage(totalPages)
    }

    const visibleEntries = useMemo(() => {
        const start = (page - 1) * pageSize
        return entries.slice(start, start + pageSize).map((entry, idx) => ({ entry, globalIndex: start + idx }))
    }, [entries, page])

    const handleCellEdit = useCallback(
        (rowIdx: number, field: keyof SrtTableEntry, newValue: string) => {
            const updated = [...entries]
            const entry = { ...updated[rowIdx] }

            if (field === "startMs") {
                entry.startMs = parseSrtTimestamp(newValue)
            } else if (field === "endMs") {
                entry.endMs = parseSrtTimestamp(newValue)
            } else if (field === "text") {
                entry.text = newValue
            }

            updated[rowIdx] = entry
            onUpdate(updated)
        },
        [entries, onUpdate]
    )

    if (entries.length === 0) {
        return (
            <Empty>
                <EmptyHeader>
                    <EmptyTitle>No entries to display</EmptyTitle>
                    <EmptyDescription>Convert a subtitle file to see editable cues here.</EmptyDescription>
                </EmptyHeader>
            </Empty>
        )
    }

    return (
        <div className="flex flex-col gap-2">
            <div className="rounded-lg border bg-card max-h-[450px] overflow-y-auto">
                <Table className="table-fixed min-w-[600px] text-xs" aria-label="Editable subtitle preview">
                    <TableHeader>
                        <TableRow className="bg-muted/50 hover:bg-muted/50 sticky top-0 z-10 backdrop-blur-md">
                            <TableHead className="p-3 font-bold uppercase tracking-wider border-r w-[50px] text-center">
                                No.
                            </TableHead>
                            <TableHead className="p-3 font-bold uppercase tracking-wider border-r w-[140px]">
                                Timecode In
                            </TableHead>
                            <TableHead className="p-3 font-bold uppercase tracking-wider border-r w-[140px]">
                                Timecode Out
                            </TableHead>
                            <TableHead className="p-3 font-bold uppercase tracking-wider">Subtitle</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {visibleEntries.map(({ entry, globalIndex }) => (
                            <TableRow key={`${entry.index}-${globalIndex}`} className="hover:bg-muted/20">
                                <TableCell className="p-3 text-muted-foreground/70 text-center font-mono tabular-nums border-r">
                                    {entry.index}
                                </TableCell>
                                <EditableCell
                                    value={formatSrtTimestamp(entry.startMs)}
                                    onCommit={v => handleCellEdit(globalIndex, "startMs", v)}
                                    className="text-muted-foreground border-r"
                                    isTimecode
                                    ariaLabel={`Edit start timecode of row ${entry.index}`}
                                />
                                <EditableCell
                                    value={formatSrtTimestamp(entry.endMs)}
                                    onCommit={v => handleCellEdit(globalIndex, "endMs", v)}
                                    className="text-muted-foreground border-r"
                                    isTimecode
                                    ariaLabel={`Edit end timecode of row ${entry.index}`}
                                />
                                <EditableCell
                                    value={entry.text}
                                    onCommit={v => handleCellEdit(globalIndex, "text", v)}
                                    className="text-muted-foreground"
                                    multiline
                                    wrap
                                    required
                                    ariaLabel={`Edit subtitle text of row ${entry.index}`}
                                />
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
            {totalPages > 1 && (
                <PaginationBar
                    page={page}
                    totalPages={totalPages}
                    start={(page - 1) * pageSize + 1}
                    end={Math.min(page * pageSize, entries.length)}
                    total={entries.length}
                    onChange={setPage}
                />
            )}
        </div>
    )
}

// ─── XLSX Table View (Editable) ──────────────────────────────────────────────

interface XlsxTableViewProps {
    data: Record<string, string | number>[]
    headers: string[]
    onUpdate: (data: Record<string, string | number>[]) => void
    fileName: string
}

function xlsxColumnClass(header: string): string {
    const h = header.toLowerCase()
    if (h === "no.") return "w-[50px]"
    if (h.includes("timecode")) return "w-[128px]"
    if (h === "duration") return "w-[104px]"
    if (h === "name") return "w-[96px]"
    if (h === "style") return "w-[88px]"
    if (h === "layer") return "w-[56px]"
    return ""
}

function XlsxTableView({ data, headers, onUpdate, fileName }: XlsxTableViewProps) {
    const [page, setPage] = useState(1)
    const pageSize = 100
    const totalPages = Math.ceil(data.length / pageSize) || 1

    const [lastTotalPages, setLastTotalPages] = useState(totalPages)
    if (totalPages !== lastTotalPages) {
        setLastTotalPages(totalPages)
        if (page > totalPages) setPage(totalPages)
    }

    const visibleRows = useMemo(() => {
        const start = (page - 1) * pageSize
        return data.slice(start, start + pageSize).map((row, idx) => ({ row, globalIndex: start + idx }))
    }, [data, page])

    const handleCellEdit = useCallback(
        (rowIdx: number, header: string, newValue: string) => {
            const updated = [...data]
            updated[rowIdx] = { ...updated[rowIdx], [header]: newValue }
            onUpdate(updated)
        },
        [data, onUpdate]
    )

    return (
        <div className="flex flex-col gap-2">
            <div className="rounded-lg border bg-card max-h-[450px] overflow-y-auto">
                <Table
                    className={cn("table-fixed text-xs", headers.length > 6 ? "min-w-[900px]" : "min-w-[640px]")}
                    aria-label={`Editable preview of ${fileName}`}
                >
                    <TableHeader>
                        <TableRow className="bg-muted/50 hover:bg-muted/50 sticky top-0 z-10 backdrop-blur-md">
                            {headers.map(h => (
                                <TableHead
                                    key={h}
                                    className={cn(
                                        "p-3 font-bold uppercase tracking-wider border-r last:border-0",
                                        xlsxColumnClass(h)
                                    )}
                                >
                                    {h}
                                </TableHead>
                            ))}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {visibleRows.map(({ row, globalIndex }) => (
                            <TableRow key={globalIndex} className="hover:bg-muted/20">
                                {headers.map(h => {
                                    const isTimecodeCol = /timecode|time/i.test(h)
                                    const isTextCol = /subtitle|text/i.test(h)
                                    return (
                                        <EditableCell
                                            key={h}
                                            value={String(row[h] ?? "")}
                                            onCommit={v => handleCellEdit(globalIndex, h, v)}
                                            className="text-muted-foreground border-r last:border-0"
                                            isTimecode={isTimecodeCol}
                                            multiline={isTextCol}
                                            wrap={isTextCol}
                                        />
                                    )
                                })}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
            {totalPages > 1 && (
                <PaginationBar
                    page={page}
                    totalPages={totalPages}
                    start={(page - 1) * pageSize + 1}
                    end={Math.min(page * pageSize, data.length)}
                    total={data.length}
                    onChange={setPage}
                />
            )}
        </div>
    )
}

function PaginationBar({
    page,
    totalPages,
    start,
    end,
    total,
    onChange
}: {
    page: number
    totalPages: number
    start: number
    end: number
    total: number
    onChange: (page: number) => void
}) {
    return (
        <div className="flex items-center justify-between px-3 py-2 text-xs text-muted-foreground bg-muted/30 rounded-md border">
            <span>
                Showing {start}–{end} of {total} rows
            </span>
            <div className="flex items-center gap-1">
                <Button
                    variant="ghost"
                    size="sm"
                    disabled={page === 1}
                    onClick={() => onChange(Math.max(1, page - 1))}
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
                    onClick={() => onChange(Math.min(totalPages, page + 1))}
                    className="h-7 px-2 text-xs"
                >
                    Next
                </Button>
            </div>
        </div>
    )
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function OutputPreview({
    files,
    activePreviewId,
    onSelectPreview,
    onDownloadAll,
    onDownloadCombined,
    onUpdateOutput,
    onUpdateXlsxData
}: OutputPreviewProps) {
    const [copied, setCopied] = useState(false)
    const [copyFailed, setCopyFailed] = useState(false)
    const [viewMode, setViewMode] = useState<"table" | "raw">("table")
    const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

    useEffect(() => {
        return () => {
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
        }
    }, [])

    const convertedFiles = useMemo(() => files.filter(f => f.status === "converted"), [files])

    const activeFile = useMemo(() => {
        return files.find(f => f.id === activePreviewId && f.status === "converted")
    }, [files, activePreviewId])

    // Always derive the extension/MIME from the format that produced this
    // output — the active conversion mode may have changed since then.
    const outputFormat = activeFile?.outputFormat ?? "srt"

    const srtEntries = useMemo((): SrtTableEntry[] => {
        if (!activeFile || outputFormat === "xlsx") return []
        const content = activeFile.outputContent || ""
        if (!content) return []

        if (outputFormat === "srt") {
            const cues = parseSrtCues(content)
            return cues.map(c => ({
                index: c.index,
                startMs: c.startMs,
                endMs: c.endMs,
                text: c.text.replace(/\n/g, "\\N")
            }))
        }
        return []
    }, [activeFile, outputFormat])

    const { lineCount, sizeKb, displayContent, isTruncated } = useMemo(() => {
        if (!activeFile) return { lineCount: 0, sizeKb: "0.0", displayContent: "", isTruncated: false }

        if (outputFormat === "xlsx") {
            const count = activeFile.xlsxData?.length || 0
            const size = activeFile.xlsxBuffer
                ? (activeFile.xlsxBuffer.byteLength / 1024).toFixed(1)
                : activeFile.xlsxData
                  ? (new TextEncoder().encode(JSON.stringify(activeFile.xlsxData)).length / 1024).toFixed(1)
                  : "0.0"
            return { lineCount: count, sizeKb: size, displayContent: "", isTruncated: false }
        }

        const content = activeFile.outputContent || ""
        if (!content) return { lineCount: 0, sizeKb: "0.0", displayContent: "", isTruncated: false }

        const lines = content.split("\n")
        const count = lines.length
        const size = (new TextEncoder().encode(content).length / 1024).toFixed(1)

        const MAX_DISPLAY_LINES = 1000
        const isTruncated = count > MAX_DISPLAY_LINES
        const displayContent = isTruncated ? lines.slice(0, MAX_DISPLAY_LINES).join("\n") : content

        return { lineCount: count, sizeKb: size, displayContent, isTruncated }
    }, [activeFile, outputFormat])

    const xlsxHeaders = useMemo(() => {
        if (!activeFile || !activeFile.xlsxData || activeFile.xlsxData.length === 0) return []
        return Object.keys(activeFile.xlsxData[0])
    }, [activeFile])

    const MAX_RAW_ROWS = 1000
    const rawXlsxContent = useMemo(() => {
        if (!activeFile?.xlsxData) return { text: "", truncated: false, total: 0 }
        const rows = activeFile.xlsxData
        const visible = rows.slice(0, MAX_RAW_ROWS)
        return {
            text: visible.map(row => xlsxHeaders.map(h => String(row[h] ?? "")).join("\t")).join("\n"),
            truncated: rows.length > MAX_RAW_ROWS,
            total: rows.length
        }
    }, [activeFile, xlsxHeaders])

    const handleCopy = async () => {
        if (!activeFile) return
        try {
            await navigator.clipboard.writeText(activeFile.outputContent)
            setCopied(true)
            setCopyFailed(false)
        } catch (err) {
            console.error("Failed to copy text", err)
            setCopied(false)
            setCopyFailed(true)
        }
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
        copyTimerRef.current = setTimeout(() => {
            setCopied(false)
            setCopyFailed(false)
        }, 2000)
    }

    const handleDownload = async () => {
        if (!activeFile) return
        let blob: Blob
        if (outputFormat === "xlsx" && activeFile.xlsxData) {
            try {
                const { regenerateXlsxBuffer } = await import("@/lib/converters/xlsx-export")
                const buffer = regenerateXlsxBuffer(activeFile.xlsxData, activeFile.name)
                blob = new Blob([buffer as BlobPart], {
                    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                })
            } catch (err) {
                console.error("Failed to generate Excel workbook:", err)
                if (activeFile.xlsxBuffer) {
                    blob = new Blob([activeFile.xlsxBuffer as BlobPart], {
                        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    })
                } else {
                    return
                }
            }
        } else {
            blob = new Blob([activeFile.outputContent], { type: "text/plain" })
        }

        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        const baseName = activeFile.name.replace(/\.[^/.]+$/, "")
        a.download = `${baseName}.${outputFormat}`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
    }

    const handleSrtEntriesUpdate = useCallback(
        (updated: SrtTableEntry[]) => {
            if (!activeFile || !onUpdateOutput) return
            const srtEntries: SrtEntry[] = updated.map(e => ({
                index: e.index,
                startMs: e.startMs,
                endMs: e.endMs,
                text: e.text.replace(/\\N/g, "\n")
            }))
            onUpdateOutput(activeFile.id, writeSrt(srtEntries))
        },
        [activeFile, onUpdateOutput]
    )

    const handleXlsxDataUpdate = useCallback(
        (updated: Record<string, string | number>[]) => {
            if (!activeFile || !onUpdateXlsxData) return
            onUpdateXlsxData(activeFile.id, updated)
        },
        [activeFile, onUpdateXlsxData]
    )

    if (convertedFiles.length === 0 || !activeFile) return null

    const hasTableView = outputFormat === "srt" || outputFormat === "xlsx"

    return (
        <Card className="overflow-hidden flex flex-col mt-8 shadow-xl" as="section" aria-label="Output preview">
            <div aria-live="polite" aria-atomic="true" className="sr-only">
                {copied ? "Output copied to clipboard." : copyFailed ? "Failed to copy output." : ""}
            </div>

            {/* Header info */}
            <div className="flex items-center justify-between p-4 border-b bg-muted/20">
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <FileCode size={16} className="text-primary" aria-hidden="true" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">Output Preview</h3>
                    </div>
                    <div className="hidden sm:flex items-center gap-3" aria-hidden="true">
                        <span className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-widest">
                            {outputFormat === "srt" && viewMode === "table"
                                ? `${srtEntries.length} rows`
                                : `${lineCount} ${outputFormat === "xlsx" ? "rows" : "lines"}`}
                        </span>
                        <span className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-widest">
                            {sizeKb} KB
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    {hasTableView && (
                        <ToggleGroup
                            variant="outline"
                            spacing={0}
                            value={[viewMode]}
                            onValueChange={v => v[0] && setViewMode(v[0] as "table" | "raw")}
                            className="mr-1"
                        >
                            <ToggleGroupItem
                                value="table"
                                aria-label="Table view"
                                className="px-3 h-8 text-[10px] font-bold uppercase tracking-wider"
                            >
                                <Table2 size={12} aria-hidden="true" />
                                Table
                            </ToggleGroupItem>
                            <ToggleGroupItem
                                value="raw"
                                aria-label="Raw text view"
                                className="px-3 h-8 text-[10px] font-bold uppercase tracking-wider"
                            >
                                <Code size={12} aria-hidden="true" />
                                Raw
                            </ToggleGroupItem>
                        </ToggleGroup>
                    )}

                    {convertedFiles.length > 1 && (
                        <>
                            {outputFormat === "xlsx" && onDownloadCombined && (
                                <Button
                                    onClick={onDownloadCombined}
                                    variant="outline"
                                    size="sm"
                                    className="h-9 px-4 text-xs font-bold"
                                >
                                    <Download size={14} aria-hidden="true" />
                                    Download Combined Excel
                                </Button>
                            )}
                            <Button
                                onClick={onDownloadAll}
                                variant="outline"
                                size="sm"
                                aria-label={`Download all ${convertedFiles.length} converted files`}
                                className="h-9 px-4 text-xs font-bold"
                            >
                                <Download size={14} aria-hidden="true" />
                                {outputFormat === "xlsx" ? "Download All (Zip/Individual)" : "Download All"}
                            </Button>
                        </>
                    )}
                    {outputFormat !== "xlsx" && (
                        <Button
                            onClick={handleCopy}
                            variant="outline"
                            size="sm"
                            aria-label={copied ? "Copied to clipboard" : "Copy output to clipboard"}
                            className="h-9 px-4 text-xs font-bold"
                        >
                            {copied ? (
                                <Check size={14} className="text-success" aria-hidden="true" />
                            ) : (
                                <Copy size={14} aria-hidden="true" />
                            )}
                            {copied ? "Copied" : "Copy"}
                        </Button>
                    )}
                    <Button
                        onClick={handleDownload}
                        size="sm"
                        aria-label={`Download ${activeFile.name} as .${outputFormat}`}
                        className="h-9 px-4 text-xs font-bold"
                    >
                        <Download size={14} aria-hidden="true" />
                        Download
                    </Button>
                </div>
            </div>

            {/* Tab selector for multiple converted files */}
            {convertedFiles.length > 1 && (
                <div
                    role="tablist"
                    aria-label="Converted files"
                    className="flex gap-2 p-2 border-b bg-card overflow-x-auto scrollbar-thin"
                >
                    {convertedFiles.map(f => (
                        <Button
                            key={f.id}
                            role="tab"
                            variant="ghost"
                            size="sm"
                            aria-selected={f.id === activePreviewId}
                            onClick={() => onSelectPreview(f.id)}
                            className={cn(
                                "px-3 py-1.5 text-xs font-bold whitespace-nowrap",
                                f.id === activePreviewId ? "bg-muted text-foreground" : "text-muted-foreground"
                            )}
                        >
                            {f.name}
                        </Button>
                    ))}
                </div>
            )}

            {/* Preview content */}
            <div className="p-6 relative bg-background/40" role="tabpanel" aria-label={`Preview of ${activeFile.name}`}>
                <Badge
                    variant="outline"
                    className="pointer-events-none absolute top-3 right-4 opacity-30 font-mono text-[10px] font-bold"
                >
                    {outputFormat.toUpperCase()}
                </Badge>

                {outputFormat === "xlsx" && activeFile.xlsxData ? (
                    viewMode === "table" ? (
                        <XlsxTableView
                            key={activeFile.id}
                            data={activeFile.xlsxData}
                            headers={xlsxHeaders}
                            onUpdate={handleXlsxDataUpdate}
                            fileName={activeFile.name}
                        />
                    ) : (
                        <>
                            <pre className="font-mono text-[13px] text-foreground leading-relaxed overflow-x-auto max-h-[450px] scrollbar-thin whitespace-pre">
                                {rawXlsxContent.text}
                            </pre>
                            {rawXlsxContent.truncated && (
                                <Alert className="mt-4">
                                    <AlertCircle size={16} className="text-info" />
                                    <AlertDescription>
                                        Preview truncated for performance ({rawXlsxContent.total - MAX_RAW_ROWS} rows
                                        hidden). Download to see full content.
                                    </AlertDescription>
                                </Alert>
                            )}
                        </>
                    )
                ) : outputFormat === "srt" && viewMode === "table" && srtEntries.length > 0 ? (
                    <SrtTableView key={activeFile.id} entries={srtEntries} onUpdate={handleSrtEntriesUpdate} />
                ) : (
                    <pre className="font-mono text-[13px] text-foreground leading-relaxed overflow-x-auto max-h-[450px] scrollbar-thin whitespace-pre">
                        {displayContent}
                    </pre>
                )}

                {isTruncated && viewMode === "raw" ? (
                    <Alert className="mt-4">
                        <AlertCircle size={16} className="text-info" />
                        <AlertDescription>
                            Preview truncated for performance ({lineCount - 1000} lines hidden). Download to see full
                            content.
                        </AlertDescription>
                    </Alert>
                ) : null}
            </div>
        </Card>
    )
}
