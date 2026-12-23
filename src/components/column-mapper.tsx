"use client"

import { useState } from "react"
import { type ColumnMapping, type SpreadsheetPreview } from "@/lib/spreadsheet-parser"
import { getColumnLetter } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

interface ColumnMapperProps {
    preview: SpreadsheetPreview
    fileName: string
    onCancel: () => void
    onConfirm: (mapping: ColumnMapping, hasHeader: boolean, fps: number) => void
}

interface MappingSelectProps {
    id: string
    label: React.ReactNode
    value: number
    onChange: (value: string) => void
    noneLabel: string
    headers: string[]
    disabled?: boolean
}

function MappingSelect({ id, label, value, onChange, noneLabel, headers, disabled = false }: MappingSelectProps) {
    return (
        <Field className="gap-1.5">
            <FieldLabel htmlFor={id} className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                {label}
            </FieldLabel>
            <Select value={String(value)} disabled={disabled} onValueChange={v => onChange(v ?? "-1")}>
                <SelectTrigger id={id} className="w-full h-9">
                    <SelectValue>
                        {value === -1 ? noneLabel : `Column ${getColumnLetter(value)}: ${headers[value] ?? ""}`}
                    </SelectValue>
                </SelectTrigger>
                <SelectContent>
                    <SelectGroup>
                        <SelectItem value="-1">{noneLabel}</SelectItem>
                        {headers.map((h, idx) => (
                            <SelectItem key={idx} value={String(idx)}>
                                Column {getColumnLetter(idx)}: {h}
                            </SelectItem>
                        ))}
                    </SelectGroup>
                </SelectContent>
            </Select>
        </Field>
    )
}

const COLUMN_BADGES: Partial<Record<keyof ColumnMapping, { label: string; className: string }>> = {
    text: { label: "Text", className: "bg-success/10 text-success border-success/30" },
    start: { label: "Start", className: "bg-info/10 text-info border-info/30" },
    end: { label: "End", className: "bg-destructive/10 text-destructive-foreground border-destructive/30" },
    duration: { label: "Dur", className: "bg-warning/10 text-warning border-warning/30" }
}

export default function ColumnMapper({ preview, fileName, onCancel, onConfirm }: ColumnMapperProps) {
    const [mapping, setMapping] = useState<ColumnMapping>({ ...preview.autoMapping })
    const [hasHeader, setHasHeader] = useState(true)
    // Kept as raw text so clearing/mid-typing states don't snap back to a preset value
    const [fpsText, setFpsText] = useState("23.976")

    const handleSelectChange = (field: keyof ColumnMapping, value: string) => {
        const idx = parseInt(value, 10)
        setMapping(prev => ({ ...prev, [field]: idx }))
    }

    const handleConfirm = () => {
        if (mapping.text === -1) {
            alert("Please select a column for the Subtitle Text field.")
            return
        }
        const fps = parseFloat(fpsText)
        onConfirm(mapping, hasHeader, Number.isFinite(fps) && fps > 0 ? fps : 23.976)
    }

    const mappedFieldFor = (idx: number): keyof ColumnMapping | undefined =>
        (Object.keys(COLUMN_BADGES) as (keyof ColumnMapping)[]).find(field => mapping[field] === idx)

    return (
        <Card className="w-full animate-in fade-in slide-in-from-bottom-2 duration-300 shadow-xl">
            <CardHeader className="border-b bg-muted/30">
                <CardTitle className="text-base font-bold uppercase tracking-wider text-foreground flex items-center justify-between gap-4">
                    <span>Map Spreadsheet Columns</span>
                    <span className="text-xs font-mono text-muted-foreground normal-case font-normal truncate">
                        {fileName}
                    </span>
                </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-8">
                {/* Column Mappers */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    <MappingSelect
                        id="map-text"
                        label={
                            <>
                                Subtitle Text{" "}
                                <Badge variant="destructive" className="text-[10px] font-mono normal-case">
                                    required
                                </Badge>
                            </>
                        }
                        value={mapping.text}
                        onChange={v => handleSelectChange("text", v)}
                        noneLabel="-- Select Column --"
                        headers={preview.headers}
                    />
                    <MappingSelect
                        id="map-start"
                        label="Start Time"
                        value={mapping.start}
                        onChange={v => handleSelectChange("start", v)}
                        noneLabel="-- None (Auto-assign) --"
                        headers={preview.headers}
                    />
                    <MappingSelect
                        id="map-end"
                        label="End Time"
                        value={mapping.end}
                        disabled={mapping.duration !== -1}
                        onChange={v => handleSelectChange("end", v)}
                        noneLabel="-- None (Use Duration/Auto) --"
                        headers={preview.headers}
                    />
                    <MappingSelect
                        id="map-duration"
                        label="Duration"
                        value={mapping.duration}
                        disabled={mapping.end !== -1}
                        onChange={v => handleSelectChange("duration", v)}
                        noneLabel="-- None (Use End Time) --"
                        headers={preview.headers}
                    />
                    <MappingSelect
                        id="map-style"
                        label="Subtitle Style"
                        value={mapping.style}
                        onChange={v => handleSelectChange("style", v)}
                        noneLabel="-- None (Default style) --"
                        headers={preview.headers}
                    />
                    <MappingSelect
                        id="map-actor"
                        label="Actor / Speaker"
                        value={mapping.actor}
                        onChange={v => handleSelectChange("actor", v)}
                        noneLabel="-- None --"
                        headers={preview.headers}
                    />
                    <MappingSelect
                        id="map-layer"
                        label="Layer"
                        value={mapping.layer}
                        onChange={v => handleSelectChange("layer", v)}
                        noneLabel="-- None (Layer 0) --"
                        headers={preview.headers}
                    />

                    <Field className="gap-1.5">
                        <FieldLabel
                            htmlFor="map-fps"
                            className="text-xs font-bold uppercase tracking-wide text-muted-foreground flex items-center justify-between"
                        >
                            System FPS
                            <span className="text-[10px] text-muted-foreground/70 font-medium normal-case">
                                (for frame timings)
                            </span>
                        </FieldLabel>
                        <Input
                            id="map-fps"
                            type="number"
                            step="any"
                            min={0.001}
                            value={fpsText}
                            onChange={e => setFpsText(e.target.value)}
                            className="h-9"
                        />
                    </Field>
                </div>

                {/* Additional Settings */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 pt-4 border-t">
                    <Field orientation="horizontal" className="w-auto">
                        <Switch checked={hasHeader} onCheckedChange={setHasHeader} id="has-header-switch" />
                        <FieldLabel
                            htmlFor="has-header-switch"
                            className="text-sm font-bold select-none cursor-pointer"
                        >
                            First row is a header label
                        </FieldLabel>
                    </Field>
                    <FieldDescription className="text-xs">
                        When enabled, the first row of your spreadsheet will be ignored during subtitle parsing.
                    </FieldDescription>
                </div>

                {/* Spreadsheet Live Preview */}
                <div className="space-y-2 pt-4 border-t">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Spreadsheet Data Preview
                    </h3>
                    <div className="rounded-lg border">
                        <Table className="text-xs">
                            <TableHeader>
                                <TableRow className="bg-muted/50 hover:bg-muted/50">
                                    <TableHead className="p-3 text-center w-12 border-r">Row</TableHead>
                                    {preview.headers.map((h, idx) => {
                                        const badgeDef = COLUMN_BADGES[mappedFieldFor(idx)!]
                                        return (
                                            <TableHead key={idx} className="p-3 border-r last:border-0">
                                                <div className="flex items-center">
                                                    <span className="font-mono text-muted-foreground font-bold mr-1.5">
                                                        {getColumnLetter(idx)}
                                                    </span>
                                                    <span className="truncate max-w-[150px]">{hasHeader ? h : ""}</span>
                                                    {badgeDef && (
                                                        <Badge
                                                            variant="outline"
                                                            className={`ml-1.5 px-1 py-0 text-[8px] uppercase tracking-widest font-bold ${badgeDef.className}`}
                                                        >
                                                            {badgeDef.label}
                                                        </Badge>
                                                    )}
                                                </div>
                                            </TableHead>
                                        )
                                    })}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {preview.rows.map((row, rowIdx) => (
                                    <TableRow key={rowIdx} className="hover:bg-muted/30">
                                        <TableCell className="p-3 text-muted-foreground/70 font-bold font-mono text-center bg-muted/30 border-r">
                                            {rowIdx + (hasHeader ? 2 : 1)}
                                        </TableCell>
                                        {row.map((cell, cellIdx) => (
                                            <TableCell
                                                key={cellIdx}
                                                className="p-3 text-muted-foreground border-r last:border-0 truncate max-w-[200px]"
                                            >
                                                {cell}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-2 pt-4 border-t">
                    <Button variant="outline" onClick={onCancel}>
                        Cancel
                    </Button>
                    <Button
                        onClick={handleConfirm}
                        className="bg-primary hover:bg-primary/80 text-primary-foreground font-bold"
                    >
                        Parse & Load Subtitles
                    </Button>
                </div>
            </CardContent>
        </Card>
    )
}
