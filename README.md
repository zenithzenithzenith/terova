# terova — scroll-driven landing page

**Live demo:** https://zenithzenithzenith.github.io/terova/

A single-page, fully client-side landing page for **Terova**, a circular-systems / waste-reclamation
company. Built to the supplied spec:

- React 18 + Vite + TypeScript
- Tailwind CSS (config overrides `fontFamily.sans`)
- Framer Motion (`useScroll` / `useTransform` for the per-character text reveal)
- Lucide React icons

## Run it

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build

node serve.mjs     # or: serve dist/ with no dependencies at all (http://127.0.0.1:4173)
```

`serve.mjs` is a ~90-line Node HTTP server with `Range` support (the videos need byte ranges to seek),
so the built page runs offline with nothing but Node installed.

Measured on this machine with the network fully blocked: fonts + hero video ready in ~230 ms after
`DOMContentLoaded`, scroll-scrub canvas takes over at ~0.9 s.

## Double-click (no server at all)

`offline/index.html` is a **single self-contained file** — JS, CSS, the Inter font and the favicon are
all inlined, so nothing is fetched over the network. Double-click it and it opens in the browser:

```
offline/
├── index.html     367 KB  (React + Framer Motion + styles + base64 font)
├── hero.mp4       13.7 MB
└── scroll.mp4      4.4 MB
```

Rebuild it after changing the source:

```bash
node build-offline.mjs --check     # esbuild (IIFE) + Tailwind, writes ./offline/
```

Two `file://` caveats, both handled:

- A `file://` document is its own opaque origin, so `createImageBitmap(video)` throws (tainted canvas).
  The Impact section detects `location.protocol === 'file:'` and goes straight to the spec's
  `<video>` seek-scrubbing fallback — same frames, driven by `currentTime` instead of a canvas.
- Fonts are CORS-checked even locally, so the woff2 is embedded as a `data:` URI rather than linked.

## Zones

| Zone | File | What happens |
| --- | --- | --- |
| Hero (fixed, `z-0`) | `src/components/Hero.tsx` | Full-screen card with the background video, big headline, bottom-center pitch + "Start Here", bottom-left social notch. Fades out with scroll (`opacity = 1 - scrollY / (innerHeight * 0.6)`); a `170vh` spacer gives it room. |
| About | `src/components/AboutSection.tsx` | `min-h-screen` block on `#1C261E`. Every character tracks scroll progress (`offset: ['start 0.8', 'end 0.2']`) and animates opacity `0.3 → 1`. |
| Impact | `src/components/ScrollVideo.tsx` | `sticky` full-screen canvas, scrubbed by scroll through up to 120 `ImageBitmap` frames extracted from the video (1280px max width, `requestAnimationFrame` smoothing at `0.1`). Two pinned stat overlays fade in/out over `400vh` of scroll. |

Fixed chrome: `Navbar.tsx` (top-right, squircle mark + wordmark), `DiceIcon.tsx` (bottom-right dice),
`Reveal.tsx` (IntersectionObserver fade/slide wrapper used by the hero and navbar).

## Assets (all local, no network at runtime)

| File | Size | Origin |
| --- | --- | --- |
| `public/videos/hero.mp4` | 9.1 MB · 1920×1080 · 10s | studio render of a mossy boulder turning, generated for this repo |
| `public/videos/scroll.mp4` | 11.1 MB · 1920×1080 · 10s | studio render of a moss-covered stone globe with orbit rings, generated for this repo |
| `public/fonts/inter-var.woff2` | 48 KB · latin subset, weights 300–700 | Google Fonts Inter v20 variable font |
| `public/favicon.svg` | 1 KB | inline squircle mark |

The Google Fonts `<link>` is gone: `@font-face` in `src/index.css` points at the local variable font,
so the wordmark, headline and body copy keep the exact same metrics with the network switched off.
Both video sources default to `/videos/*.mp4`. If you'd rather not ship the
media, `VITE_HERO_VIDEO_URL` / `VITE_SCROLL_VIDEO_URL` override them:

```bash
VITE_HERO_VIDEO_URL=/videos/hero.mp4 \
VITE_SCROLL_VIDEO_URL=/videos/scroll.mp4 \
npm run dev
```

## Notes

- Both videos are served from `public/`, so they are same-origin: frame extraction never hits a CORS
  problem and the hero paints on the first frame instead of waiting on a download.
- Frame extraction runs coarse-first: 12 frames across the whole clip (one every 10th slot) land in
  ~0.9 s, then the gaps fill in behind the scenes. The canvas can therefore take over almost
  immediately, and the nearest extracted frame is drawn for any scroll position that isn't filled yet.
- The scroll video falls back to `<video>` seek-scrubbing when frame extraction fails (unsupported
  `createImageBitmap`, exotic codecs), and to plain looping playback if even the duration cannot be
  read.
- Stat crossfades were nudged slightly against the raw spec so the two blocks never sit on top of
  each other: section one fades out `0.45 → 0.55`, section two fades in `0.55 → 0.63`.
- `preview/` holds reference screenshots of the running page.

## License

The code in this repository is MIT — see [LICENSE](LICENSE).

Dependencies (React, Framer Motion, Lucide, Vite, Tailwind …) keep their own
licenses. The bundled media — `public/videos/*.mp4`, `preview/*.png` — was
generated or captured for this project and ships under the same MIT terms;
details in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
