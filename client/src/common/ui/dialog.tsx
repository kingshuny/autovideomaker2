import * as React from "react"
import { Description, Dialog as HeadlessDialog, DialogPanel, DialogTitle } from "@headlessui/react"
import { cn } from "@/common/utils"
import { X } from "lucide-react"

export function Dialog({ open, onClose, children, className }: { open: boolean; onClose: () => void; children: React.ReactNode; className?: string }) {
    return (
        <HeadlessDialog open={open} onClose={onClose} className="relative z-50">
            <div className="fixed inset-0 bg-black/30" aria-hidden="true" />
            <div className="fixed inset-0 flex w-screen items-center justify-center p-4">
                <DialogPanel className={cn("max-w-lg space-y-4 border bg-white p-6 rounded-xl shadow-xl", className)}>
                    <div className="flex justify-end">
                        <button onClick={onClose}><X className="w-5 h-5 text-gray-500" /></button>
                    </div>
                    {children}
                </DialogPanel>
            </div>
        </HeadlessDialog>
    )
}
