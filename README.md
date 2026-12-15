# personal-blog

Personal website + writing for Luis Fernando da Rosa: a 3D paper notebook you
open and turn page by page, holding the CV, projects and blog. Static files,
no build step.

```
index.html                  the homepage: the notebook
notebook/content.js         everything written in the notebook
notebook/notebook.js        page layout + flat fallback
notebook/book3d.js          WebGL entry point, navigation and input
notebook/engine/            geometry, lighting, motion, ribbon and page textures
notebook/legacy.js           previous 3D renderer for comparison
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
The new renderer loads by default. Use `?legacy` to compare the previous renderer
or `?flat` to force the CSS fallback. Each mode accepts the same section and
post fragments, for example `/?legacy#projects` and `/#projects`.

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
