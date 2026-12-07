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
  "flower-face": { alt: "A smiling girl resting her face in both cupped hands, like a flower", pexels: 16532289 },
  "big-heart": { alt: "A woman on a beach with her arms arched overhead in a heart", pexels: 2918563 },
  "serious-then": { alt: "A woman staring straight at the camera without smiling", pexels: 3812728 },
  "over-shoulder": { alt: "A woman in a garden smiling back at the camera over her shoulder", pexels: 11649050 },
  "chin-rest": { alt: "A smiling woman lying in the grass, chin resting on her hand", pexels: 7569804 },
  "hair-flip": { alt: "A laughing woman with her blonde hair swinging mid-flip", pexels: 5910970 },
  peek: { alt: "A woman hiding her face behind both hands", pexels: 3760819 },
  "laugh-away": { alt: "A woman laughing and looking up and away from the camera", pexels: 693419 },
  "close-up": { alt: "A grinning girl so close to the lens that only her eyes, nose and smile fit", pexels: 6980420 },
  "duo-heart": { alt: "Two friends each making half a heart with one hand, joined in the middle", pexels: 17882572 },
  forehead: { alt: "A couple leaning in with their foreheads touching", pexels: 6542491 },
  whisper: { alt: "A girl whispering into her friend's ear while the friend's eyes go wide", pexels: 7168996 },
  "cheek-kiss": { alt: "A man kissing a laughing woman on the cheek", pexels: 5080651 },
  "back-to-back": { alt: "Two smiling friends standing back to back with arms crossed", pexels: 30689319 },
  "squish-each": { alt: "A mother and daughter squished cheek to cheek, pulling silly faces", pexels: 7403038 },
  "pile-up": { alt: "A group of friends crammed together in a selfie", pexels: 23495690 },
  scream: { alt: "A crowd of friends screaming with their hands in the air", pexels: 9668508 },
  "one-normal": { alt: "A big group pulling wild faces and poses for the camera", pexels: 3856033 },
  point: { alt: "Two friends pointing at the proud friend standing between them", pexels: 5622562 },
  "row-peace": { alt: "Three kids side by side making peace signs", pexels: 13676757 },
  "group-hug": { alt: "Three friends squeezed together in a hug", pexels: 6211208 },
  "apart-heart": { alt: "A woman making a heart with her hands during a video call", pexels: 4492134 },
  "apart-phone": { alt: "A woman smiling with her phone held to her ear", pexels: 3764486 },
  "apart-reach": { alt: "A smiling woman reaching her hand toward the camera", pexels: 3656124 },
  "apart-mirror": { alt: "Two friends doing the exact same pose with the same peace sign", pexels: 36796823 },
  "apart-toast": { alt: "A smiling woman raising her glass toward the camera", pexels: 2291450 },
  "apart-lean": { alt: "Two smiling friends leaning their heads together", pexels: 3756157 },
};
