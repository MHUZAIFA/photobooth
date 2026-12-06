/**
 * A real photo for each pose idea, in /public/photos/poses/<pose id>.jpg (720×540).
 * All from Pexels, free to use without attribution (https://www.pexels.com/license/).
 * `pexels` is the photo id, so the original is at https://www.pexels.com/photo/<pexels>/.
 */
export interface PosePhoto {
  alt: string;
  pexels: number;
}

export const POSE_PHOTOS: Partial<Record<string, PosePhoto>> = {
  "finger-heart": { alt: "A hand making a finger heart, thumb crossed over the index finger", pexels: 14820288 },
  "cheek-squish": { alt: "A woman pressing both hands against her cheeks", pexels: 15591029 },
  "peace-chin": { alt: "A smiling woman in sunglasses holding a peace sign toward the camera", pexels: 2005013 },
  "flower-face": { alt: "A young man cupping his face in both hands", pexels: 20100659 },
  "big-heart": { alt: "A woman on a beach with her arms arched overhead in a heart", pexels: 2918563 },
  "serious-then": { alt: "A woman staring straight at the camera without smiling", pexels: 3812728 },
  "over-shoulder": { alt: "A woman glancing back over her shoulder on a train platform", pexels: 17651360 },
  "chin-rest": { alt: "A smiling woman resting her chin on her hand", pexels: 8398819 },
  "hair-flip": { alt: "A woman mid hair flip, red hair flying", pexels: 8516069 },
  peek: { alt: "A woman hiding her face behind both hands", pexels: 3760819 },
  "laugh-away": { alt: "A woman laughing and looking up and away from the camera", pexels: 693419 },
  "close-up": { alt: "A man grinning right into a wide lens", pexels: 18259911 },
  "duo-heart": { alt: "Two friends each making half a heart with one hand, joined in the middle", pexels: 17882572 },
  forehead: { alt: "A couple leaning in with their foreheads touching", pexels: 6542491 },
  whisper: { alt: "A woman whispering into a friend's ear while he looks at the camera", pexels: 3760694 },
  "cheek-kiss": { alt: "A man kissing a laughing woman on the cheek", pexels: 5080651 },
  "back-to-back": { alt: "Two people standing back to back with arms crossed", pexels: 8560709 },
  "squish-each": { alt: "Friends pinching a laughing boy's cheeks", pexels: 8457285 },
  "pile-up": { alt: "A group of friends crammed together in a selfie", pexels: 23495690 },
  scream: { alt: "A crowd of friends screaming with their hands in the air", pexels: 9668508 },
  "one-normal": { alt: "A big group pulling wild faces and poses for the camera", pexels: 3856033 },
  point: { alt: "Two friends pointing at the friend standing between them", pexels: 5622552 },
  "row-peace": { alt: "Three kids side by side making peace signs", pexels: 13676757 },
  "group-hug": { alt: "Three friends squeezed together in a hug", pexels: 6211208 },
  "apart-heart": { alt: "A woman making a heart with her hands during a video call", pexels: 4492134 },
  "apart-phone": { alt: "A woman smiling with her phone held to her ear", pexels: 3764486 },
  "apart-reach": { alt: "A smiling woman reaching her hand toward the camera", pexels: 3656124 },
  "apart-toast": { alt: "A smiling woman raising a mug", pexels: 6608313 },
  "apart-lean": { alt: "A woman resting her head on her hand, tilted to one side", pexels: 17649763 },
};
