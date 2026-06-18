export default function ChatLoading(): JSX.Element {
  return (
    <div className="flex h-[calc(100vh-10rem)] gap-4">
      {/* Sidebar skeleton */}
      <div className="hidden w-72 shrink-0 flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-card md:flex">
        <div className="h-9 w-full animate-pulse rounded-lg bg-neutral-200" />
        <div className="mt-2 flex flex-col gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-10 w-full animate-pulse rounded-lg bg-neutral-200"
              style={{ opacity: 1 - i * 0.12 }}
            />
          ))}
        </div>
      </div>

      {/* Message area skeleton */}
      <div className="flex flex-1 flex-col rounded-xl border border-gray-200 bg-white shadow-card">
        {/* Header */}
        <div className="border-b border-gray-200 p-4">
          <div className="h-6 w-48 animate-pulse rounded bg-neutral-200" />
        </div>

        {/* Messages */}
        <div className="flex flex-1 flex-col gap-4 overflow-hidden p-4">
          {/* Incoming message */}
          <div className="flex items-start gap-3">
            <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-neutral-200" />
            <div className="flex flex-col gap-1.5">
              <div className="h-4 w-64 animate-pulse rounded bg-neutral-200" />
              <div className="h-4 w-48 animate-pulse rounded bg-neutral-200" />
            </div>
          </div>

          {/* Outgoing message */}
          <div className="flex items-start justify-end gap-3">
            <div className="flex flex-col items-end gap-1.5">
              <div className="h-4 w-56 animate-pulse rounded bg-neutral-200" />
              <div className="h-4 w-40 animate-pulse rounded bg-neutral-200" />
            </div>
            <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-neutral-200" />
          </div>

          {/* Incoming message */}
          <div className="flex items-start gap-3">
            <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-neutral-200" />
            <div className="flex flex-col gap-1.5">
              <div className="h-4 w-72 animate-pulse rounded bg-neutral-200" />
              <div className="h-4 w-52 animate-pulse rounded bg-neutral-200" />
              <div className="h-4 w-36 animate-pulse rounded bg-neutral-200" />
            </div>
          </div>
        </div>

        {/* Input area */}
        <div className="border-t border-gray-200 p-4">
          <div className="h-10 w-full animate-pulse rounded-lg bg-neutral-200" />
        </div>
      </div>
    </div>
  );
}
