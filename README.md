# SheRise

A women's support platform for Tamil, Telugu and English speakers. A woman can ask for help without giving her name, and a reviewed volunteer writes back to her.

Forked from [yuvansankarys07-ctrl/SheRise](https://github.com/yuvansankarys07-ctrl/SheRise), built by Team Checkmates.

## What it does

| Who | What they can do |
| --- | --- |
| A woman who needs help | Send a request by typing or speaking, get a private code, message her volunteer, choose whether authorities may see it, and delete it |
| Volunteer | Apply, and once approved, accept requests, reply, keep private notes and escalate with consent |
| Support desk | Approve volunteers, assign escalated cases to an authority, track 24-hour deadlines and download a report |

There are also health guides, a legal rights page and free helplines, which keep working offline after the first visit.

## Run it

You need Node.js 22 (or 20.19 and newer).

```bash
npm install
npm run server   # API on http://localhost:4000, prints a support desk key
npm run dev      # in a second terminal: site on http://localhost:5173
```

To try the whole journey: send a request at `/get-help`, apply at `/volunteer` in another browser, approve it at `/desk` with the printed key, then reply from `/volunteer-dashboard`.

```bash
npm test         # API, access rules and translations
npm run build
npm start        # API and built site together on http://localhost:4000
```

## Deploy

The simplest way is one Node host for everything: build with `npm install && npm run build`, start with `npm start`, and set:

| Setting | Why |
| --- | --- |
| `DESK_KEY` | The support desk key, 12 characters or more. Without it, a new one is made at each start |
| `STORE_PATH` | A file on a **persistent disk**. On most free hosts the default file is lost at each restart |
| `TRUST_PROXY=1` | When the host puts one proxy in front, so rate limits apply per visitor |

### Vercel

`vercel.json` and `api/index.js` run the site and API in one project. It needs a **private** Vercel Blob store connected to the project, and `DESK_KEY`. Rate limits are counted per running copy of the server, so they are looser there.

Every page shows a "demo website" notice until you build with `VITE_LIVE=true`. Set that only when approved volunteers are really answering.

For a site on Netlify with the API elsewhere, see `.env.example`.

## How privacy works

- No name, phone number or account is needed to ask for help. IP addresses are not saved.
- Tracking codes and volunteer tokens are stored only as hashes. A lost code cannot be recovered.
- Volunteer contact details are visible only to the support desk.
- Every access rule is checked on the server, on every request.
- A request reaches the support desk only if the woman agreed.

## Before real use

This is a working prototype, not yet a service to rely on in an emergency.

- **Requests are not separately encrypted in the data file**, and whoever runs the server can read them.
- The data is one JSON document. Move to a database before many people use it.
- All desk staff share one key, so the app cannot tell who took an action.
- Assigning a case to "Police" or "Legal Aid" records it here. It does **not** contact them.
- Tamil and Telugu text needs review by fluent speakers, and the health and legal pages by professionals. Those two pages are in English only.
