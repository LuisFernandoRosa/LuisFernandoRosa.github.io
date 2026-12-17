# personal-blog

Luis Fernando da Rosa’s website opens on a desk with three interactive
paper notebooks for CV, Projects and Blog. Each has its own index, page
numbers and ribbon. The site serves static files with no build step.

```
index.html                  homepage and reader shell
notebook/content.js         content and post references for all three volumes
notebook/notebook.js        page layout + flat fallback
notebook/book3d.js          WebGL entry point, navigation and input
notebook/engine/            geometry, lighting, motion, ribbon and page textures
notebook/desk.js            selection, layout, history and deep links
notebook/desk.css           desk lighting and fallback covers
notebook/print.js           procedural cover illustrations
notebook/fonts/             local Latin typefaces and their OFL licenses
notebook/notebook.css       paper, ink and type
writing/<slug>.md           blog posts (source, read by the notebook)
writing/<slug>.html         redirects to the post in the notebook
assets/                     portrait, icons, résumé PDF
CLAUDE.md                   working instructions
```

## Run it

    python3 -m http.server 8000

(An HTTP server is needed: the notebook reads `writing/*.md`.)
Select a cover or use the arrow keys and Enter. The camera follows the
selected notebook to its index. Use Escape or All notebooks to return to
the desk. The WebGL and CSS renderers share the same URLs, including
`/#cv`, `/#projects`, `/#blog` and `/#post-symbiotic-relationship`.
Use `?flat` to force the CSS fallback. The old single-book `?legacy`
comparison is retired.

Drag a page near either corner to turn it. Release early to let it settle
back, or flick to continue. The arrow keys turn pages. The ribbon and I key
return to the index. Use Tab and Enter for the links on a spread.

## Check the paper model

    node --test tests/notebook.mjs

The tests run without a GPU or packages on recent Node versions. For visual
inspection, `?slow=8` slows down turns and `?debug` exposes `window.__nb3d`.
Set `window.__nbHold` to a number from 0 to 1 before a turn to hold the
sheet at that fraction. Set it to `null` to resume.

## Deploy

GitHub Pages, served directly via `.nojekyll`. Push to the default branch of
`LuisFernandoRosa.github.io` and it's live at the root URL.

## Release history

| Version | Design |
| --- | --- |
| [v3.1.0](https://github.com/LuisFernandoRosa/LuisFernandoRosa.github.io/releases/tag/v3.1.0) | Six illustrated engineering projects across 16 pages in the Projects notebook. |
| [v3.0.0](https://github.com/LuisFernandoRosa/LuisFernandoRosa.github.io/releases/tag/v3.0.0) | Three illustrated notebooks on a pale background, each with its own index and ribbon. |
| [v2.0.0](https://github.com/LuisFernandoRosa/LuisFernandoRosa.github.io/releases/tag/v2.0.0) | One interactive paper notebook for the CV, projects and writing. |
| [v1.0.0](https://github.com/LuisFernandoRosa/LuisFernandoRosa.github.io/releases/tag/v1.0.0) | The original static homepage with a separate CV and individual articles. |

The first two releases were tagged retrospectively at the last commit of
each design. For future releases, add an entry here, tag the deployed commit
with `vMAJOR.MINOR.PATCH`, and publish the notes on GitHub Releases.
