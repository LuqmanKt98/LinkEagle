# LinkEagle

**Affiliate Link Management & Analytics Platform** — a local, self‑hosted MERN application that shortens affiliate URLs into shareable short links, organizes them into campaigns, and reports real‑time analytics (clicks, conversions, device, browser, OS, location, and referrer) from a single dashboard.

Built with **React + Tailwind CSS** (frontend), **Node.js + Express** (backend), and **local MongoDB** — no cloud services, no paid APIs, everything runs on your machine.

![LinkEagle dashboard](docs/screenshots/dashboard.png)

---

## Table of contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Project structure](#project-structure)
4. [Prerequisites](#prerequisites)
5. [Step 1 — Install & run local MongoDB](#step-1--install--run-local-mongodb)
6. [Step 2 — Configure the backend](#step-2--configure-the-backend)
7. [Step 3 — Seed the demo data](#step-3--seed-the-demo-data)
8. [Step 4 — Run the backend](#step-4--run-the-backend)
9. [Step 5 — Run the frontend](#step-5--run-the-frontend)
10. [Demo credentials](#demo-credentials)
11. [How short links, clicks & conversions work](#how-short-links-clicks--conversions-work)
12. [Environment variables](#environment-variables)
13. [API reference](#api-reference)
14. [Data model](#data-model)
15. [Available scripts](#available-scripts)
16. [Troubleshooting](#troubleshooting)
17. [License](#license)

---

## Features

- **Authentication** — register, log in, log out. Passwords are hashed with bcrypt, sessions use JWT, and every API route that touches user data is protected. Users can only ever see their own links, campaigns, clicks, and conversions.
- **Link management** — create a short link from a destination URL + title, with an optional custom alias (validated for allowed characters and rejected if already taken). Edit, delete, copy, search (by title or URL), and filter by campaign.
- **Redirect & click tracking** — requesting a short link (`GET /:code`) 302‑redirects to the destination and records a click with timestamp, device type, browser, OS, country/city (offline IP lookup), and referrer. Unknown codes return a 404 and record nothing.
- **Conversion tracking** — a conversion endpoint (`GET /api/convert/:code`, optionally a 1×1 tracking pixel) records a conversion, optionally with a value and originating click.
- **Campaigns** — create, edit, delete campaigns; assign links; view aggregated per‑campaign analytics. Deleting a campaign unassigns its links (the links remain).
- **Dashboard & analytics** — totals for links / clicks / conversions, conversion rate, clicks over time, device breakdown, top links, and recent activity; per‑link analytics with device, location, referrer, and browser breakdowns; a time‑range filter (last 7 days / last 30 days / all time). Data auto‑refreshes every 20 seconds for a near‑real‑time feel.
- **Responsive UI** — works on desktop and mobile, no runtime errors, matches the provided wireframes.

---

## Tech stack

| Layer      | Technology                                                                 |
| ---------- | -------------------------------------------------------------------------- |
| Frontend   | React 18, Vite, React Router, Tailwind CSS, Recharts (charts), Axios       |
| Backend    | Node.js, Express                                                           |
| Database   | MongoDB (local) with Mongoose                                              |
| Auth       | JWT (jsonwebtoken) + bcryptjs password hashing                            |
| Enrichment | `ua-parser-js` (device/browser/OS) + `geoip-lite` (offline IP → location) |

All libraries are free and run locally. No MongoDB Atlas, hosting accounts, or paid APIs are used.

---

## Project structure

```
LinkEagle/
├── backend/                 # Node.js + Express API
│   ├── seed/
│   │   └── seed.js          # Reads data/sample_data.json and synthesizes history
│   ├── src/
│   │   ├── config/db.js     # MongoDB connection
│   │   ├── models/          # User, Campaign, Link, Click, Conversion (Mongoose)
│   │   ├── controllers/     # auth, link, campaign, tracking, analytics
│   │   ├── routes/          # /api/auth, /api/links, /api/campaigns, /api/analytics, /api/convert
│   │   ├── middleware/      # JWT auth, error handling
│   │   ├── utils/           # short code, UA/geo enrichment, async wrapper
│   │   ├── app.js           # Express app (incl. GET /:code redirect route)
│   │   └── server.js        # Entry point
│   ├── .env.example
│   └── package.json
│
├── frontend/                # React + Tailwind CSS app (Vite)
│   ├── src/
│   │   ├── api/             # Axios client
│   │   ├── context/         # Auth + Toast providers
│   │   ├── components/      # Layout, charts, modals, etc.
│   │   ├── pages/           # Login, Register, Dashboard, Links, LinkAnalytics, Campaigns, Analytics, Settings
│   │   └── utils/           # formatting helpers
│   ├── .env.example
│   └── package.json
│
├── data/                    # Provided assets (DO NOT MOVE — the seed reads from here)
│   ├── sample_data.json
│   └── linkeagle_logo.png
│
├── PRD.pdf
└── README.md                # you are here
```

> ⚠️ Keep the `data/` folder at the repository root — the seed script reads `data/sample_data.json` from there.

---

## Prerequisites

- **Node.js 18+** (tested on Node 24) and npm — <https://nodejs.org>
- **MongoDB Community Server** running locally on the default port `27017`
- **MongoDB Compass** (optional, for inspecting the database) — <https://www.mongodb.com/products/compass>

Check your versions:

```bash
node --version
npm --version
```

---

## Step 1 — Install & run local MongoDB

You need a local MongoDB instance listening on `mongodb://127.0.0.1:27017`.

### Windows

1. Download **MongoDB Community Server** from <https://www.mongodb.com/try/download/community> and run the installer.
2. During setup, choose **"Install MongoDB as a Service"** (recommended) and optionally install **MongoDB Compass**.
3. The service starts automatically. Verify it is running:
   ```powershell
   Get-Service MongoDB
   ```
   You can also install it in one line with winget:
   ```powershell
   winget install MongoDB.Server
   ```

### macOS (Homebrew)

```bash
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community
```

### Linux

Follow the official guide for your distribution: <https://www.mongodb.com/docs/manual/administration/install-on-linux/>, then start the service (e.g. `sudo systemctl start mongod`).

### Inspect with Compass (optional)

Open MongoDB Compass and connect to:

```
mongodb://127.0.0.1:27017
```

After seeding, you will see a **`linkeagle`** database with the `users`, `campaigns`, `links`, `clicks`, and `conversions` collections.

---

## Step 2 — Configure the backend

```bash
cd backend
cp .env.example .env      # Windows PowerShell: copy .env.example .env
npm install
```

The default `.env` values already point at a local MongoDB and work out of the box. Change `JWT_SECRET` to any long random string. See [Environment variables](#environment-variables) for details.

---

## Step 3 — Seed the demo data

From the `backend/` folder:

```bash
npm run seed
```

This reads `data/sample_data.json` and:

- creates the demo user, the campaigns, and the links,
- synthesizes ~14,000 clicks and ~1,000 conversions spread over the last 30 days (with device, browser, OS, country, and referrer distributions),

so the dashboard and analytics are populated on first run.

> The seed only resets the **demo account** and its data — any accounts you register through the app are left untouched. Re‑run it any time to restore a clean demo state.

---

## Step 4 — Run the backend

From the `backend/` folder:

```bash
npm run dev      # auto-reload with nodemon
# or
npm start        # plain node
```

The API starts on **<http://localhost:5000>**. Health check: <http://localhost:5000/api/health>.

---

## Step 5 — Run the frontend

In a **second terminal**:

```bash
cd frontend
cp .env.example .env      # Windows PowerShell: copy .env.example .env
npm install
npm run dev
```

The app starts on **<http://localhost:5173>**. Open it in your browser and log in with the demo credentials below.

---

## Demo credentials

```
Email:    demo@linkeagle.test
Password: Demo1234!
```

(Defined in `data/sample_data.json`. Change it before any real use.)

---

## How short links, clicks & conversions work

- **Short link format:** `http://localhost:5000/<code>` (the base is configurable via `SHORT_LINK_BASE_URL`). The redirect route lives on the **backend**, so short links point at port `5000`, not the frontend.
- **Redirect + click:** visiting a short link (e.g. `http://localhost:5000/hp7`) 302‑redirects to the destination and records a click. Because requests from your own machine use a loopback IP, the offline geo lookup returns `Unknown` for country/city on locally generated clicks — that is expected; the click is still recorded. The seeded demo clicks include realistic countries so the analytics look full.
- **Conversion:** trigger a conversion for a link with
  ```
  GET http://localhost:5000/api/convert/<code>?value=49.99
  ```
  Add `&pixel=1` to receive a 1×1 transparent GIF instead of JSON (useful as a tracking pixel on a "thank you" page).
- **Unknown code:** returns a 404 page and records nothing.

Try it: open `http://localhost:5000/hp7` in your browser — you'll be redirected to Amazon and a new click will appear in that link's analytics within ~20 seconds.

---

## Environment variables

### `backend/.env`

| Variable              | Default                                  | Description                                        |
| --------------------- | ---------------------------------------- | -------------------------------------------------- |
| `MONGO_URI`           | `mongodb://127.0.0.1:27017/linkeagle`    | Local MongoDB connection string                    |
| `JWT_SECRET`          | _(change me)_                            | Secret used to sign JWTs                           |
| `JWT_EXPIRES_IN`      | `7d`                                     | Token lifetime                                     |
| `PORT`                | `5000`                                   | Backend server port                                |
| `SHORT_LINK_BASE_URL` | `http://localhost:5000`                  | Base URL used to build short links (redirect host) |
| `CLIENT_URL`          | `http://localhost:5173`                  | Frontend origin allowed through CORS               |
| `NODE_ENV`            | `development`                            | Node environment                                   |

### `frontend/.env`

| Variable       | Default                       | Description               |
| -------------- | ----------------------------- | ------------------------- |
| `VITE_API_URL` | `http://localhost:5000/api`   | Base URL of the backend API |

---

## API reference

All `/api/*` routes except the public tracking endpoints require an `Authorization: Bearer <token>` header.

### Auth
| Method | Path                 | Description                       |
| ------ | -------------------- | -------------------------------- |
| POST   | `/api/auth/register` | Register (name, email, password) |
| POST   | `/api/auth/login`    | Log in                           |
| POST   | `/api/auth/logout`   | Log out                          |
| GET    | `/api/auth/me`       | Current user                     |

### Links
| Method | Path              | Description                                    |
| ------ | ----------------- | ---------------------------------------------- |
| GET    | `/api/links`      | List links (`?search=`, `?campaign=<id>/none`) |
| POST   | `/api/links`      | Create a link                                  |
| GET    | `/api/links/:id`  | Get one link                                   |
| PUT    | `/api/links/:id`  | Update a link                                  |
| DELETE | `/api/links/:id`  | Delete a link (and its clicks/conversions)     |

### Campaigns
| Method | Path                  | Description                            |
| ------ | --------------------- | ------------------------------------- |
| GET    | `/api/campaigns`      | List campaigns (with aggregate stats) |
| POST   | `/api/campaigns`      | Create a campaign                     |
| PUT    | `/api/campaigns/:id`  | Update a campaign                     |
| DELETE | `/api/campaigns/:id`  | Delete (unassigns its links)          |

### Analytics
| Method | Path                             | Description                        |
| ------ | -------------------------------- | ---------------------------------- |
| GET    | `/api/analytics/overview`        | Dashboard overview (`?range=`)     |
| GET    | `/api/analytics/link/:id`        | Per‑link analytics (`?range=`)     |
| GET    | `/api/analytics/campaign/:id`    | Per‑campaign analytics (`?range=`) |

`range` is one of `7d`, `30d` (default), or `all`.

### Public (no auth)
| Method | Path                     | Description                                            |
| ------ | ------------------------ | ----------------------------------------------------- |
| GET    | `/:code`                 | Redirect to destination and record a click            |
| GET    | `/api/convert/:code`     | Record a conversion (`?value=`, `?clickId=`, `?pixel=1`) |

---

## Data model

Five MongoDB collections (fields marked _hashed_ are never stored in plaintext):

- **Users** — `name`, `email`, `password` _(hashed)_, `createdAt`
- **Campaigns** — `userId`, `name`, `description`, `createdAt`
- **Links** — `userId`, `title`, `originalUrl`, `shortCode` _(unique)_, `customAlias` _(optional)_, `campaignId` _(optional)_, `createdAt`, `updatedAt`
- **Clicks** — `linkId`, `userId`, `timestamp`, `deviceType`, `browser`, `os`, `country`, `city`, `referrer`
- **Conversions** — `linkId`, `userId`, `clickId` _(optional)_, `value` _(optional)_, `timestamp`

---

## Available scripts

### Backend (`backend/`)
| Command        | Description                          |
| -------------- | ------------------------------------ |
| `npm start`    | Run the API with Node                |
| `npm run dev`  | Run the API with nodemon (reload)    |
| `npm run seed` | Seed / reset the demo data           |

### Frontend (`frontend/`)
| Command           | Description                     |
| ----------------- | ------------------------------- |
| `npm run dev`     | Start the Vite dev server       |
| `npm run build`   | Production build                |
| `npm run preview` | Preview the production build    |

---

## Troubleshooting

- **`MongoDB connection error` on start** — make sure MongoDB is running (`Get-Service MongoDB` on Windows, `brew services list` on macOS) and that `MONGO_URI` in `backend/.env` is correct.
- **Dashboard is empty** — run `npm run seed` in `backend/`, then log in with the demo account.
- **CORS / network errors in the browser** — confirm the backend is on port `5000`, the frontend on `5173`, and that `frontend/.env`'s `VITE_API_URL` matches the backend.
- **Short link doesn't redirect** — short links use the backend base URL (`http://localhost:5000/<code>`), not the frontend. Ensure the backend is running.
- **Custom alias rejected** — aliases must be 3–40 characters using only letters, numbers, hyphens, or underscores, and must be unique.

---

Built for local use. To use in production you would add HTTPS, a hardened `JWT_SECRET`, and a managed database — all intentionally out of scope for this MVP.

---

## License

Released under the [MIT License](LICENSE).
