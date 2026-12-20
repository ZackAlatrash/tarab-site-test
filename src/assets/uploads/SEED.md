# Seed photos (Task 3)

One JPEG per D image slot, q88, long edge ≤ 2400 px. Each reproduces D's exact framing: the crop box was found by
multi-scale template matching (OpenCV, normalised cross-correlation) of D's largest file against every original in
`assets/photos/**`, `source-material/**` and `assets/video/*-poster.jpg`, then cut from the highest-resolution
original that contains it (crop box in that original's pixels, left,top width×height). Matches within 1 % of a
whole image were snapped to the full frame. Every seed, scaled back to D's size, correlates ≥ 0.94 with D's file
(most ≥ 0.99; see the task-3 report).

Content refers to these as `src: 'uploads/<file>'`. Alt text: copy EN/NL from D (`designs/option-d/js/content.js`
i18n strings, key in the last column).

Not seeded here: video posters (`v-*`, Task 4), the logo and favicons (developer assets). The share image (`og`) was
added in Task 2 as D's own 1200×630 file (not matched against the originals).
The hero, who and ney seeds equal D's poster frames of the ambient loops (first frame), so the loop swap stays seamless.

| Slot | Seed file | Size | D file(s) | Source | Crop box | D alt |
|---|---|---|---|---|---|---|
| hero | `uploads/hero-choir-stage.jpg` | 1600×900 | hero-v-960/1600 (poster of the hero loop) | `assets/video/hero-choir-and-ensemble-poster.jpg` (1600×900) | 0,0 1600×900 (full) | i18n `hero.alt` |
| beam | `uploads/beam-haze-light.jpg` | 1800×1005 | gen-haze-beam-900/1800 | `designs/option-d/img/gen-haze-beam-1800.webp` (1800×1005) | 0,0 1800×1005 (full) | decorative (alt="") |
| who | `uploads/who-singers-closeup.jpg` | 576×720 | who-v-432 (poster of the who loop) | `assets/video/choir-singers-closeup-poster.jpg` (1280×720) | 352,0 576×720 | i18n `who.alt` |
| maestro | `uploads/maestro-portrait-tuxedo.jpg` | 941×1129 | maestro-tux-600/940 | `assets/photos/old-site/maestro-portrait-tuxedo.jpg` (2000×1333) | 720,204 941×1129 | i18n `maestro.alt` |
| ney | `uploads/ney-maestro-playing.jpg` | 640×360 | ney-v-640 (poster of the ney loop) | `assets/video/maestro-ney-poster.jpg` (640×360) | 0,0 640×360 (full) | i18n `play.alt` |
| work-1 | `uploads/work-01-conducting-sabah-fakhri.jpg` | 1534×2045 | m-conduct-700 | `source-material/Maystro Majed Sarai Edin With Sabah Fakhri.jpg` (3504×2336) | 1969,0 1534×2045 | i18n `work.1.alt` |
| work-2 | `uploads/work-02-doha-festival.jpg` | 899×1199 | m-doha-700 | `assets/photos/heritage/doha-festival-maestro-conducting.jpg` (2000×1331) | 719,100 899×1199 | i18n `work.2.alt` |
| work-3 | `uploads/work-03-zwolle-cream-suit.jpg` | 1801×2400 | m-zwolle-700 | `source-material/Zwolla concet.JPG` (6000×4000) | 2949,998 2252×3001 | i18n `work.3.alt` |
| work-4 | `uploads/work-04-rehearsal-arms-raised.jpg` | 844×1125 | m-arms-700 | `assets/photos/old-site/rehearsal-maestro-arms-raised.jpg` (2000×1126) | 590,0 844×1125 | i18n `work.4.alt` |
| choir-panorama | `uploads/choir-panorama-zwolle-odeon.jpg` | 2400×1600 | choir-zwolle-1000/2000 | `source-material/Zwolla concet 2.JPG` (6000×4000) | 0,0 6000×4000 (full) | i18n `choir.alt` |
| choir-group | `uploads/choir-group-new-year-set.jpg` | 2400×1600 | choir-group-1400 | `source-material/Tarab with consensus choir.JPG` (6240×4160) | 0,0 6240×4160 (full) | i18n `choir.alt2` |
| choir-dress | `uploads/choir-dress-black-gold.jpg` | 2000×1170 | choir-blackgold-1400 | `assets/photos/old-site/choir-black-gold-dresses-curtain.jpg` (2000×1170) | 0,0 2000×1170 (full) | i18n `choir.alt3` |
| rehearsal-oud | `uploads/rehearsal-oud-qanun.jpg` | 2000×1126 | rehearsal-oud-900/1600 | `assets/photos/old-site/rehearsal-with-oud-and-qanun.jpg` (2000×1126) | 0,0 2000×1126 (full) | i18n `reh.alt` |
| rehearsal-circle | `uploads/rehearsal-circle-from-above.jpg` | 2000×1126 | rehearsal-circle-900 | `assets/photos/old-site/rehearsal-cafe-circle.jpg` (2000×1126) | 0,0 2000×1126 (full) | i18n `reh.alt2` |
| orchestra-1 | `uploads/orchestra-01-sabah-fakhri.jpg` | 2400×1600 | h-sabah-700/1200 | `source-material/Maystro Majed Sarai Edin With Sabah Fakhri 2.jpg` (3504×2336) | 0,0 3504×2336 (full) | i18n `orch.1.alt` |
| orchestra-2 | `uploads/orchestra-02-karima-skalli.jpg` | 2000×1331 | h-skalli-700/1200 | `assets/photos/heritage/doha-karima-skalli.jpg` (2000×1331) | 0,0 2000×1331 (full) | i18n `orch.2.alt` |
| orchestra-3 | `uploads/orchestra-03-lotfi-bouchnak-applause.jpg` | 2000×1331 | h-bouchnak-700/1200 | `assets/photos/heritage/doha-2010-lotfi-bouchnak-2.jpg` (2000×1331) | 0,0 2000×1331 (full) | i18n `orch.3.alt` |
| orchestra-4 | `uploads/orchestra-04-lotfi-bouchnak-singing.jpg` | 2000×1331 | h-bouchnak1-700/1200 | `assets/photos/heritage/doha-2010-lotfi-bouchnak-1.jpg` (2000×1331) | 0,0 2000×1331 (full) | i18n `orch.4.alt` |
| orchestra-5 | `uploads/orchestra-05-mayada-greeting.jpg` | 2400×1600 | h-mayada-700/1200 | `source-material/Mayada Hennawi Opera House.jpg` (5616×3744) | 0,0 5616×3744 (full) | i18n `orch.5.alt` |
| orchestra-6 | `uploads/orchestra-06-mayada-singing.jpg` | 2000×1333 | h-mayada2-700/1200 | `assets/photos/old-site/orchestra-with-mayada-el-hennawy-2.jpg` (2000×1333) | 0,0 2000×1333 (full) | i18n `orch.6.alt` |
| orchestra-7 | `uploads/orchestra-07-semicircle.jpg` | 2400×1600 | h-orchestra-700/1200 | `source-material/Tarab Orchestra.jpg` (5616×3744) | 0,0 5616×3744 (full) | i18n `orch.7.alt` |
| orchestra-8 | `uploads/orchestra-08-full-stage.jpg` | 2400×1600 | h-orchestra2-700/1200 | `source-material/Tarab Orchestra 2.jpg` (5616×3744) | 0,0 5616×3744 (full) | i18n `orch.8.alt` |
| concert-1 | `uploads/concert-01-zwolle-singers.jpg` | 1920×2400 | c-zwolle-detail-900 | `source-material/Zwolla concet.JPG` (6000×4000) | 3700,751 2198×2747 | `content.js` past[].alt |
| concert-2 | `uploads/concert-02-new-year-concertgebouw.jpg` | 2400×1601 | p-nyhall-900 | `source-material/2-Tarab Choir New year 2022.jpg` (3543×2363) | 0,0 3543×2363 (full) | `content.js` past[].alt |
| concert-3 | `uploads/concert-03-utrecht-tivoli.jpg` | 2400×1351 | c-utrecht-900 | `source-material/Utrecht 2023.JPG` (6240×3512) | 0,0 6240×3512 (full) | `content.js` past[].alt |
| concert-4 | `uploads/concert-04-haarlem.jpg` | 2400×1092 | c-haarlem-900 | `source-material/Tarab Choir Harlem Concet 1.jpeg` (4096×1864) | 0,0 4096×1864 (full) | `content.js` past[].alt |
| gallery-01 | `uploads/gallery-01-costumes-desert.jpg` | 1302×958 | g-costumes-1200 | `assets/photos/from-profile/stage-colourful-costumes.jpg` (1439×960) | 0,2 1302×958 | i18n `gallery.a1` |
| gallery-02 | `uploads/gallery-02-singers-seated.jpg` | 2400×1601 | c-choir-group-portrait-seated | `source-material/Tarab Chior 4.jpg` (3543×2363) | 0,0 3543×2363 (full) | i18n `gallery.a2` |
| gallery-03 | `uploads/gallery-03-hall-tall.jpg` | 899×1364 | g-hall-tall-700 | `assets/photos/from-profile/concert-hall-choir-audience-1.jpg` (2048×1365) | 574,1 899×1364 | i18n `gallery.a3` |
| gallery-04 | `uploads/gallery-04-palm-stage.jpg` | 2048×932 | g-palm-1600 | `assets/photos/from-profile/orchestra-palm-backdrop.jpg` (2048×932) | 0,0 2048×932 (full) | i18n `gallery.a4` |
| gallery-05 | `uploads/gallery-05-black-gold-line.jpg` | 2000×1334 | g-dress-hires-1200 | `assets/photos/old-site/choir-traditional-dress-stage-hires.jpg` (2000×1334) | 0,0 2000×1334 (full) | i18n `gallery.a5` |
| gallery-06 | `uploads/gallery-06-haarlem-wide.jpg` | 2400×1092 | g-haarlem-1600 | `source-material/Tarab Choir Harlem Concet 2.jpeg` (4096×1864) | 0,0 4096×1864 (full) | i18n `gallery.a6` |
| gallery-07 | `uploads/gallery-07-choir-blue-hall.jpg` | 2400×1600 | choir-blue-1000 | `source-material/Tarab Chior.JPG` (6240×4160) | 0,0 6240×4160 (full) | i18n `gallery.a7` |
| partners | `uploads/partners-new-year-lights.jpg` | 1920×2400 | partners-lights-900 | `source-material/5-new year 2022.JPG` (6240×4160) | 1460,134 3220×4026 | i18n `partners.alt` |
| og (share image, `settings.ogImage`) | `uploads/og-choir-red-stage.jpg` | 1200×630 | og.jpg | `designs/option-d/img/og.jpg` (1200×630, D's own file) | 0,0 1200×630 (full) | HTML `og:image:alt` (no NL in D) |

Notes:
- `beam` is the one AI-generated image. Its original (`designs/option-c/generated/haze-beam-1.png`, 1376×768) is
  smaller than D's file, so D's own 1800 px file is exported.
- `hero`, `ney` use the loop poster JPEG at the same size as D's file (the source of D's WebP; no larger original exists).
- `who` is cut from the 1280×720 loop poster (576×720, larger than D's 432×540).
