import { useId } from "react";
import { figurePaths, type PoseGuide } from "@/lib/poseGuides";

export function PoseGuideOverlay({ guide, thumb = false }: { guide: PoseGuide; thumb?: boolean }) {
  const maskId = `guide${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const shapes = guide.figures.map((f, i) => {
    const p = figurePaths(f);
    return (
      <g key={i} transform={p.head.rotate}>
        <ellipse cx={p.head.cx} cy={p.head.cy} rx={p.head.rx} ry={p.head.ry} />
        <path d={p.body} />
      </g>
    );
  });
  return (
    <svg className={thumb ? "pose-guide thumb" : "pose-guide"} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <mask id={maskId}>
          <rect width="100" height="100" fill="white" />
          <g fill="black">
            {shapes}
            {guide.hands.map((h, i) => (
              <circle key={i} cx={h.x} cy={h.y} r="5.5" />
            ))}
          </g>
        </mask>
      </defs>
      <rect width="100" height="100" className="pose-guide-dim" mask={`url(#${maskId})`} />
      <g className="pose-guide-line">{shapes}</g>
      {guide.hands.map((h, i) => (
        <g key={i} className="pose-guide-hand">
          <circle cx={h.x} cy={h.y} r="5.5" />
          <circle cx={h.x} cy={h.y} r="1.3" className="pose-guide-dot" />
        </g>
      ))}
    </svg>
  );
}
