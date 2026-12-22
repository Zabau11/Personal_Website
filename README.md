# David Sabau

[Personal site and essays](https://zabau.ceo) in HTML, CSS and vanilla JavaScript.

## Local preview

Run `python3 -m http.server 5500 --bind 127.0.0.1` from the project directory and open [the local site](http://127.0.0.1:5500/). There is no build step.

Home, Work and Thoughts each have their own HTML file. Home previews both Work and Thoughts, including the two latest essays.

## Files

- `index.html`, `projects.html` and `thoughts.html` contain the three main pages.
- `hard-enough.html`, `2026.html` and `2025.html` contain the essays. The old `writing.html` URL redirects to Thoughts.
- `styles.css` controls the layout and colors.
- `sky.js` draws the night behind every page: stars, shooting stars and the aurora.
- `landscape.js` draws the lake at the end of every page, with mountains that rise on scroll and water that ripples under the pointer.
- `ink.js` writes headings stroke by stroke. It covers letters, digits and common punctuation, so new essay titles work without extra steps.
- `motion.js` times the entrances, the swaying words and the runner's lap. With reduced motion on, everything stays still.
- `images/` contains the runner, still versions of the lake for browsers without JavaScript and the social preview.
- `fonts/` contains Nothing You Could Do and Shantell Sans with their licenses.

Vercel supplies the analytics script at `/_vercel/insights/script.js` in production.
