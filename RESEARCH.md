# Photo booth research notes

These notes are the research behind Side by Side's feature set, collected in December 2026.

## What people love about photo booths

- **The four-cut strip is the icon.**
  - Korea's "Life4Cuts" (인생네컷) started as one booth in Daegu in 2017, had grown to about 400 stores by late 2022,
    and has spread overseas, including California.
  - The 4-frame vertical strip and the 2×2 grid are the formats everyone recognises.
  - Sources: [Korea JoongAng Daily](https://www.koreajoongangdaily.com/korea/koreas-photo-booths-offer-creative-ways-of-leaving-memories/12031344), [SCMP](https://www.scmp.com/lifestyle/fashion-beauty/article/3318250/life-4-cuts-korean-photo-booth-trend-hits-hong-kong-4-popular-ones-try), [Korea Herald](https://www.koreaherald.com/article/10503226)
- **New frames, constantly.**
  - Booth brands release seasonal and limited frames, some almost weekly, plus fandom and celebrity collaborations.
  - Novelty drives repeat visits.
  - Source: [Korea Times](https://www.koreatimes.co.kr/lifestyle/trends/20240910/more-than-just-a-pose-celebrity-photo-booths-capture-fans-hearts)
- **Retro feel.**
  - Film grain, date stamps, frame numbers, black-and-white.
  - Part of the appeal is nostalgia for a physical, analogue keepsake.
  - Source: [SBS](https://www.sbs.com.au/language/korean/en/article/making-memories-retro-trend-from-korea-a-hit-among-australias-digital-savvy-youth/t7wm2kf6k)
- **Physical and digital together.** Booths print the strip, and many also give a QR code to download it.
- **Posing is half the fun, and half the anxiety.**
  - Finger hearts, cheek squishes, peace signs, fake-serious faces, and a sequence that tells a story across the four frames.
  - Sources: [Creatrip](https://creatrip.com/en/blog/11224), [BeautyPlus](https://beautyplus.com/academy/photo-booth-poses), [Fixthephoto](https://fixthephoto.com/photo-booth-poses.html)

## What the apps do, and where they annoy people

App-store listings (Pocketbooth, Simple Booth, FRAMED, LemonBooth and others) show:

- **Pricing:** free tiers with paid unlocks are standard, and weekly subscriptions are common and disliked.
- **Layout paywalls:** users complain when even basic layout choice is paywalled.
- **Expected features:** layout variety (strip, 2×2, triptych), retro filters, AirPrint and share.

## How that shaped Side by Side

| Insight | What we built |
| --- | --- |
| Four-cut strip is iconic | Classic 2×6 strip as the free default, printable two-up on 4×6 paper for cutting |
| Paywalled basics annoy people | 3 free layouts and 4 free frames; all filters, both modes, full-res download and print are free |
| Subscriptions are disliked | One-time Pro unlock, restore code, no account |
| New frames drive return visits | Frame system is data-driven, so adding seasonal frames is a single entry in `src/lib/frames.ts` |
| Posing anxiety | Pose guide, four-frame "stories", pose roulette, and pose prompts during the camera countdown |
| Long distance and missing friends | **Apart mode**: each person fills their half from their own device |
| Privacy worries about photo apps | Local-first processing, 24-hour shared storage, EXIF stripped, opt-in gallery with two-person consent |

## Ideas for next

- **Seasonal frame drops:** Christmas, Valentine's, Diwali, Eid, Lunar New Year, Halloween. Each is a few lines of data; an easy reason to come back.
- **Stickers and doodles** on the finished strip. Very popular in Korean booth culture.
- **GIF or "boomerang" export** of the four frames.
- **QR code** on the finish screen so someone can grab the strip on their phone. Booths do this and people expect it.
- **Event mode** (paid): a branded frame and a shared album for a wedding or party, closer to what Simple Booth or LumaBooth sell to businesses.
- **Live sync** over WebSockets or SSE instead of 4-second polling, if Apart mode takes off.
- **Print fulfilment:** order real glossy prints through a print API.
