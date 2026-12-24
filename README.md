# Fingo homepage

Static site, no build step. Open with any static server:

```bash
python3 -m http.server 4173
```

- `index.html`: page text and section order. The research areas also set the headings and order in Papers & datasets. Pre-training lists datasets. For other areas, match each project link (e.g. `#dragav`) to its key in `PAPERS` and `previews` (e.g. `dragav`).
- `css/style.css`: base styles and section colors; `css/motion.css`: opening, scroll transitions and footer
- `js/flow.js`: opening ribbon, which unrolls into the curved wall and then drops four pictures into the research areas
- `js/scenes.js`: transitions between sections and the footer wordmark
- `js/main.js`: demo content, paper list (`PAPERS`), organization link (`ORG`)
- `js/motion-data.js`: DragAV point paths and audio levels, taken from the DragAV project page
- `media/`: clips and images from the FlowDirector, DragAV, LayerT2V, InsertFuse, RewardFlow and STEP-OPD project pages, and from the RewardFlow, STEP-OPD, Sketch Then Paint and A²-Edit papers; `og.jpg` is the link preview

After changing anything in `css/` or `js/`, run `python3 version.py` before committing. It updates the `?v=` part of the links in `index.html`, so visitors never get a new page with old cached styles.

To publish on GitHub Pages, push these files to `fingo-gen/fingo-gen.github.io`.
