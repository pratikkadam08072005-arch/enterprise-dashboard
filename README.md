# Hirebench – Freelancer Booking Portal

A single-page web app where clients sign in, browse a catalog of freelancers, book them, and manage those bookings. Built with plain HTML, CSS and JavaScript (no build step), so it deploys anywhere static files can be hosted.

**Live demo:** `<paste your Netlify / Vercel URL here>`

## Features

- **Simulated authentication:** name and email validation, a one-click demo account, sign out. The session is stored in the browser only.
- **Interactive catalog:** live search by name, role or tool; category filter; max hourly rate slider.
- **Full CRUD on bookings:** create from a catalog card, read in "My bookings", update date, hours and note, change status (Pending, Confirmed, Completed), and cancel with a two-step confirmation.
- **Persistent state:** user and bookings are saved to `localStorage` and restored on reload.
- **Accessible and responsive:** labelled form fields, visible keyboard focus, `aria-live` toasts, reduced-motion support, light and dark themes, mobile-first layout.

## Architecture

```mermaid
flowchart LR
  U[User] --> R[Hash router<br/>#catalog / #bookings]
  R --> A{Signed in?}
  A -- No --> L[Login view]
  A -- Yes --> C[Catalog view]
  A -- Yes --> B[Bookings view]
  L --> S[(State object S)]
  C --> M[Booking dialog]
  M --> S
  B --> S
  S <--> P[(localStorage<br/>hirebench:v1)]
```

| Layer | Responsibility |
|-------|----------------|
| State (`S`) | `user`, `bookings`, catalog `filter`; single source of truth |
| Persistence | `save()` writes JSON to `localStorage`; loaded in a try/catch on start |
| Views | `renderLogin`, `renderCatalog`, `renderBookings` rebuild the DOM from state |
| Safety | All user text passes through `esc()` before it reaches `innerHTML` |

## Setup

```bash
git clone https://github.com/<your-username>/hirebench.git
cd hirebench
# open index.html directly, or serve it locally:
npx serve .
```

## Deploy

**Netlify:** push the repo to GitHub, then Add new site, Import from Git, leave build command empty, publish directory `.`.
**Vercel:** Import the repo, framework preset "Other", no build command.
**GitHub Pages:** Settings, Pages, deploy from the `main` branch, root folder.

## Project structure

```
hirebench/
├── index.html   # app markup, styles and logic
└── README.md
```

## Possible next steps

Real authentication and a backend (Supabase or Firebase), payment integration, availability calendars, freelancer-side dashboard, automated tests.
