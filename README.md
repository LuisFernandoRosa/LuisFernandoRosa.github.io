# personal-blog

Personal website + writing for Luis Fernando da Rosa: a 3D paper notebook you
open and turn page by page, holding the CV, projects and blog. Static files,
no build step.

```
index.html                  the homepage: the notebook
notebook/content.js         everything written in the notebook
notebook/notebook.js        page layout + flat fallback
notebook/book3d.js          the 3D book (three.js, WebGL)
notebook/notebook.css       paper, ink and type
writing/<slug>.md           blog posts (source, read by the notebook)
writing/<slug>.html         redirects to the post in the notebook
assets/                     portrait, icons, résumé PDF
CLAUDE.md                   working instructions
```

## Run it

    python3 -m http.server 8000

(An HTTP server is needed: the notebook reads `writing/*.md`.)
Add `?flat` to the URL for the non-3D version.

## Deploy

GitHub Pages, served directly via `.nojekyll`. Push to the default branch of
`LuisFernandoRosa.github.io` and it's live at the root URL.
