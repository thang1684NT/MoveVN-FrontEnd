import { useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";

export default function ReportDialogButton({ title, label = title, icon: Icon, children, wide = false }: { title: string; label?: string; icon: LucideIcon; children: ReactNode; wide?: boolean }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button size="sm" variant="outline" aria-haspopup="dialog" onClick={event => { event.currentTarget.focus(); setOpen(true); }}><Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{label}</Button>
    <Modal isOpen={open} onClose={() => setOpen(false)} title={title} className={`report-dialog ops-dash ${wide ? "max-w-6xl" : "max-w-3xl"}`}>{children}</Modal>
  </>;
}
