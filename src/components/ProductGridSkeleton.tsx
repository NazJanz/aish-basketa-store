export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl border border-border-beige bg-card"
        >
          <div className="aspect-[4/3] w-full animate-pulse bg-beige" />
          <div className="p-6 space-y-3">
            <div className="h-6 w-3/4 animate-pulse rounded bg-beige" />
            <div className="h-4 w-full animate-pulse rounded bg-beige" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-beige" />
            <div className="pt-4 border-t border-border-beige/70 flex items-center justify-between">
              <div className="h-6 w-24 animate-pulse rounded bg-beige" />
              <div className="h-9 w-28 animate-pulse rounded-full bg-beige" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
