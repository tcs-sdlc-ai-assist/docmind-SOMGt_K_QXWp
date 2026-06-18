export default function DocumentsLoading(): JSX.Element {
  return (
    <div className="space-y-6">
      {/* Upload area skeleton */}
      <div className="flex h-36 w-full animate-pulse items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-neutral-200/40">
        <div className="flex flex-col items-center gap-2">
          <div className="h-10 w-10 animate-pulse rounded-full bg-neutral-200" />
          <div className="h-4 w-40 animate-pulse rounded bg-neutral-200" />
          <div className="h-3 w-28 animate-pulse rounded bg-neutral-200" />
        </div>
      </div>

      {/* Table skeleton */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-card">
        {/* Table header */}
        <div className="flex items-center gap-4 border-b border-gray-200 bg-gray-50 px-4 py-3">
          <div className="h-4 w-1/4 animate-pulse rounded bg-neutral-200" />
          <div className="h-4 w-1/6 animate-pulse rounded bg-neutral-200" />
          <div className="h-4 w-1/6 animate-pulse rounded bg-neutral-200" />
          <div className="h-4 w-1/6 animate-pulse rounded bg-neutral-200" />
          <div className="h-4 w-1/12 animate-pulse rounded bg-neutral-200" />
        </div>

        {/* Table rows */}
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-4 border-b border-gray-100 px-4 py-3 last:border-b-0"
            style={{ opacity: 1 - i * 0.12 }}
          >
            <div className="h-4 w-1/4 animate-pulse rounded bg-neutral-200" />
            <div className="h-4 w-1/6 animate-pulse rounded bg-neutral-200" />
            <div className="h-4 w-1/6 animate-pulse rounded bg-neutral-200" />
            <div className="h-4 w-1/6 animate-pulse rounded bg-neutral-200" />
            <div className="h-4 w-1/12 animate-pulse rounded bg-neutral-200" />
          </div>
        ))}
      </div>
    </div>
  );
}
