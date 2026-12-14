import { Check } from "lucide-react";

// Decorative test-sheet artwork; it does not represent test availability.
export default function PassArtwork() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto h-52 w-48">
      <div className="absolute inset-x-4 bottom-4 top-5 rotate-[9deg] rounded-2xl border border-white/65 bg-[#e9def0]/80 shadow-sm" />
      <div className="absolute inset-x-5 bottom-5 top-3 -rotate-[7deg] rounded-2xl border border-[#e7dcc7] bg-white p-4 shadow-[0_14px_28px_rgba(81,57,73,0.16)]">
        <div className="flex items-center justify-between">
          <span className="h-5 w-5 rounded-md bg-[#f9cf4f]" />
          <span className="h-1.5 w-12 rounded-full bg-[#e9e6ed]" />
        </div>
        <div className="mt-5 h-2 w-20 rounded-full bg-[#dcd7e4]" />
        <div className="mt-2 h-2 w-28 rounded-full bg-[#eeeaf1]" />
        <div className="mt-5 flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#e4f3ea] text-[#43836a]"><Check size={15} strokeWidth={3} /></span>
          <span className="h-1.5 w-20 rounded-full bg-[#e9e6ed]" />
        </div>
        <div className="mt-2.5 flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#e4f3ea] text-[#43836a]"><Check size={15} strokeWidth={3} /></span>
          <span className="h-1.5 w-16 rounded-full bg-[#e9e6ed]" />
        </div>
      </div>
      <div className="absolute -bottom-1 -right-1 flex h-11 w-11 items-center justify-center rounded-2xl border-4 border-[#f6e6cf] bg-[#493d59] text-white shadow-md">
        <Check size={21} strokeWidth={3} />
      </div>
    </div>
  );
}
