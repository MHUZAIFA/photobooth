import { LOGO_LEFT, LOGO_RIGHT, LOGO_TILT } from "@/lib/brand";

export function LogoMark({ size = 24 }: { size?: number }) {
  const { left, right } = LOGO_TILT;
  return (
    <svg width={size} height={size} viewBox="-1 -1 34 34" aria-hidden="true" focusable="false">
      <g fill="currentColor" fillRule="evenodd">
        <path transform={`rotate(${left.deg} ${left.cx} ${left.cy})`} d={LOGO_LEFT} />
        <path transform={`rotate(${right.deg} ${right.cx} ${right.cy})`} d={LOGO_RIGHT} />
      </g>
    </svg>
  );
}
