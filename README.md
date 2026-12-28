# DJ Sabbath — website

A minimalist, motion-sensitive site for **DJ Sabbath**: a DJ service page and a Technical Photography page. Plain HTML, CSS and JavaScript. No build step.

## What "motion-sensitive" means here

- **Reacts to movement:** the hero photo, lime slashes, headline and logo drift in layers as the mouse moves. On phones the same happens when you tilt the device (gyroscope). On iPhone, a small **"Tap to enable tilt"** button appears because iOS asks for permission first.
- **Reacts to energy:** the equaliser bars and the logo's lime echo get stronger the faster you move or scroll. The services marquee speeds up and changes direction with your scrolling.
- **Live hero clip:** the hero photo comes alive as a 19-second looping clip (`assets/hero-set.mp4`) shot from the same angle behind the DJ — he works the platter while the crowd throws its hands up. The grade keeps him a dark silhouette — no face or profile reads — and the still photo is graded to match. It autoplays muted and loops; two pills on the photo **pause the set** (which hands the interactive deck below back) and **turn the rave track on**, a 128 BPM bed with a spoken "DJ Shabbat" drop. It never plays when motion is off, when the hero is scrolled away or when the tab is hidden, and falls back to the still photo if the browser blocks autoplay.
- **Live turntable:** in the hero photo the jog wheel spins at 33⅓ rpm with a lime position light. Stage lights, pads, play button and level meters pulse at 124 BPM. Scrolling scratches the record (down = forward, up = rewind), and you can grab the platter with the mouse or a finger to scratch it yourself.
- **Respects motion sensitivity:** if a visitor's device has *Reduce Motion* turned on, all movement is off by default. A **Motion on/off** pill in the bottom-left corner lets anyone switch it, and the browser remembers their choice.

## Pages

- `index.html`: DJ service (home)
- `photography.html`: **Technical Photography**. The portrait sits in a camera viewfinder with an autofocus box on the eyes, and its key light follows your cursor (or your phone's tilt). A **loupe** inspects the photo at full resolution with a live pixel readout (position + colour). The **measured palette** shows colours sampled from the photo, with hex codes and L\* lightness; picking one jumps the loupe to where it was measured.

## Files

```
index.html        DJ service page
photography.html  Technical Photography page
styles.css        design (colours, fonts, layout) for both pages
script.js         motion engine, live deck, WhatsApp link config
photography.js    loupe + palette interactions
assets/           logo (white + lime), DJ photo + hero clip, portrait, favicon, social images
```

## Editing contact details

- **WhatsApp:** change `WHATSAPP_NUMBER` (international format, digits only) at the top of `script.js`. The pre-filled messages are in `WHATSAPP_MESSAGES`: `default` for DJ bookings, `photo` for photography. Also update the displayed number `+234 912 198 2158` in both HTML files.
- **Email / Instagram:** search both HTML files for `djsabbath26`.
- **Photography copy:** the "Approach" text on `photography.html` is placeholder wording. Edit it to match the real service.

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Publish (GitHub Pages)

Go to repo **Settings → Pages → Deploy from a branch**, pick the branch and `/ (root)`, then save. After it goes live, change `og:image` in `index.html` to the full URL (e.g. `https://<user>.github.io/djsabbath/assets/og-image.jpg`) so link previews show the logo.
