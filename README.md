# Countdown

A clean, responsive coming-soon launch page with shareable URL links, multiple saved countdown events, a progress bar, warm light/dark themes, smooth per-digit roll transitions, and a celebration chime at zero.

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
- **Shareable URL links** — Click **Copy share link** to generate a URL encoding the event title, target date, start timestamp, and timezone (`?title=...&date=...&start=...&tz=...`) that opens and saves automatically on visit.
- **Add to Calendar** — Export any countdown as a standard `.ics` calendar file or open a prefilled Google Calendar event link directly from the **Add to calendar** menu.
- **Timezone picker** — Preview the target launch date and time in local time, UTC, or major world timezones right below the progress bar.
- **Fullscreen presentation mode** — Switch into a distraction-free fullscreen display for screens and livestreams, with `Esc` or an unobtrusive exit control.
- **Multiple saved countdowns** — Create, switch between, edit, or delete multiple countdown events in the workspace switcher bar, persisted in `localStorage`.
- **Progress bar toward launch** — Subtle horizontal track below the timer showing elapsed percentage from start to target date.
- **Warm light & dark themes** — Toggle between the off-white gallery canvas and warm espresso dark mode, persisted across visits.
- **Zero-padded tabular numerals & smooth digit animations** — Consistent two-digit formatting (`09`, `05`, `00`) with `IBM Plex Mono` and compositor-only `transform`/`opacity` roll transitions.
- **Celebration burst & optional chime** — Warm bronze/cream particle burst and synthesized Web Audio four-note chime when a live countdown reaches zero, plus a replay option and `+15 sec` quick test preset.
- **Responsive & accessible** — Two-column layout preserving the original `coffe-break.svg` illustration, keyboard-friendly `<dialog>`, WCAG AA contrast, and `prefers-reduced-motion` support.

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
