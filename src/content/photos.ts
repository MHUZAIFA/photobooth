/**
 * Real photos used on the site. Each file lives in /public/photos/ with the
 * exact file name below. If a file is missing, a plain placeholder shows instead.
 *
 * Current photos are free under the Unsplash License (https://unsplash.com/license).
 * Credits appear in the footer. See PHOTOS.md to swap any of them.
 */
export interface SitePhoto {
  file: string;
  alt: string;
  /** e.g. "Jane Doe on Unsplash" */
  credit?: string;
  creditUrl?: string;
}

export const photos = {
  hero: {
    file: "hero.jpg",
    alt: "Three friends laughing together in an instant photo",
    credit: "Andrea Riondino",
    creditUrl: "https://unsplash.com/photos/3-women-smiling-and-standing-fIsq8v-mML8",
  },
  together: {
    file: "together.jpg",
    alt: "Four friends squeezing in for a selfie outdoors",
    credit: "Alexandre Lecocq",
    creditUrl: "https://unsplash.com/photos/four-women-taking-selfie-near-tipi-tent-0grigvCjqFc",
  },
  apart: {
    file: "apart.jpg",
    alt: "A woman smiling at her phone at a café table",
    credit: "Brooke Cagle",
    creditUrl: "https://unsplash.com/photos/a-woman-sitting-at-a-table-looking-at-her-cell-phone-eL4xIEuHzzk",
  },
  strips: {
    file: "strips.jpg",
    alt: "A hand holding three black and white photo booth strips",
    credit: "Crystal Wen",
    creditUrl: "https://unsplash.com/photos/hand-holding-three-black-and-white-photo-booth-strips-3L5XQoJ8xG4",
  },
  print: {
    file: "print.jpg",
    alt: "Printed photos spread out on a white blanket",
    credit: "sarandy westfall",
    creditUrl: "https://unsplash.com/photos/several-portraits-on-top-of-white-textile-qqd8APhaOg4",
  },
  party: {
    file: "party.jpg",
    alt: "Three friends in party hats posing in a photo booth",
    credit: "Brittani Burns",
    creditUrl: "https://unsplash.com/photos/a-group-of-women-standing-next-to-each-other-y-Fo-Ro2EHQ",
  },
  // Same photo as `strips` for now: real booth strips show posing better than a stock pose.
  poses: {
    file: "poses.jpg",
    alt: "Black and white photo booth strips of friends posing",
  },
} satisfies Record<string, SitePhoto>;

export type PhotoName = keyof typeof photos;
