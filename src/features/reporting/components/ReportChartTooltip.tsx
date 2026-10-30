type TooltipRow = { label: string; value: string; color?: string };

export default function ReportChartTooltip({ id, label, rows, xPercent, top = 8 }: { id: string; label: string; rows: TooltipRow[]; xPercent: number; top?: number }) {
  return <div
    id={id}
    role="tooltip"
    className="ops-card pointer-events-none absolute z-20 w-[17rem] max-w-[calc(100%-1rem)] -translate-x-1/2 rounded-lg border border-ui-border bg-surface-card p-3 text-sm text-text-primary shadow-lg"
    style={{ left: `clamp(min(9rem, 50%), ${xPercent}%, calc(100% - min(9rem, 50%)))`, top }}
  >
    <p className="mb-2 font-semibold">{label}</p>
    <dl className="space-y-1.5">{rows.map(row => <div key={row.label} className="flex items-start justify-between gap-3">
      <dt className="flex min-w-0 items-center gap-2 text-text-secondary">{row.color && <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${row.color}`} />}{row.label}</dt>
      <dd className="shrink-0 font-semibold tabular-nums">{row.value}</dd>
    </div>)}</dl>
  </div>;
}
