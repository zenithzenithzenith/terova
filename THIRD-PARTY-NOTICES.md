# Third-party notices

The MIT license in `LICENSE` covers the source written for this project: the
React components in `src/`, the build scripts (`vite.config.ts`,
`build-offline.mjs`, `serve.mjs`) and the styling in `src/index.css`.

It does **not** cover dependencies, fonts or media. Each keeps its own license.

## Runtime dependencies

| Package | Version | License |
| --- | --- | --- |
| react, react-dom | 18.3.1 | MIT |
| framer-motion | 12.x | MIT |
| lucide-react | 0.344.0 | ISC |

## Build-time dependencies

| Package | License |
| --- | --- |
| vite, @vitejs/plugin-react | MIT |
| tailwindcss, postcss, autoprefixer | MIT |
| typescript | Apache-2.0 |

`npm install` fetches these from the registry; they are not vendored into the
repository.

## Fonts

| Font | File | License |
| --- | --- | --- |
| Inter (variable, latin subset) | `public/fonts/inter-var.woff2` | OFL 1.1, see `public/fonts/OFL-Inter.txt` |

## Media

`public/videos/hero.mp4` and `public/videos/scroll.mp4` were generated for this
repository with an AI video model and are released under the same MIT terms as
the code: both 10 s, 24 fps, 1920×1080. `hero.mp4` is a mossy boulder turning in
a dark grey studio; `scroll.mp4` is a moss-covered stone globe with three metal
orbit rings, on a deep green seam. Neither is stock footage, and nothing is
downloaded from a third-party CDN at runtime.

`preview/*.png` are screenshots taken for this project, captured from the built
page after the footage above was in place, and are covered by the repository's
MIT license.
