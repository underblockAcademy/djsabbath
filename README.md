# DJ Sabbath — website

A minimalist, motion-sensitive one-page site for **DJ Sabbath** (Professional DJ Service). Plain HTML, CSS and JavaScript. No build step.

## What "motion-sensitive" means here

- **Reacts to movement:** the hero photo, lime slashes, headline and logo drift in layers as the mouse moves. On phones the same happens when you tilt the device (gyroscope). On iPhone, a small **"Tap to enable tilt"** button appears because iOS asks for permission first.
- **Reacts to energy:** the equaliser bars and the logo's lime echo get stronger the faster you move or scroll. The services marquee speeds up and changes direction with your scrolling.
- **Respects motion sensitivity:** if a visitor's device has *Reduce Motion* turned on, all movement is off by default. A **Motion on/off** pill in the bottom-left corner lets anyone switch it, and the browser remembers their choice.

## Files

```
index.html     page content
styles.css     design (colours, fonts, layout)
script.js      motion engine + WhatsApp link config
assets/        logo (white + lime), DJ photo, favicon, social preview image
```

## Editing contact details

- **WhatsApp:** change `WHATSAPP_NUMBER` (international format, digits only) and `WHATSAPP_MESSAGE` at the top of `script.js`. Also update the displayed number `+234 912 198 2158` in `index.html`, which appears twice.
- **Email / Instagram:** search `index.html` for `djsabbath26`.

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Publish (GitHub Pages)

Go to repo **Settings → Pages → Deploy from a branch**, pick the branch and `/ (root)`, then save. After it goes live, change `og:image` in `index.html` to the full URL (e.g. `https://<user>.github.io/djsabbath/assets/og-image.jpg`) so link previews show the logo.
