import { Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

type LovartLogoProps = {
  compact?: boolean;
  className?: string;
};

export function LovartLogo({ compact = false, className }: LovartLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2", className)}>
      <span className="inline-flex size-8 items-center justify-center rounded-full bg-zinc-950 text-white">
        <Sparkles className="size-4" strokeWidth={2.2} />
      </span>
      {!compact && (
        <span className="text-3xl font-semibold tracking-normal text-zinc-950">
          Lovart
        </span>
      )}
    </div>
  );
}
