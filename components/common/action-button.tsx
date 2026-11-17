import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Tone = "gold" | "line" | "gold-line" | "ghost";

const tones: Record<Tone, string> = {
  gold: "bg-gold text-black hover:bg-gold/90",
  line: "border-line-strong bg-transparent text-ink-2 hover:bg-hover hover:text-ink dark:border-line-strong dark:bg-transparent dark:hover:bg-hover",
  "gold-line":
    "border-gold-line bg-transparent text-gold hover:bg-gold-soft hover:text-gold dark:border-gold-line dark:bg-transparent dark:hover:bg-gold-soft",
  ghost: "px-1.5 text-ink-2 hover:bg-transparent hover:text-ink dark:hover:bg-transparent",
};

/**
 * The app's button: compact with a mouse, touch-sized on a touch screen.
 * Gold is reserved for the one action that matters most in a view.
 */
export function ActionButton({
  tone = "line",
  className,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "variant" | "size"> & { tone?: Tone }) {
  return (
    <Button
      variant={tone === "gold" ? "default" : tone === "ghost" ? "ghost" : "outline"}
      className={cn(
        "h-7 gap-1.5 rounded-sm px-[11px] text-[12.5px] focus-visible:ring-2 focus-visible:ring-gold/60 pointer-coarse:h-10 pointer-coarse:px-3.5 pointer-coarse:text-[15px] [&_svg:not([class*='size-'])]:size-[15px]",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
