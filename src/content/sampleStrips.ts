import type { FilterId } from "@/lib/filters";

/**
 * Ready-made strips shown first on the gallery wall, built with the booth's own
 * layouts and frames. Photos are from Pexels (free to use, https://www.pexels.com/license/)
 * and live in /public/photos/samples/. Approved visitor strips are added after these.
 */
export interface SamplePhoto {
  pexelsId: number;
  /** Focus point, 0 to 1 across and down. Centre when left out. */
  focus?: { x: number; y: number };
}

export interface SampleStrip {
  id: string;
  group: "couple" | "family" | "friends";
  alt: string;
  caption: string;
  date: string;
  layoutId: string;
  frameId: string;
  filter: FilterId;
  photos: SamplePhoto[];
}

export const samplePhotoUrl = (p: SamplePhoto) => `/photos/samples/${p.pexelsId}.jpg`;

export const SAMPLE_STRIPS: readonly SampleStrip[] = [
  {
    id: "sample-couple",
    group: "couple",
    alt: "A young couple on a yellow bench: a selfie, peace signs, a hug from behind and a shared snack",
    caption: "us, on a tuesday",
    date: "2026-05-12",
    layoutId: "classic-strip",
    frameId: "milk",
    filter: "warm",
    photos: [{ pexelsId: 5225487 }, { pexelsId: 5225492 }, { pexelsId: 5225497, focus: { x: 0.5, y: 0.3 } }, { pexelsId: 5225481 }],
  },
  {
    id: "sample-family",
    group: "family",
    alt: "Parents and two small children cuddling and laughing on a sofa",
    caption: "Sunday on the sofa",
    date: "2026-03-01",
    layoutId: "grid-2x2",
    frameId: "kraft",
    filter: "none",
    photos: [{ pexelsId: 5103411 }, { pexelsId: 5103407 }, { pexelsId: 5103415 }, { pexelsId: 5103418, focus: { x: 0.5, y: 0.6 } }],
  },
  {
    id: "sample-friends-pizza",
    group: "friends",
    alt: "Three friends by the sea sharing pizza and taking selfies, in black and white",
    caption: "pizza by the sea",
    date: "2026-07-19",
    layoutId: "film-roll",
    frameId: "film-noir",
    filter: "mono",
    photos: [{ pexelsId: 4348806 }, { pexelsId: 4348807 }, { pexelsId: 4348808 }, { pexelsId: 4348809 }],
  },
  {
    id: "sample-grandparents",
    group: "couple",
    alt: "An older couple by the coast, taking a selfie together and smiling",
    caption: "forty years and counting",
    date: "2026-09-02",
    layoutId: "trio-strip",
    frameId: "love-letter",
    filter: "sepia",
    photos: [{ pexelsId: 8631570 }, { pexelsId: 8631572 }, { pexelsId: 8631628 }],
  },
  {
    id: "sample-friends-gang",
    group: "friends",
    alt: "Four friends squeezed together for a selfie outside a wooden house",
    caption: "the whole gang",
    date: "2026-10-24",
    layoutId: "wide-trio",
    frameId: "polka",
    filter: "vivid",
    photos: [{ pexelsId: 3758021 }, { pexelsId: 3758024 }, { pexelsId: 3758017 }],
  },
];
