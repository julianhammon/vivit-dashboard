import Image from "next/image";
import seal from "@/public/icons/icon-512.png";

/** The quiet full-screen frame for first-time setup. */
export function SetupFrame({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    // Pinned to the screen edges for the same reason as the app shell: iOS
    // under-reports the height of Home Screen apps.
    <div className="scroll-y fixed inset-0 bg-main pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className={wide ? "mx-auto w-full max-w-[560px] px-5 py-10 md:py-16" : "mx-auto w-full max-w-[400px] px-5 py-12 md:py-20"}>
        <div className="mb-8 flex flex-col items-center text-center">
          <Image src={seal} alt="" priority className="size-20 rounded-[18px]" />
          <span className="mt-4 font-display text-[22px] leading-none font-semibold tracking-[0.28em] text-gold">VIVIT</span>
        </div>
        {children}
      </div>
    </div>
  );
}
