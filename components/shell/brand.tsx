import Image from "next/image";
import torch from "@/public/brand/torch.png";
import { cn } from "@/lib/utils";

/** The torch from the seal beside the wordmark. Used wherever the full seal would be too small to read. */
export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <Image src={torch} alt="" priority className="h-[26px] w-auto" />
      <span className="pt-px font-display text-[19px] leading-none font-semibold tracking-[0.24em] text-gold">
        VIVIT
      </span>
    </span>
  );
}
