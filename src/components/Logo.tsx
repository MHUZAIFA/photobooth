/** Two photo frames side by side. Drawn in the text colour so it suits every theme. */
export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="2.5" y="4" width="8.5" height="16" rx="1.5" />
      <rect x="13" y="4" width="8.5" height="16" rx="1.5" />
      <path d="M2.5 15.5h8.5M13 15.5h8.5" />
    </svg>
  );
}
