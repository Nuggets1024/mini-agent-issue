/** Skeleton loading placeholder */
export function Skeleton({ className = "", lines = 3 }: { className?: string; lines?: number }) {
  return (
    <div className={`space-y-2 ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className="skel-line"
          style={{ width: i === lines - 1 ? "60%" : "100%" }}
        />
      ))}
    </div>
  );
}

/** Skeleton card for list items */
export function SkeletonCard() {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <div className="skel-circle shrink-0 mt-1" />
      <div className="flex-1 space-y-2">
        <div className="skel-line w-3/4" />
        <div className="skel-line w-1/2" style={{ height: 10 }} />
      </div>
      <div className="skel-line w-16 shrink-0" style={{ height: 20, borderRadius: 99 }} />
    </div>
  );
}

/** Spinner for buttons */
export function Spinner({ size = 14 }: { size?: number }) {
  return (
    <svg
      className="spin"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
    >
      <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
    </svg>
  );
}
