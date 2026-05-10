interface SkeletonProps {
  h?: number;
  className?: string;
}

export function Skeleton({ h = 16, className = "" }: SkeletonProps) {
  return (
    <div
      className={`relative overflow-hidden bg-gray-200 rounded-lg ${className}`}
      style={{ height: h }}
    >
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-white/60 to-transparent" />
      <style>{`@keyframes shimmer{100%{transform:translateX(100%)}}`}</style>
    </div>
  );
}

interface SellerRowsSkeletonProps {
  rows?: number;
}

export function SellerRowsSkeleton({ rows = 3 }: SellerRowsSkeletonProps) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="border rounded-xl p-3 bg-white">
          <Skeleton h={14} />
        </div>
      ))}
    </div>
  );
}
