export type PoseGroup = "solo" | "duo" | "friends" | "apart" | "classics";

export interface Pose {
  id: string;
  group: PoseGroup;
  title: string;
  how: string;
  tip?: string;
}

export interface PoseSequence {
  id: string;
  title: string;
  story: string;
  frames: [string, string, string, string];
}

export const POSE_GROUPS: ReadonlyArray<{ id: PoseGroup; name: string; intro: string }> = [
  {
    id: "classics",
    name: "Booth classics",
    intro: "The poses that fill photo-booth walls from Seoul to Brooklyn. Start here if you freeze up.",
  },
  {
    id: "solo",
    name: "Just you",
    intro: "No one to lean on? Use the whole frame and let your face do the work.",
  },
  {
    id: "duo",
    name: "The two of you",
    intro: "Couples, siblings, best friends. Squeeze in close; booths reward closeness.",
  },
  {
    id: "friends",
    name: "The whole gang",
    intro: "Three or more. The tighter the squeeze, the louder the laugh.",
  },
  {
    id: "apart",
    name: "Miles apart",
    intro: "Made for Apart mode, where you each fill your own half. Agree on the pose first, then take them at the same time.",
  },
];

export const POSES: readonly Pose[] = [
  // Booth classics
  { id: "finger-heart", group: "classics", title: "Finger heart", how: "Cross your thumb and index finger so they make a tiny heart. Hold it near your cheek.", tip: "Tilt your head toward your hand, just slightly." },
  { id: "cheek-squish", group: "classics", title: "Cheek squish", how: "Press both palms against your cheeks and puff them out a little.", tip: "Eyes wide works best." },
  { id: "peace-chin", group: "classics", title: "Peace under the chin", how: "Make a V with two fingers and rest it under your chin, palm facing the camera." },
  { id: "flower-face", group: "classics", title: "Flower face", how: "Cup your face with both hands, fingers fanned out like petals.", tip: "A closed-mouth smile keeps it sweet." },
  { id: "big-heart", group: "classics", title: "Big heart overhead", how: "Arch both arms over your head and touch your fingertips to make a heart." },
  { id: "serious-then", group: "classics", title: "Dead serious", how: "Zero smile. Stare straight down the lens like it owes you money.", tip: "Save it for frame 1 so the laugh in frame 2 lands." },

  // Solo
  { id: "over-shoulder", group: "solo", title: "Over the shoulder", how: "Turn your body away, then look back at the camera over your shoulder." },
  { id: "chin-rest", group: "solo", title: "Chin on fist", how: "Lean forward and rest your chin on a loose fist, like you're thinking about something lovely." },
  { id: "hair-flip", group: "solo", title: "Hair flip", how: "Flip your hair right as the countdown hits one. Motion blur is part of the charm." },
  { id: "peek", group: "solo", title: "Peekaboo", how: "Hide behind your hands, then peek through your fingers with one eye." },
  { id: "laugh-away", group: "solo", title: "Laugh and look away", how: "Think of the last thing that made you cry-laugh, then glance off to the side.", tip: "A real laugh always beats a posed smile." },
  { id: "close-up", group: "solo", title: "Extreme close-up", how: "Lean right into the lens until only your eyes and nose fit. Ridiculous on purpose." },

  // Duo
  { id: "duo-heart", group: "duo", title: "Shared heart", how: "Each of you makes half a heart with one hand, then join them in the middle." },
  { id: "forehead", group: "duo", title: "Forehead touch", how: "Lean in until your foreheads touch, eyes closed or half open.", tip: "Softest pose of the set. Put it last." },
  { id: "whisper", group: "duo", title: "The secret", how: "One whispers into the other's ear; the listener reacts with big shocked eyes." },
  { id: "cheek-kiss", group: "duo", title: "Cheek peck", how: "One gives a kiss on the cheek; the other looks at the camera, completely unbothered." },
  { id: "back-to-back", group: "duo", title: "Back to back", how: "Stand back to back, arms crossed, chins up, like you're on an album cover." },
  { id: "squish-each", group: "duo", title: "Squish each other", how: "Squeeze each other's cheeks at the same time. Try not to laugh. You will." },

  // Friends
  { id: "pile-up", group: "friends", title: "The pile-up", how: "Everyone leans into the centre, heads stacked like a totem pole." },
  { id: "scream", group: "friends", title: "Collective scream", how: "Everyone screams at once on the count of one. Mouths wide, hands up." },
  { id: "one-normal", group: "friends", title: "One normal person", how: "Everyone pulls a wild face except one person, who smiles completely normally." },
  { id: "point", group: "friends", title: "Point at the star", how: "Everyone points at one friend; that friend acts flattered or mortified." },
  { id: "row-peace", group: "friends", title: "Peace sign chain", how: "Line up shoulder to shoulder and stack peace signs down the row." },
  { id: "group-hug", group: "friends", title: "Group squeeze", how: "Arms around everyone, squeeze in until no background shows." },

  // Apart
  { id: "apart-heart", group: "apart", title: "Complete the heart", how: "Each of you makes half a heart with your hands toward the middle of the strip. Together, it joins." },
  { id: "apart-phone", group: "apart", title: "Calling you", how: "Both hold a pretend phone (or a real one) to your ear like you're on a call with each other." },
  { id: "apart-reach", group: "apart", title: "Reaching across", how: "Reach toward the inside edge of your square, as if your hands could meet in the middle." },
  { id: "apart-mirror", group: "apart", title: "Mirror twins", how: "Pick one silly pose and both do it, as exactly as you can. Compare later." },
  { id: "apart-toast", group: "apart", title: "Cheers from afar", how: "Raise a mug or glass toward the middle, like you're clinking." },
  { id: "apart-lean", group: "apart", title: "Lean on me", how: "Lean your head toward the middle of the strip, like you're resting on each other's shoulder." },
];

/** Four-frame stories. Each frame is a beat, so the strip reads like a tiny comic. */
export const POSE_SEQUENCES: readonly PoseSequence[] = [
  { id: "classic-four", title: "The classic four", story: "Never fails. Works for any group.", frames: ["Normal smile", "Silly face", "Finger hearts", "Big laugh"] },
  { id: "surprise", title: "The surprise", story: "A little film in four frames.", frames: ["Looking bored", "Something appears!", "Gasp, hands on face", "Delighted"] },
  { id: "warm-up", title: "Warming up", story: "From awkward to adorable.", frames: ["Dead serious", "Trying not to laugh", "Losing it", "Hugging it out"] },
  { id: "love-note", title: "Love note", story: "For couples and very good friends.", frames: ["Shared heart", "Whisper a secret", "Cheek peck", "Forehead touch"] },
  { id: "long-distance", title: "Long distance", story: "For Apart mode: agree on it first, then shoot at the same time.", frames: ["Wave hello", "Complete the heart", "Calling you", "Lean on me"] },
];

export const FREE_GUIDE_GROUP: PoseGroup = "classics";

/** Pose guides for the basic booth classics are free; the rest need Pro (or a free try). */
export function isFreeGuide(poseId: string): boolean {
  return POSES.some((p) => p.id === poseId && p.group === FREE_GUIDE_GROUP);
}

export function posesInGroup(group: PoseGroup): Pose[] {
  return POSES.filter((p) => p.group === group);
}

/** Picks `count` distinct poses using the supplied random source (injectable for tests). */
export function randomPoses(count: number, random: () => number = Math.random, pool: readonly Pose[] = POSES): Pose[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.max(0, Math.min(count, copy.length)));
}
