# SheRise

SheRise is a voice-first women support platform with a calm, trust-focused UX for rural and vulnerable communities.

## Features

- Tier 1: Women Health + Voice support (Tamil, English, Telugu)
- Tier 2: Verified Volunteer registration and case dashboard
- Tier 3: Government support escalation cards
- Keyword-based care response for periods, pregnancy, and mental health
- Abuse signal detection with volunteer connection prompt
- Floating emergency guidance button
- Responsive pastel design with soft animations

## Tech Stack

- React (functional components)
- React Router
- Tailwind CSS
- Web Speech API (`webkitSpeechRecognition`)
- Mock data (no heavy backend)

## Run Locally

1. Install Node.js 18+.
2. Install dependencies:
   - `npm install`
3. Start backend API:
   - `npm run server`
4. In a second terminal, start frontend server:
   - `npm run dev`
5. Build:
   - `npm run build`

## API (Mock, Persistent)

- `GET /api/volunteers`
- `POST /api/volunteers`
- `GET /api/cases`
- `POST /api/cases`
- `PATCH /api/cases/:id/accept`
- `GET /api/stats`

Data persists in `server/data/store.json`.

## Integrated Flow Notes

- Voice abuse detection can file a high-priority case.
- Volunteer dashboard reads/writes live case state.
- Government "File Case" cards now create API-backed cases.
- Home page shows backend status and live support metrics.
