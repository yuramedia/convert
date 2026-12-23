"use client"

import * as React from "react"
import { Cpu, Info, Layers, ShieldCheck } from "lucide-react"

import { cn } from "@/lib/utils"

export type AppRoute = "converter" | "qc" | "about"

const CURRENT_YEAR = new Date().getFullYear()

const NAV_ITEMS: { key: AppRoute; href: string; label: string; icon: React.ReactNode }[] = [
    { key: "converter", href: "/", label: "Converter", icon: <Layers size={14} /> },
    { key: "qc", href: "/qc/", label: "Quality Check", icon: <ShieldCheck size={14} /> },
    { key: "about", href: "/about/", label: "About", icon: <Info size={14} /> }
]

/** Shared top navigation with active-route styling. */
export function AppNav({ current, className }: { current?: AppRoute; className?: string }) {
    return (
        <nav aria-label="Primary" className={cn("flex justify-end gap-4", className)}>
            {NAV_ITEMS.map(item => (
                <a
                    key={item.key}
                    href={item.href}
                    aria-current={current === item.key ? "page" : undefined}
                    className={cn(
                        "inline-flex items-center gap-2 text-xs font-medium transition-colors",
                        current === item.key
                            ? current === "qc"
                                ? "text-success"
                                : "text-primary"
                            : "text-muted-foreground hover:text-primary"
                    )}
                >
                    {item.icon}
                    {item.label}
                </a>
            ))}
        </nav>
    )
}

/** Shared two-icon-square header used across all pages. */
export function AppHeader({
    title,
    titleAccent,
    description,
    primaryIcon,
    secondaryIcon,
    accent = "primary"
}: {
    title: string
    titleAccent: string
    description: string
    primaryIcon: React.ReactNode
    secondaryIcon?: React.ReactNode
    accent?: "primary" | "success"
}) {
    return (
        <header className="flex flex-col items-center text-center space-y-4">
            <div className="flex items-center gap-2" aria-hidden="true">
                <div
                    className={cn(
                        "w-8 h-8 rounded flex items-center justify-center shadow-lg",
                        accent === "success"
                            ? "bg-success text-success-foreground shadow-success/20"
                            : "bg-primary text-primary-foreground shadow-primary/20"
                    )}
                >
                    {primaryIcon}
                </div>
                <div className="w-8 h-8 rounded bg-secondary text-secondary-foreground flex items-center justify-center shadow-lg shadow-secondary/20">
                    {secondaryIcon ?? <Cpu size={18} />}
                </div>
            </div>
            <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-foreground uppercase">
                    {title}{" "}
                    <span className={accent === "success" ? "text-success" : "text-primary"}>{titleAccent}</span>
                </h1>
                <p className="text-sm text-muted-foreground font-medium">{description}</p>
            </div>
        </header>
    )
}

/** Shared footer with consistent links and privacy notice. */
export function AppFooter({ className }: { className?: string }) {
    return (
        <footer
            className={cn(
                "mt-auto pt-16 pb-8 border-t border-border flex flex-col md:flex-row justify-between items-center gap-4 text-[11px] font-medium text-muted-foreground/70 uppercase tracking-wider",
                className
            )}
        >
            <div className="flex gap-6">
                <a
                    href="https://github.com/yuramedia/convert"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-primary transition-colors"
                >
                    GitHub
                </a>
            </div>
            <a
                href="https://yuramedia.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-center text-[10px] text-muted-foreground/60"
            >
                &copy; {CURRENT_YEAR} Made with ❤️ by Yuramedia Link
            </a>
            <p>No data uploaded. Privacy guaranteed.</p>
        </footer>
    )
}

/** Composable page shell: nav + header + content + footer in one unified layout. */
export function PageShell({
    current,
    header,
    children,
    className
}: {
    current?: AppRoute
    header?: React.ReactNode
    children: React.ReactNode
    className?: string
}) {
    return (
        <main
            className={cn("flex-1 max-w-4xl w-full mx-auto p-6 md:p-12 flex flex-col gap-10 relative z-10", className)}
        >
            <AppNav current={current} />
            {header}
            {children}
            <AppFooter />
        </main>
    )
}
