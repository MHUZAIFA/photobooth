import type { CSSProperties, ReactNode } from "react";

type Size = number | string;

export function Skeleton({
  width,
  height,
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

/** Lines of text inside a real text element, so they take its font size and spacing. */
export function SkeletonLines({ lines = 2, last = "62%" }: { lines?: number; last?: Size }) {
  return (
    <span className="skeleton-lines" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={i === lines - 1 && lines > 1 ? last : "100%"} className="skeleton-text" />
      ))}
    </span>
  );
}

/** A button-shaped placeholder that takes the real button's classes, so it is the same size. */
export function SkeletonButton({ className = "btn", width }: { className?: string; width: Size }) {
  return (
    <span className={`${className} skeleton skeleton-btn`} style={{ width }} aria-hidden="true">
      &nbsp;
    </span>
  );
}

/** Wraps a placeholder of the real layout, so screen readers hear one short message instead of nothing. */
export function Loading({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={className} role="status" aria-live="polite">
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
