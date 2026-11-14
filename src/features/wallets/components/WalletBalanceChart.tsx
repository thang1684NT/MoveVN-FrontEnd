import { useId } from "react";
import { getFormatLocale } from "@/i18n/formatLocale";

export type BalancePoint = { at: string; value: number };

export default function WalletBalanceChart({ points, ariaLabel, emptyLabel }: { points: BalancePoint[]; ariaLabel: string; emptyLabel: string }) {
  const gradientId = useId().replace(/:/g, "");
  const locale = getFormatLocale();

  if (points.length < 2) {
    return <p className="flex h-40 items-center justify-center text-xs text-text-muted">{emptyLabel}</p>;
  }

  const width = 720;
  const height = 220;
  const left = 56;
  const right = 14;
  const top = 14;
  const bottom = 26;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const values = points.map((point) => point.value);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const padded = Math.max((rawMax - rawMin) * 0.18, Math.max(rawMax, 1) * 0.08, 1);
  const min = Math.max(0, rawMin - padded);
  const max = rawMax + padded;
  const yOf = (value: number) => top + plotHeight - ((value - min) / (max - min || 1)) * plotHeight;
  const xOf = (index: number) => left + (index * plotWidth) / (points.length - 1);
  const line = points.map((point, index) => `${index === 0 ? "M" : "L"}${xOf(index).toFixed(1)},${yOf(point.value).toFixed(1)}`).join(" ");
  const area = `${line} L ${xOf(points.length - 1).toFixed(1)},${(top + plotHeight).toFixed(1)} L ${xOf(0).toFixed(1)},${(top + plotHeight).toFixed(1)} Z`;
  const ticks = 4;
  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  const dayLabel = (value: string) => {
    const date = new Date(value);
    return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
  };
  const dayFirstIndex = new Map<string, number>();
  points.forEach((point, index) => {
    const label = dayLabel(point.at);
    if (!dayFirstIndex.has(label)) dayFirstIndex.set(label, index);
  });
  const dayPositions = [...dayFirstIndex.values()];
  const labelStep = Math.max(1, Math.ceil(dayPositions.length / 6));
  const labelIndexes = new Set(dayPositions.filter((_, index) => index % labelStep === 0));
  labelIndexes.add(dayPositions[dayPositions.length - 1]);
  const fullLabel = (value: string) => new Date(value).toLocaleString(locale, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const last = points[points.length - 1];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label={ariaLabel}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6b19ff" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#6b19ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {Array.from({ length: ticks + 1 }, (_, index) => {
        const value = min + ((max - min) * index) / ticks;
        const y = yOf(value);
        return (
          <g key={index}>
            <line x1={left} x2={width - right} y1={y} y2={y} stroke="#eef2f7" className="dark:stroke-[#3b3348]" />
            <text x={left - 8} y={y + 3} textAnchor="end" fontSize={10} fontWeight={600} fill="#94a3b8">{compact.format(Math.round(value))}</text>
          </g>
        );
      })}
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={line} fill="none" stroke="#6b19ff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((point, index) => (
        <g key={`${point.at}-${index}`}>
          {labelIndexes.has(index) && (
            <text x={xOf(index)} y={height - 8} textAnchor="middle" fontSize={10} fontWeight={500} fill="#64748b">{dayLabel(point.at)}</text>
          )}
          <circle cx={xOf(index)} cy={yOf(point.value)} r={index === points.length - 1 ? 3.5 : 1.8} fill="#6b19ff">
            <title>{`${fullLabel(point.at)} · ${new Intl.NumberFormat(locale).format(point.value)}đ`}</title>
          </circle>
        </g>
      ))}
      <g>
        <circle cx={xOf(points.length - 1)} cy={yOf(last.value)} r="6" fill="#6b19ff" opacity="0.15" />
      </g>
    </svg>
  );
}
