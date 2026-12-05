/**
 * Shown instantly when a project card is tapped, while the details page
 * loads. Mirrors the real page's layout so nothing jumps when it arrives.
 */
export default function ProjectDetailLoading() {
  return (
    <div
      className="mx-auto max-w-[1240px] animate-pulse px-5 pb-24 pt-10 md:px-8 md:pt-14"
      aria-busy="true"
      aria-label="Loading project"
    >
      <div className="h-4 w-28 rounded-full bg-slate-200" />
      <div className="mt-6 h-5 w-48 rounded-full bg-slate-200" />
      <div className="mt-4 h-10 w-4/5 max-w-[640px] rounded-2xl bg-slate-200 sm:h-14 lg:h-16" />

      <div className="mt-8 grid grid-cols-1 gap-x-8 gap-y-6 border-y border-slate-200 py-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-3.5">
            <span className="size-12 shrink-0 rounded-full bg-slate-200" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-20 rounded-full bg-slate-200" />
              <div className="h-4 w-28 rounded-full bg-slate-200" />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="aspect-[4/3] rounded-[28px] bg-slate-200" />
        <div className="hidden h-[520px] rounded-3xl bg-slate-100 ring-1 ring-slate-200 lg:block" />
      </div>
    </div>
  );
}
