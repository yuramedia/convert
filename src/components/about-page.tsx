import {
    Terminal,
    Shield,
    Zap,
    Box,
    Code2,
    Cpu,
    Globe,
    Lock,
    Table,
    FileSpreadsheet,
    Layers,
    Brackets,
    Scaling,
    FileOutput
} from "lucide-react"
import { AppHeader, PageShell } from "@/components/app-chrome"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

const TECH_STACK = [
    {
        title: "Astro 7",
        description:
            "Static site generation with zero-JS-by-default architecture. React islands hydrate only interactive components.",
        icon: <Globe size={16} />
    },
    {
        title: "React 19",
        description:
            "Concurrent features and client rendering for instant, responsive interaction inside Astro islands.",
        icon: <Cpu size={16} />
    },
    {
        title: "Tailwind CSS v4",
        description: "High-performance styling with modern grid, OKLCH color spaces, and semantic design tokens.",
        icon: <Code2 size={16} />
    },
    {
        title: "shadcn/ui & Base UI",
        description:
            "Open-code, composable components with accessible focus states and screen-reader-friendly defaults.",
        icon: <Terminal size={16} />
    },
    {
        title: "xlsx-js-style",
        description:
            "Styled Excel sheet generator creating gridline-enabled, colored, and custom-sized XLSX files in-browser.",
        icon: <Table size={16} />
    },
    {
        title: "Bun 1.5",
        description:
            "Built-in type checking, linting, formatting, and Vitest-compatible test runner for fast local tooling.",
        icon: <Zap size={16} />
    }
]

const MODES = [
    {
        title: "Normal Mode",
        icon: <FileOutput size={16} />,
        accent: "text-primary",
        points: [
            "Maps inline codes (\\b, \\i, \\u, \\s) to HTML tags (<b>, etc.).",
            "Filters out comments, drawing paths, and positional override commands.",
            "Enforces the configured gap between lines (default 2 frames for vendor compliance)."
        ]
    },
    {
        title: "Keep TS Mode",
        icon: <Brackets size={16} />,
        accent: "text-info",
        points: [
            "Injects starting alignment codes ({\\anN}) based on track defaults.",
            "Supports style resets (\\rStyleName) and drawing coordinate vectors.",
            "Orders signs before dialogue so dialogue stays visible in libass players."
        ]
    },
    {
        title: "Resample Mode",
        icon: <Scaling size={16} />,
        accent: "text-success",
        points: [
            "Scales positions (\\pos) and motion (\\move) between PlayRes coordinate spaces.",
            "Rescales vector clip coordinates (\\clip, \\iclip) and margins.",
            "Adjusts font sizes (\\fs), borders (\\bord), and aspect-ratio compensation."
        ]
    }
]

export default function AboutPage() {
    return (
        <PageShell
            current="about"
            header={
                <AppHeader
                    title="Technical"
                    titleAccent="Specifications"
                    description="Deep dive into the architecture, toolchain, and conversion engines powering the Yuuume ASS Subtitle Suite."
                    primaryIcon={<Globe size={18} />}
                    secondaryIcon={<Terminal size={18} />}
                />
            }
        >
            {/* Tech Stack */}
            <section className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
                <div className="flex items-center gap-3">
                    <Box size={20} className="text-primary" />
                    <h2 className="text-xl font-bold text-foreground uppercase tracking-wider">Technology Stack</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {TECH_STACK.map(item => (
                        <TechItem key={item.title} {...item} />
                    ))}
                </div>
            </section>

            <Separator />

            {/* Conversion Modes */}
            <section className="space-y-8">
                <div className="flex items-center gap-3">
                    <Layers size={20} className="text-info" />
                    <h2 className="text-xl font-bold text-foreground uppercase tracking-wider">
                        Subtitle Conversion Engine
                    </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {MODES.map(mode => (
                        <Card
                            key={mode.title}
                            className="hover:border-primary/40 hover:scale-[1.01] transition-all duration-300"
                        >
                            <CardHeader className="pb-2">
                                <div className={cn("flex items-center gap-2", mode.accent)}>
                                    {mode.icon}
                                    <CardTitle className="text-xs font-bold uppercase tracking-wider">
                                        {mode.title}
                                    </CardTitle>
                                </div>
                            </CardHeader>
                            <CardContent className="text-xs text-muted-foreground leading-relaxed">
                                <ul className="list-disc pl-4 space-y-1.5 text-[11px]">
                                    {mode.points.map(point => (
                                        <li key={point}>{point}</li>
                                    ))}
                                </ul>
                            </CardContent>
                        </Card>
                    ))}
                </div>
                <div className="flex flex-wrap gap-2">
                    {["CSV", "Excel (.xlsx)", "YouTube Timed Text (.ytt)"].map(format => (
                        <Badge key={format} variant="secondary" className="text-[11px]">
                            {format}
                        </Badge>
                    ))}
                </div>
            </section>

            <Separator />

            {/* Spreadsheet Integration */}
            <section className="space-y-8">
                <div className="flex items-center gap-3">
                    <FileSpreadsheet size={20} className="text-success" />
                    <h2 className="text-xl font-bold text-foreground uppercase tracking-wider">
                        Spreadsheet Compiler & Importer
                    </h2>
                </div>
                <div className="space-y-6">
                    <Card className="overflow-hidden">
                        <CardHeader className="bg-muted/30 border-b px-6 py-4">
                            <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2 text-foreground">
                                <span className="size-2 rounded-full bg-success" />
                                Heuristic Column Detection & Map
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-sm leading-relaxed p-6 space-y-4">
                            <p className="text-muted-foreground">
                                When loading spreadsheets (<code>.xlsx</code>, <code>.xls</code>, <code>.csv</code>,{" "}
                                <code>.tsv</code>, <code>.txt</code>), the importer reads columns in memory and analyzes
                                names with heuristic patterns to map subtitle fields:
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono bg-muted/30 p-4 rounded-lg border">
                                <div className="space-y-1">
                                    <div className="text-muted-foreground/70">{"// Timings Mapping"}</div>
                                    <div>
                                        <span className="text-primary">Start Time:</span>{" "}
                                        <span className="text-muted-foreground">
                                            "In", "From", "Start", "Timecode In"
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-primary">End Time:</span>{" "}
                                        <span className="text-muted-foreground">
                                            "Out", "To", "End", "Timecode Out"
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-primary">Duration:</span>{" "}
                                        <span className="text-muted-foreground">"Dur", "Duration", "Length"</span>
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <div className="text-muted-foreground/70">{"// Dialogue Mapping"}</div>
                                    <div>
                                        <span className="text-success">Text Content:</span>{" "}
                                        <span className="text-muted-foreground">
                                            "Sub", "Subtitle", "Text", "Dialogue"
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-success">Actor/Speaker:</span>{" "}
                                        <span className="text-muted-foreground">"Char", "Who", "Name", "Speaker"</span>
                                    </div>
                                    <div>
                                        <span className="text-success">Style/Layer:</span>{" "}
                                        <span className="text-muted-foreground">"Style", "Font", "Layer", "Level"</span>
                                    </div>
                                </div>
                            </div>
                            <p className="text-muted-foreground text-xs">
                                Timestamps support fractional days (Excel time format), decimal seconds, milliseconds,
                                standard timecodes (<code>HH:MM:SS.mmm</code>), and frame-based codes (
                                <code>HH:MM:SS:FF</code>) using the configured FPS.
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="overflow-hidden">
                        <CardHeader className="bg-muted/30 border-b px-6 py-4">
                            <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2 text-foreground">
                                <span className="size-2 rounded-full bg-info" />
                                Multi-Episode Spreadsheet Segmentation
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-sm leading-relaxed p-6 space-y-4">
                            <p className="text-muted-foreground">
                                Multi-episode sheets are split automatically on marker rows with empty adjacent cells:
                            </p>
                            <div className="bg-muted/30 p-4 rounded-lg font-mono text-xs text-info border space-y-1">
                                <div>
                                    Episode Marker Pattern:{" "}
                                    <span className="text-foreground">
                                        /^(EP|Episode|Ep\.?|Chapter|Ch\.?|E)\s*\d+$/i
                                    </span>
                                </div>
                                <div className="text-[10px] text-muted-foreground pt-1">
                                    {'// Example: "EP 01", "Episode 2", "Ch. 3" as a single non-empty cell'}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="overflow-hidden">
                        <CardHeader className="bg-muted/30 border-b px-6 py-4">
                            <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2 text-foreground">
                                <span className="size-2 rounded-full bg-secondary" />
                                Styled Excel Export Engine
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-sm leading-relaxed p-6">
                            <ul className="list-disc pl-5 space-y-2 text-xs text-muted-foreground">
                                <li>
                                    <strong className="text-foreground">Auto-Calculated Widths:</strong> analyzes text
                                    and timing lengths to resize columns and prevent truncation.
                                </li>
                                <li>
                                    <strong className="text-foreground">Color-Coded Templates:</strong> styled headers,
                                    merged title rows, and safe sheet names with thin grid borders.
                                </li>
                                <li>
                                    <strong className="text-foreground">Worksheet Combination:</strong> combines batch
                                    conversions into separate tabs or a single consolidated sheet.
                                </li>
                            </ul>
                        </CardContent>
                    </Card>
                </div>
            </section>

            <Separator />

            {/* Privacy */}
            <section className="bg-primary/5 border border-primary/20 p-8 rounded-2xl space-y-6">
                <div className="flex items-center gap-3">
                    <Lock size={20} className="text-primary" />
                    <h2 className="text-xl font-bold text-foreground uppercase tracking-wider">
                        Privacy by Architecture
                    </h2>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                    Unlike online subtitle sites that upload documents to backend servers, this application runs on a{" "}
                    <strong className="text-foreground">Zero-Trust architecture</strong>. All parsing, resampling,
                    spreadsheet mapping, and workbook formatting happen entirely in your local browser memory space.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                    <div className="flex gap-4">
                        <Shield className="text-primary shrink-0" size={24} />
                        <div>
                            <h4 className="text-sm font-bold text-foreground uppercase tracking-wide">
                                No Server Uploads
                            </h4>
                            <p className="text-xs text-muted-foreground mt-1">
                                Subtitle bytes and dialogue contents never cross the network interface.
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-4">
                        <Zap className="text-warning shrink-0" size={24} />
                        <div>
                            <h4 className="text-sm font-bold text-foreground uppercase tracking-wide">
                                100% Offline Capable
                            </h4>
                            <p className="text-xs text-muted-foreground mt-1">
                                Once loaded, all features operate without internet connectivity.
                            </p>
                        </div>
                    </div>
                </div>
            </section>
        </PageShell>
    )
}

function TechItem({ title, description, icon }: { title: string; description: string; icon: React.ReactNode }) {
    return (
        <Card className="p-4 flex gap-4 items-start hover:border-border/80 hover:scale-[1.01] transition-all duration-300">
            <div className="size-8 rounded bg-muted text-muted-foreground flex items-center justify-center shrink-0">
                {icon}
            </div>
            <div className="space-y-1">
                <h4 className="text-sm font-bold text-foreground">{title}</h4>
                <p className="text-xs text-muted-foreground leading-normal">{description}</p>
            </div>
        </Card>
    )
}
