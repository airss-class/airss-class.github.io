# applied-intro-to-r.github.io

Course website for *Applied Introduction to R for the Social Sciences* (Winter 2027), built with Quarto (1.6+).

## Where things live

| To change... | Edit |
|---|---|
| Weekly topics, dates, assigned and reference materials, due dates | `schedule.yml` (drives the Schedule page and the Course Overview table) |
| Colors | `_brand.yml` |
| Week-card/navbar styling | `theme/course-theme.scss` |
| Slides | add a `.qmd` to `slides/` (copy `_template.qmd`); it lists itself on Materials → Slides |
| Labs/workshops | add a `.qmd` to `labs/`; it lists itself on Materials → Labs & Workshops |

Decks in `slides/` share settings from `slides/_metadata.yml`.

## Build

`quarto preview` to work locally; `quarto render` builds into `docs/`.
Publishing method is still to be decided.
