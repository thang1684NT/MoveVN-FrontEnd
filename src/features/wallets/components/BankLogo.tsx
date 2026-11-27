import { useState } from "react";
import { Building2 } from "lucide-react";
import { findVietnamBank } from "@/features/owner/data/banks";
import { cn } from "@/utils/cn";

interface BankLogoProps {
  bin?: string | null;
  name?: string | null;
  className?: string;
}

export default function BankLogo({ bin, name, className }: BankLogoProps) {
  const bank = findVietnamBank(bin, name);
  const logo = bank?.logo;
  const [failedLogo, setFailedLogo] = useState<string | null>(null);

  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-ui-border bg-white p-1", className)}
    >
      {logo && failedLogo !== logo ? (
        <img
          src={logo}
          alt=""
          className="h-full w-full object-contain"
          style={{ transform: `scale(${bank?.logoScale ?? 1})` }}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedLogo(logo)}
        />
      ) : (
        <Building2 className="h-5 w-5 text-brand-600" />
      )}
    </span>
  );
}
