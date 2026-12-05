import { FRAMES, type FrameTheme } from "./frames";

/**
 * Monthly frame drops: new frames every month give people a reason to come back.
 *
 * To launch a new month:
 *  1. Add the new frames to src/lib/frames.ts with `drop: "YYYY-MM"`.
 *  2. Add an entry at the TOP of this list.
 * The newest entry is shown on the home page, and its frames get a "New" badge.
 */
export interface Drop {
  id: string;
  title: string;
  blurb: string;
}

export const DROPS: readonly Drop[] = [
  {
    id: "2026-12",
    title: "December: velvet & tinsel",
    blurb: "Marquee bulbs, a velvet curtain, holiday tartan and gold tinsel, plus Newsprint, free for everyone.",
  },
];

export const CURRENT_DROP: Drop = DROPS[0];

export function framesInDrop(dropId: string): FrameTheme[] {
  return FRAMES.filter((f) => f.drop === dropId);
}

export function isNewFrame(frame: FrameTheme): boolean {
  return frame.drop === CURRENT_DROP.id;
}
