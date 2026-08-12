# Play Outside? 🌤️

A one-screen app that tells child care providers whether it's safe for children
to play outside **right now**, with a simple green / yellow / red verdict based
on the Iowa Department of Public Health **Child Care Weather Watch** chart.

- **Green** — comfortable for outdoor play
- **Yellow** — caution (heat index 90–99°F, or wind chill 13–31°F)
- **Red** — danger (heat index 100°F+, or wind chill below 13°F)

The verdict uses the **heat index** when the air temperature is 80°F or above,
the **wind chill** when it's 40°F or below, and is always green in between.

## How it works

- **Next.js** (App Router) — one page, one serverless API route.
- `GET /api/check?zip=60601` or `GET /api/check?lat=..&lng=..`
  - Zip codes are geocoded with the **Google Geocoding API**.
  - Current conditions come from the **Google Weather API** (which returns
    heat index and wind chill precomputed, in °F).
  - Responses are cached ~10 minutes (CDN + in-memory) to stay well inside
    Google's free tier (10,000 calls/month).
- The browser remembers the last zip code in `localStorage` — no accounts,
  no database.
- The Google API key lives only in a server-side environment variable.

## Setup

### 1. Google Cloud

In the [Google Cloud console](https://console.cloud.google.com/), on the
project that holds your Maps Platform key, enable:

- **Weather API**
- **Geocoding API**

Recommended: create a dedicated API key for this app and restrict it to just
those two APIs (APIs & Services → Credentials → your key → API restrictions).

### 2. Run locally

```bash
npm install
cp .env.example .env.local   # then paste your real key into .env.local
npm run dev                  # http://localhost:3000
npm test                     # unit tests for the decision logic
```

### 3. Deploy on Vercel

1. Push this repo to GitHub.
2. In [Vercel](https://vercel.com/new), import the repo (framework is
   auto-detected as Next.js — no settings to change).
3. Under **Environment Variables**, add `GOOGLE_MAPS_API_KEY` with your key.
4. Deploy. Every push to `main` redeploys automatically.

## Decision thresholds (from the chart)

| Condition | Green | Yellow (caution) | Red (danger) |
|---|---|---|---|
| Air temp ≥ 80°F → judge by heat index | below 90°F | 90–99°F | 100°F and up |
| Air temp 41–79°F | always | — | — |
| Air temp ≤ 40°F → judge by wind chill | 32°F and up | 13–31°F | below 13°F |

## Not included (use your judgment)

Air quality, lightning, active precipitation, ice, and playground surface
temperature are **not** part of the verdict. The app is a decision aid, not a
replacement for adult judgment or local licensing rules.
