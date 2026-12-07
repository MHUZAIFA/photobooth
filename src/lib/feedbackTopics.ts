export const STAR_WORDS = ["Poor", "Fair", "Good", "Great", "Loved it"] as const;

export const LOVE_TOPICS = [
  { id: "easy", label: "Easy to use" },
  { id: "layouts", label: "Layouts" },
  { id: "frames", label: "Frames and fonts" },
  { id: "filters", label: "Filters" },
  { id: "apart", label: "Taking photos apart" },
  { id: "quality", label: "Photo quality" },
] as const;

export const FIX_TOPICS = [
  { id: "camera", label: "Camera" },
  { id: "confusing", label: "Hard to figure out" },
  { id: "slow", label: "Slow" },
  { id: "saving", label: "Saving or sharing" },
  { id: "quality", label: "Photo quality" },
  { id: "missing", label: "Missing something" },
] as const;

export const TOPIC_IDS = [...new Set([...LOVE_TOPICS, ...FIX_TOPICS].map((t) => t.id))] as [string, ...string[]];

const LABELS = new Map<string, string>([...LOVE_TOPICS, ...FIX_TOPICS].map((t) => [t.id, t.label]));

export const topicLabel = (id: string) => LABELS.get(id) ?? id;

export const topicsFor = (rating: number) => (rating >= 4 ? LOVE_TOPICS : FIX_TOPICS);
