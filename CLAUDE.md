# DJ Sabbath site — working notes

## Branching
- Work on and push to `main`. It is the repository's default branch, and the
  owner has asked for changes to land there directly rather than on a
  `claude/*` branch. Only open a pull request if asked for one.

## The site
- Static, no build step: `index.html`, `photography.html`, `styles.css`,
  `script.js`, `assets/`. Open the file or serve the folder to preview.
- `script.js` is one IIFE holding the whole motion engine. Everything in it
  respects `prefers-reduced-motion` and the on-page motion toggle: new motion
  should check `motionOn` and stop when the page is hidden or scrolled away.
- The hero `.deck` overlay (jog wheel, pads, meters) is positioned in percent
  against `assets/dj.jpg`'s exact 1010 x 1032 frame. Replacing that photo with
  a differently proportioned one moves every control off its target.
- `assets/hero-set.mp4` is the 19-second hero clip. It is cross-faded end to
  start so it loops cleanly, plays muted and in view only, and falls back to
  the photo when autoplay is refused.
