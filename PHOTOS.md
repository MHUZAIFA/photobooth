# Adding the site photos

The site has 6 photo spots. Until you add photos, each shows a plain grey box. This takes about 15 minutes.

## What to download

Use free photos from **Unsplash** (<https://unsplash.com>) or **Pexels** (<https://www.pexels.com>).

- Both are free to use on a website.
- On Unsplash, skip anything marked **Unsplash+**. Those aren't free.

| File name | What it should show | Shape | Search for |
| --- | --- | --- | --- |
| `hero.jpg` | Two or three friends laughing inside (or right in front of) a photo booth | Landscape, roughly 4:3 | "photo booth friends" |
| `together.jpg` | A few friends squeezed together taking a selfie | Landscape, 3:2 | "friends selfie laughing" |
| `apart.jpg` | Someone smiling at their phone or laptop on a video call | Landscape, 3:2 | "video call smiling", "long distance" |
| `poses.jpg` | Friends pulling funny faces or posing for a camera | Landscape, 3:2 | "friends funny faces camera" |
| `strips.jpg` | Photo booth strips held in a hand or lying on a table | Any | "photo booth strip" |
| `print.jpg` | Printed photos spread out on a table | Any | "printed photos table" |

`strips.jpg` and `print.jpg` aren't on the page yet; they're spares for later.

### Tips for photos that feel natural

- Pick candid moments, like mid-laugh or not quite looking at the camera, over stiff studio poses.
- Daylight or warm indoor light, real places, real clothes.
- Avoid photos with text, logos or heavy filters.

## How to add them

1. Download each photo. On Unsplash, choose **Download → Medium**; about 1600 px wide is plenty.
2. Rename it to the file name in the table, for example `hero.jpg`.
3. Put it in the folder **`public/photos/`** in this project.
4. Open **`src/content/photos.ts`** and add the photographer's name, so they're thanked in the footer:

   ```ts
   hero: {
     file: "hero.jpg",
     alt: "Two friends laughing inside a photo booth",
     credit: "Jane Doe on Unsplash",
     creditUrl: "https://unsplash.com/@janedoe",
   },
   ```

   Also update `alt` so it describes **your** photo. Screen readers read it aloud.
5. Refresh the page. The grey box is replaced by your photo.

## Using your own photos instead

Your own photo-booth strips and photos of real people (with their OK) will always look the most genuine. Use the same file names and leave out the `credit`.

## Sample strips on the Gallery page

The gallery wall opens with five sample strips (a couple, a family, friends) so it never looks empty. They are drawn in the browser by the booth's own renderer, with real layouts, frames and filters, so they always match what the booth makes. Approved visitor strips are added after them.

- Photos: `public/photos/samples/<pexels id>.jpg`, from Pexels (free to use, no attribution required: <https://www.pexels.com/license/>). Each strip uses one photo shoot, so the same people appear in every frame.
- Definitions: `src/content/sampleStrips.ts` (layout, frame, filter, caption, date and photos for each).

To add one, download a Pexels shoot (about 720 px on the long edge), save it with its Pexels id as the file name, and add an entry to `SAMPLE_STRIPS`.

## Pose photos on the Poses page

Each pose card shows a real photo of the pose. Hovering it (or pressing **How to**) swaps in the moving figure.

- Photos: `public/photos/poses/<pose id>.jpg`, cropped to 720×540, from Pexels (free to use, no attribution required).
- List: `src/content/posePhotos.ts` (alt text and the Pexels id for each pose). A pose without an entry just shows its figure, as "Mirror twins" does now.

To swap one, download the Pexels photo, crop it to 4:3, save it under the pose id, and update its entry.
