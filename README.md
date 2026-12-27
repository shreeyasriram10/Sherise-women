# SheRise

A women's support platform for Tamil, Telugu and English speakers. A woman can ask for help without giving her name, and a reviewed volunteer writes back to her.

**Live demo:** https://she-risee.vercel.app (use *Try the Member demo* or *Try the Volunteer demo*)

Forked from [yuvansankarys07-ctrl/SheRise](https://github.com/yuvansankarys07-ctrl/SheRise), built by Team Checkmates.

## What it does

There are two kinds of account, Member and Volunteer. The support desk is a separate staff page behind a key.

| Who | What they can do |
| --- | --- |
| Member | Ask for help, message her volunteer, agree appointments, follow the journey of each request, choose whether authorities may see it, give feedback, set a check-in timer and trusted contact, report or block, delete a request or the whole account |
| Woman without an account | Ask for help and use a private code to read and answer replies |
| Volunteer | Apply with a role and documents and, once approved, accept requests that match, reply, suggest times, set reminders, keep private notes and escalate with consent |
| Support desk | Check identity and qualifications, approve, reject or suspend, handle reports and missed check-ins, assign escalated cases, read feedback, see the activity log |

**Voice everywhere.** Every page has **Listen**, which reads the page, each new page, each field and each message aloud, and **Speak**, which opens a page or starts a request from what she says. Text boxes have their own microphone. Voice is off until she presses it and is never remembered, because a phone that starts talking by itself could put her in danger. Private codes and passwords are never read out. Reading needs a Tamil or Telugu voice on the phone, and speaking needs internet; Chrome sends the sound to Google to turn it into text.

There is also a 12-step guided tour with four original 3D guides, a resource library, a safety centre, voice help, health guides, a legal rights page and free helplines. Pages already visited keep working offline.

## Asha, the talking companion

Asha, the 3D guide, can hold a spoken conversation, open pages, and write a draft into the Get Help, Volunteer and message forms. **It is off by default** because every conversation is paid for and is handled by an outside AI provider.

| Setting | Meaning |
| --- | --- |
| `COMPANION_AI=on` | Switches it on. Without it, the original voice commands are used |
| `AI_GATEWAY_API_KEY` | Vercel AI Gateway key. **Needed for live voice**: the project's own identity can only be used for the written backup. The Vercel account also needs a card on file, or every AI request is refused (`customer_verification_required`) |
| `COMPANION_DAILY_LIMIT` | Conversations and written turns a day, per running server (300). Also set a budget in AI Gateway: that is the real cap on spending |
| `COMPANION_MODE=turns` | Uses browser speech and a text model instead of live voice |
| `COMPANION_MODEL`, `COMPANION_TEXT_MODEL`, `COMPANION_VOICE` | Defaults: `google/gemini-3.8-live`, `google/gemini-3.8-flash`, `Sulafat` |

How it works: the server asks AI Gateway for a token that opens one session; the browser then talks to the gateway directly over a WebSocket. The owner's key never reaches the browser. If live voice fails it falls back to browser speech with a text model, and then to the simple voice commands, which need no AI.

What Asha can do is the short list in `server/companion.js`: open a page, show emergency numbers, read, fill and review a form, read a public page, change expression. There is **no** action to send, approve, share or delete, and private pages and messages are never given to the AI. Words of danger bring up 112, 181 and 14416 without waiting for the AI.

What leaves the site while she talks: her voice or typed words, the contents of the form Asha is helping with, the text of public pages, and whether she is signed in as a Member or Volunteer. SheRise stores none of the conversation. The provider's own terms apply to its side.

## Run it

You need Node.js 22 (or 20.19 and newer).

```bash
npm install
npm run server   # API on http://localhost:4000, prints a support desk key
npm run dev      # in a second terminal: site on http://localhost:5173
```

To try the whole journey: send a request at `/get-help`, apply at `/volunteer` in another browser, approve it at `/desk` with the printed key, then reply from `/volunteer-dashboard`.

```bash
npm test         # API and access rules on a file and on Postgres, storage, translations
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

| `DATABASE_URL` | Optional Postgres. When set it is used instead of the file, and the table is made on first use |
| `DEMO_PASSWORD` | Optional, 8 characters or more. Turns on two demo accounts, `demo-member` and `demo-volunteer`, opened with one tap from the sign-in page. They see only demo requests, keep no personal details and are cleared daily. Everyone who tries them shares them. Without this setting they do not exist |

### Vercel

`vercel.json` and `api/index.js` run the site and API in one project. It needs `DESK_KEY` and a **private** Vercel Blob store, which holds volunteers' documents. Records go to Postgres when `DATABASE_URL` is set (for example by connecting Neon under Storage), and otherwise to the Blob store. Postgres is strongly preferred: new messages then show within about 4 seconds, against 30 on Blob, where each check uses up the plan's operations. Preview deployments keep their data apart from the live site. Rate limits are counted per running copy of the server, so they are looser there.

Every page shows a "demo website" notice until you build with `VITE_LIVE=true`. Set that only when approved volunteers are really answering.

For a site on Netlify with the API elsewhere, see `.env.example`.

## How privacy works

- No name, phone number or account is needed to ask for help. IP addresses are not saved.
- Passwords, recovery codes, tracking codes and sessions are stored only as hashes. There is no email reset: the recovery code shown once is the only way back in.
- Uploading a document never approves anyone. A person at the desk must check it, and only the desk can open it.
- Updates never contain the text of a request or message.
- Finished requests are removed after 180 days, except escalated ones, which the desk keeps.
- Volunteer contact details are visible only to the support desk.
- Every access rule is checked on the server, on every request.
- A request reaches the support desk only if the woman agreed.

## Before real use

This is a working prototype, not yet a service to rely on in an emergency.

- **Requests are not separately encrypted in storage**, and whoever runs the server can read them.
- Every request loads the whole data set, which suits a pilot, not thousands of people.
- All desk staff share one key. The activity log records the name they type, which is not proof of who they are.
- Updates appear only inside the site. There is no SMS, email or push. Reminders and missed check-ins are noticed the next time someone uses the site, so a check-in timer is **not** an alarm.
- Assigning a case to "Police" or "Legal Aid" records it here. It does **not** contact them.
- Tamil and Telugu text needs review by fluent speakers, and the health and legal pages by professionals. The support desk is in English only.
