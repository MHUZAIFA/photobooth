export type WebStripLicense = "CC BY 2.0" | "CC BY-SA 2.0" | "CC BY-SA 4.0" | "CC0" | "Public domain";
export type WebStripGroup = "couples" | "friends" | "family" | "solo";

export interface WebStrip {
  file: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
  author: string;
  license: WebStripLicense;
  source: string;
  group: WebStripGroup;
}

const LICENSE_URL: Record<WebStripLicense, string> = {
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
  "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
  CC0: "https://creativecommons.org/publicdomain/zero/1.0/",
  "Public domain": "https://creativecommons.org/publicdomain/mark/1.0/",
};

export function licenseUrl(license: WebStripLicense): string {
  return LICENSE_URL[license];
}

export const WEB_STRIP_GROUPS: readonly { id: WebStripGroup; title: string }[] = [
  { id: "couples", title: "Couples" },
  { id: "friends", title: "Friends" },
  { id: "family", title: "Family" },
  { id: "solo", title: "Just one" },
];

export const WEB_STRIPS: readonly WebStrip[] = [
  {
    file: "/photos/strips/couple-2010.jpg",
    width: 666,
    height: 1000,
    alt: "A black and white booth photo of a smiling woman leaning her cheek against a man in a cap",
    caption: "“Me and my girl”, 2010",
    author: "Robin Dua",
    license: "CC BY-SA 2.0",
    source: "https://commons.wikimedia.org/wiki/File:All_is_Love.jpg",
    group: "couples",
  },
  {
    file: "/photos/strips/couple-1915.jpg",
    width: 642,
    height: 1000,
    alt: "A sepia booth photo of a couple in summer whites and straw hats, numbered 438",
    caption: "Booth photo no. 438, ca. 1915",
    author: "Rijksmuseum",
    license: "CC0",
    source: "https://commons.wikimedia.org/wiki/File:Automaatfoto_echtpaar,_RP-F-F15066.jpg",
    group: "couples",
  },
  {
    file: "/photos/strips/couple-1912.jpg",
    width: 837,
    height: 1000,
    alt: "A sepia booth photo of a couple in winter coats, he in a bowler hat, she in fur",
    caption: "Dressed for winter, ca. 1912–1920",
    author: "Rijksmuseum",
    license: "CC0",
    source: "https://commons.wikimedia.org/wiki/File:Portret_van_een_echtpaar,_RP-F-F15076.jpg",
    group: "couples",
  },
  {
    file: "/photos/strips/collective.jpg",
    width: 947,
    height: 1400,
    alt: "A booth sheet with five identical frames of friends squeezed into one shot, laughing",
    caption: "Five friends, one tiny booth, 2011",
    author: "Alex Barth",
    license: "CC BY 2.0",
    source: "https://commons.wikimedia.org/wiki/File:Photo_booth_strip.jpg",
    group: "friends",
  },
  {
    file: "/photos/strips/two-friends.jpg",
    width: 1400,
    height: 310,
    alt: "Five sepia arcade portraits of two friends, one holding an old telephone, one in a wide hat",
    caption: "Two friends and a telephone, early 1900s",
    author: "simpleinsomnia",
    license: "CC BY 2.0",
    source: "https://commons.wikimedia.org/wiki/File:Photobooth_strip_of_a_woman_and_friend_(11086514814).jpg",
    group: "friends",
  },
  {
    file: "/photos/strips/arcade-friends.jpg",
    width: 1400,
    height: 386,
    alt: "Four oval sepia arcade portraits of young women in high collars and polka-dot bows",
    caption: "Arcade ovals, early 1900s",
    author: "simpleinsomnia",
    license: "CC BY 2.0",
    source: "https://commons.wikimedia.org/wiki/File:Photobooth_arcade_strip_of_a_woman_and_her_friend_(14240138670).jpg",
    group: "friends",
  },
  {
    file: "/photos/strips/family-2025.jpg",
    width: 248,
    height: 600,
    alt: "Two booth strips of a family of four taking turns in pairs and on their own",
    caption: "The Cramers, four poses for $8, 2025",
    author: "Bill Cramer",
    license: "CC BY-SA 4.0",
    source: "https://commons.wikimedia.org/wiki/File:Old-friend-photo-booth-by-bill-cramer.jpg",
    group: "family",
  },
  {
    file: "/photos/strips/sisters-1938.jpg",
    width: 863,
    height: 1000,
    alt: "A black and white booth photo of two smiling sisters, heads together, one with flowers in her hair",
    caption: "Catherine and her little sister Marie Helen, ca. 1938",
    author: "Unknown",
    license: "Public domain",
    source: "https://commons.wikimedia.org/wiki/File:Catherine_Budy_with_her_little_sister,_Marie_Helen_Budy,_ca._1938.jpg",
    group: "family",
  },
  {
    file: "/photos/strips/funny-faces.jpg",
    width: 365,
    height: 1800,
    alt: "Four booth frames of a man going from a smile to a full silly face",
    caption: "From polite to unhinged in four frames, 2008",
    author: "GuiGui Les Bons Skeudis",
    license: "CC BY 2.0",
    source: "https://commons.wikimedia.org/wiki/File:Photo_booth_strip_funny_0001.jpg",
    group: "solo",
  },
  {
    file: "/photos/strips/funny-woman.jpg",
    width: 350,
    height: 1800,
    alt: "Four booth frames of a woman with a bob haircut, eyes closed, in profile, then pulling faces",
    caption: "Eyes shut, profile, two faces, 2008",
    author: "GuiGui Les Bons Skeudis",
    license: "CC BY 2.0",
    source: "https://commons.wikimedia.org/wiki/File:Funny_photo_booth_strip_woman.jpg",
    group: "solo",
  },
  {
    file: "/photos/strips/color-strip.jpg",
    width: 342,
    height: 1800,
    alt: "Four black and white booth frames of a bearded man holding a white ball over one eye, then posing",
    caption: "One prop, four ideas, 2014",
    author: "leafar",
    license: "CC BY-SA 2.0",
    source: "https://commons.wikimedia.org/wiki/File:Photo_booth_strip_00001.jpg",
    group: "solo",
  },
  {
    file: "/photos/strips/1930s-phoenix.jpg",
    width: 1400,
    height: 445,
    alt: "Four sepia booth portraits of a young woman in front of a painted cactus backdrop",
    caption: "Phoenix, Arizona, mid-1930s",
    author: "freeparking",
    license: "CC BY 2.0",
    source: "https://commons.wikimedia.org/wiki/File:1930s_photobooth_photos.jpg",
    group: "solo",
  },
];
