# Brand assets

Drop the gallery's emblem here. Nothing in the application generates it;
these are the exact filenames the code looks for.

| File | Used by | Notes |
|---|---|---|
| `logo.png` | `components/layout/brand-mark.tsx` — header, footer, auth pages | Square, transparent background, 512×512 or larger. The mark is a roundel, so it is drawn into a square box and never cropped. |
| `logo.svg` | the same, once it exists | Preferred when available: sharper at every size and smaller than the PNG. Change `LOGO_SRC` in `brand-mark.tsx` to point at it. |
| `../../src/app/icon.png` | the browser tab and the install prompt | Next.js serves any `icon.png` in `src/app/` as the favicon automatically, replacing `favicon.ico`. 512×512. |
| `../../src/app/apple-icon.png` | iOS home screen | 180×180. Optional. |
| `og.png` | Open Graph previews on WhatsApp, Viber, Facebook | 1200×630, with the mark on a solid background — transparency renders as black in most chat apps. |

The wordmark stays as live text beside the emblem rather than being baked
into the image: a logo file is invisible to a search engine, unreadable at
16px on a phone, and gone entirely if the asset fails to load.
