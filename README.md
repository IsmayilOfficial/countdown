# Countdown

A clean, responsive coming-soon launch page with an editable target date saved directly in the browser, zero-padded tabular numerals, and smooth per-digit roll transitions.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=1F1A17)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)

> Original live demo: [heuristic-snyder-888f2b.netlify.app](https://heuristic-snyder-888f2b.netlify.app/)

---

## Screenshots

### Launch Page
![Countdown launch page preview](docs/screenshots/desktop-preview.jpg)

### Editable Target Date Dialog
![Set launch date dialog preview](docs/screenshots/editor-dialog.jpg)

---

## Features

- **Instant load** — Renders the countdown synchronously on first paint with no placeholder flash.
- **Zero-padded tabular numerals** — Consistent two-digit formatting (`09`, `05`, `00`) powered by `IBM Plex Mono` with `tabular-nums` so digits never shift width.
- **Smooth per-digit animations** — Only the digits that change animate each second, using compositor-only `transform` and `opacity` transitions.
- **Editable future date & headline** — Click **Edit date** or **Set launch date** to pick a custom target date/time, update the headline, or jump ahead with quick offsets (`+1 hour`, `+1 day`, `+7 days`, `+30 days`).
- **Browser persistence** — Settings are stored automatically in `localStorage` under `countdown_launch_config_v1` (defaults to 30 days ahead on first visit).
- **Graceful completion state** — Clamps cleanly to `00` when the target arrives instead of showing negative numbers, and updates the status copy.
- **Responsive & accessible** — Two-column desktop layout that stacks cleanly on mobile, keyboard-friendly native `<dialog>`, WCAG AA contrast, and full `prefers-reduced-motion` support.
- **Preserved illustration** — Keeps the original `coffe-break.svg` artwork framed on a gallery off-white canvas with warm espresso accents.

---

## Built With

<p align="left">
  <img src="https://skillicons.dev/icons?i=html,css,js,nodejs,express" alt="HTML5, CSS3, JavaScript, Node.js, and Express icons" />
</p>

| Technology | Role |
| --- | --- |
| **HTML5** | Semantic structure, accessible `<dialog>` modal, and timer markup |
| **CSS3** | Custom properties, responsive CSS Grid layout, and keyframe digit transitions |
| **Vanilla JavaScript** | Second-aligned countdown loop, per-digit diffing, validation, and `localStorage` persistence |
| **Node.js & Express** | Lightweight static file server on port `3000` (`server.js`) |
| **SVG** | Original `coffe-break.svg` café illustration |
| **Google Fonts** | `Plus Jakarta Sans`, `DM Sans`, and `IBM Plex Mono` |

---

## Project Structure

```text
countdown/
├── index.html              # Page markup and native date editor dialog
├── style.css               # Theme tokens, responsive layout, and digit animations
├── app.js                  # Countdown engine, persistence, and form handling
├── coffe-break.svg         # Original coffee-break illustration
├── server.js               # Express static server (port 3000)
├── package.json            # Scripts and Express dependency
└── docs/
    └── screenshots/
        ├── desktop-preview.jpg
        └── editor-dialog.jpg
```

---

## Getting Started

### Prerequisites

- **Node.js** 18 or later
- **npm**

### Run Locally

```bash
# Install dependencies
npm install

# Start the server on http://localhost:3000
npm run dev
```

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Express static server on `http://0.0.0.0:3000` |
| `npm start` | Same as `dev` (production start command) |
| `npm run lint` | Run Node.js syntax checks on `server.js` and `app.js` |
| `npm run build` | No-op message (static site requires no build step) |

---

## Customization

- **Default headline & offset** — Adjust `DEFAULT_HEADLINE` and `DEFAULT_OFFSET_DAYS` at the top of `app.js`.
- **Colors & typography** — Edit the `:root` CSS custom properties in `style.css` (`--bg`, `--surface`, `--ink`, `--accent`, etc.).
- **Illustration** — Replace `coffe-break.svg` or update the `<img>` source in `index.html`.
- **Reset saved state** — Use **Reset default** inside the **Edit date** dialog, or clear `countdown_launch_config_v1` in browser DevTools → Application → Local Storage.
