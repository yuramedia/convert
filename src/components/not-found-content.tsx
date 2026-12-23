import { Cpu, Layers } from "lucide-react"
import { AppHeader, PageShell } from "@/components/app-chrome"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export default function NotFoundContent() {
    return (
        <PageShell
            current="converter"
            header={
                <AppHeader
                    title="Page"
                    titleAccent="Not Found"
                    description="The page you are looking for does not exist."
                    primaryIcon={<Layers size={18} />}
                    secondaryIcon={<Cpu size={18} />}
                />
            }
            className="items-center justify-center text-center"
        >
            <div className="space-y-4">
                <p className="text-6xl font-extrabold tracking-tight text-foreground/20">404</p>
                <a href="/" className={cn(buttonVariants({ variant: "default", size: "lg" }), "font-bold")}>
                    Back to converter
                </a>
            </div>
        </PageShell>
    )
}
