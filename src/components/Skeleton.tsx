import type { CSSProperties, ReactNode } from "react";

type Size = number | string;

export function Skeleton({
  width,
  height = "1em",
  radius,
  className,
  style,
}: {
  width?: Size;
  height?: Size;
  radius?: Size;
  className?: string;
  style?: CSSProperties;
}) {
  return <span className={className ? `skeleton ${className}` : "skeleton"} style={{ width, height, borderRadius: radius, ...style }} aria-hidden="true" />;
}

export function SkeletonLines({ lines = 3, width = "100%", gap = "0.55rem" }: { lines?: number; width?: Size; gap?: Size }) {
  return (
    <span className="skeleton-lines" style={{ gap, width }} aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={i === lines - 1 && lines > 1 ? "62%" : "100%"} height="0.85em" />
      ))}
    </span>
  );
}

/** Wraps placeholder shapes so screen readers hear one short message instead of nothing. */
export function Loading({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={className ? `skeleton-block ${className}` : "skeleton-block"} role="status" aria-live="polite">
      <span className="visually-hidden">{label}</span>
      {children}
    </div>
  );
}

export function SkeletonList({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <Loading label={label} className="skeleton-list">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="skeleton-row" aria-hidden="true">
          <Skeleton width={44} height={44} radius={10} />
          <SkeletonLines lines={2} />
        </span>
      ))}
    </Loading>
  );
}
