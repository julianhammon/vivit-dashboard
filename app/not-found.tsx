import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-0 flex-1 place-items-center p-8 text-center">
      <div>
        <p className="label-caps text-gold">Not found</p>
        <h1 className="mt-2 font-display text-[34px] leading-tight font-medium">There is nothing here.</h1>
        <Link
          href="/"
          className="mt-5 inline-flex h-10 items-center rounded-sm bg-gold px-4 text-[14px] font-medium text-black outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        >
          Back to Today
        </Link>
      </div>
    </div>
  );
}
