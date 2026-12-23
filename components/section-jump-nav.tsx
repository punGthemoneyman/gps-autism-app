type SectionJump = { id: string; label: string };

export function SectionJumpNav({
  label,
  items,
  moreLabel = "More sections",
}: {
  label: string;
  items: SectionJump[];
  moreLabel?: string;
}) {
  const quickItems = items.slice(0, 3);
  const moreItems = items.slice(3);

  return (
    <nav aria-label={label} className="my-5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">Jump to</p>
      <div className="flex flex-wrap items-center gap-2">
        {quickItems.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className="inline-flex min-h-11 items-center rounded-xl border border-[#17446b] px-4 py-2 text-sm font-bold text-[#17446b] underline-offset-2 hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17446b]"
          >
            {item.label}
          </a>
        ))}
        {moreItems.length > 0 && (
          <details className="relative">
            <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-xl bg-[#17446b] px-4 py-2 text-sm font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17446b]">
              {moreLabel}
            </summary>
            <div className="absolute right-0 z-20 mt-2 grid min-w-56 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
              {moreItems.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}
                  className="flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-semibold text-[#17446b] hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#17446b]"
                >
                  {item.label}
                </a>
              ))}
            </div>
          </details>
        )}
      </div>
    </nav>
  );
}
