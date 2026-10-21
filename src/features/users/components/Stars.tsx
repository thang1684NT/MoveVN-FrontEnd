import { Star } from "lucide-react";

export default function Stars({ rating, className = "h-4 w-4" }: { rating: number; className?: string }) {
  const safe = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <div className="flex items-center gap-0.5" aria-label={`${safe} trên 5 sao`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          className={`${className} ${index < safe ? "fill-amber-400 text-amber-400" : "text-slate-200 dark:text-text-disabled"}`}
          aria-hidden
        />
      ))}
    </div>
  );
}
