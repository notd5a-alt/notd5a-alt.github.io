# ahmadas.dev

Personal portfolio of Ahmad Abu Shawer: software engineer, applied ML & cybersecurity.

Static site, no build step. Hosted on GitHub Pages straight from the repository root.

## Pages

- `index.html`: main site (boot screen, particle cloud, about, experience, projects, garage)
- `smishing.html`: web edition of the senior design paper *Generating and Detecting Smishing Messages in the Age of LLMs*
- `404.html`: page GitHub Pages shows for missing URLs

## Files

| File | What it does |
| --- | --- |
| `style.css`, `main.js` | main page styles and effects (WebGL particles, scramble/warp text, hold-to-breathe) |
| `paper.css`, `paper-fx.js` | paper page styles and the same effects |
| `sound.js` | shared WebAudio engine (background sound, off by default and set by the button; cursor sounds, always on with a mouse) |
| `audio-extras.js` | optional extras: reverb, section chords, scramble ticks, engine revs. Remove the file and its `<script>` tags to drop them |
| `transition.js` | page-wipe transitions between pages |
| `images/`, `smishing/` | photos, renders and paper figures (WebP) |

three.js and the fonts load from jsDelivr and Google Fonts.

## Run locally

```
python -m http.server 5173
```

then open http://localhost:5173. Opening the HTML file directly won't work, because the scripts are ES modules.
