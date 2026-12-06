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

## Booth strips on the Gallery page

The "A hundred years of squeezing in" section on `/gallery` shows real booth strips from Wikimedia Commons. They live in `public/photos/strips/` and are listed, with the author, licence and source link for each, in `src/content/webStrips.ts`.

They are grouped into Couples, Friends, Family and Just one. Each is CC BY, CC BY-SA, CC0 (Rijksmuseum) or public domain, all of which allow use on this site; the CC BY and CC BY-SA ones need their credit and licence link, which is shown under every photo. They have only been resized. To add one, pick a strip on Commons with one of those licences, save it to `public/photos/strips/`, and add an entry to `WEB_STRIPS` with its size, author, licence and page link.
