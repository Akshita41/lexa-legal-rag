# 🪜 Lexa — Step-by-Step Setup Guide (easy language)

Code 100% ready hai. Ab bas ye steps follow karne hain. Order mein karna.

---

## ⚙️ PHASE 0 — Computer ready karo

### 0.1 Node.js install hai ya nahi check karo
- VS Code kholo → upar menu **Terminal → New Terminal** (ya `Ctrl + ~`)
- Type karo aur Enter:
  ```
  node -v
  ```
- Agar version dikhe (jaise `v20.x.x`) → ✅ ready.
- Agar "not recognized" aaye → https://nodejs.org se **LTS** version download karke install karo, phir VS Code restart karo.

### 0.2 Project VS Code mein kholo
- VS Code → **File → Open Folder** → `Desktop/Resume Project1` select karo.

---

## 🔑 PHASE 1 — Accounts banao aur keys lo

Tujhe 4 services chahiye. Sab ke keys ek notepad mein copy karke rakh lena.

### 1.1 Supabase (database) — FREE
1. https://supabase.com → **Sign in** (GitHub se easy).
2. **New Project** → naam `lexa-legal`, ek strong DB password daalo (kahin likh lo), region apne paas ka chuno → **Create**.
3. 2 min wait (project ban raha hai).
4. Left side **Settings (⚙️) → API** kholo. Yahan 3 cheezein milengi:
   - **Project URL** → ye `NEXT_PUBLIC_SUPABASE_URL` hai
   - **anon public** key → ye `NEXT_PUBLIC_SUPABASE_ANON_KEY` hai
   - **service_role** key (secret, "Reveal" pe click) → ye `SUPABASE_SERVICE_ROLE_KEY` hai
5. Teeno copy karke notepad mein rakh lo.

### 1.2 Anthropic (Claude — answers + reranking) — PAID (thoda credit daalna padega)
1. https://console.anthropic.com → Sign up.
2. **Settings → Billing** → thoda credit add karo (₹400–₹800 / $5–$10 demo ke liye kaafi).
3. **API Keys → Create Key** → key copy karo → ye `ANTHROPIC_API_KEY` hai (`sk-ant-...`).

### 1.3 OpenAI (embeddings) — PAID (bahut sasta)
1. https://platform.openai.com → Sign up.
2. **Settings → Billing** → $5 add karo (embeddings bahut saste hain, ye mahino chalega).
3. **API keys → Create new secret key** → copy → ye `OPENAI_API_KEY` hai (`sk-...`).

### 1.4 Upstash (Redis — queue) — FREE
1. https://upstash.com → Sign in.
2. **Create Database** → naam `lexa-redis`, region apne paas ka, type **Regional** → Create.
3. Database kholo → niche **REST/Redis** connect details. **`redis://...` ya `rediss://...`** wala full URL copy karo → ye `REDIS_URL` hai.

> Note: Upstash free tier demo ke liye theek hai. Agar queue mein dikkat aaye to baad mein Railway ka Redis use kar lena (PHASE 6 mein).

---

## 📦 PHASE 2 — Project setup

### 2.1 Libraries install karo
VS Code terminal mein:
```
npm install
```
(2–4 min lagenge. Bahut saari packages download hongi — normal hai.)

### 2.2 `.env.local` file banao (keys yahan daalni hain)
1. VS Code mein left file list mein `.env.example` file pe **right-click → Copy**, phir **Paste**. Naam badal ke **`.env.local`** kar do.
2. `.env.local` kholo aur apni keys daalo (PHASE 1 wale notepad se):

```
NEXT_PUBLIC_SUPABASE_URL=yahan supabase project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=yahan anon key
SUPABASE_SERVICE_ROLE_KEY=yahan service_role key

ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
REDIS_URL=redis://... (Upstash wala)

# Sentry abhi khaali chhod do (optional):
NEXT_PUBLIC_SENTRY_DSN=
SENTRY_ORG=
SENTRY_PROJECT=
SENTRY_AUTH_TOKEN=
```
3. **Save** karo (`Ctrl + S`).

> ⚠️ `=` ke baad koi space mat do, aur key ke around quotes (" ") mat lagao.

---

## 🗄️ PHASE 3 — Database taiyar karo

### 3.1 Tables banao (SQL chalao)
1. Supabase dashboard → left **SQL Editor** kholo.
2. VS Code mein `supabase/schema.sql` file kholo → **pura text select karo** (`Ctrl + A`) → copy.
3. SQL Editor mein paste karo → niche **Run** (ya `Ctrl + Enter`).
4. "Success" aaye → ✅ tables + pgvector + match function ban gaye.

### 3.2 Storage bucket banao (PDF yahan store hongi)
1. Supabase → left **Storage** → **New bucket**.
2. Naam **`documents`** (exactly yahi, chhote letters).
3. **Public** mat karo (private rehne do) → Create.

---

## ▶️ PHASE 4 — App chalao (2 terminals)

App ko 2 cheezein ek saath chahiye: website + background worker.

### 4.1 Terminal 1 — website
```
npm run dev
```
- "Ready on http://localhost:3000" aaye → browser mein **http://localhost:3000** kholo.

### 4.2 Terminal 2 — worker (naya terminal kholo)
- VS Code: **Terminal → New Terminal** (ek aur terminal khulega, pehla band mat karna).
```
npm run worker
```
- "🚀 Document worker ready" aaye → ✅ worker chal raha hai.

> Dono terminals chalte rehne chahiye jab tak tu app use kar rahi hai.

---

## ✅ PHASE 5 — Test karo

1. Browser (localhost:3000) → left sidebar mein **Upload legal PDFs** → koi legal PDF daalo (judgement/case file).
2. Document status badlega: **pending → processing → ready** (thoda wait, worker terminal mein logs dikhenge).
3. **ready** hone ke baad → right side chat mein sawaal poocho (jaise "What are the key facts of this case?").
4. Answer stream hoga + niche sources + confidence % dikhenge. 🎉

> Agar koi PDF "failed" dikhe → uska error message card pe dikhega (zyada tar ya scanned-image PDF hota hai jisme text nahi hota, ya koi key galat hai).

---

## 🌍 PHASE 6 — Live URL banao (resume ke liye) — baad mein

Localhost resume pe nahi chalta. Live karne ke liye 3 cheezein:

### 6.1 Code GitHub pe daalo
- Pehle https://github.com pe account + ek **new repository** (private chalega) banao.
- VS Code mein left **Source Control (branch icon)** → **Publish to GitHub** → repo select. (Ye GUI se ho jayega, terminal ki zaroorat nahi.)

### 6.2 Frontend → Vercel (FREE)
1. https://vercel.com → GitHub se login → **Add New → Project** → apna repo import.
2. **Environment Variables** mein `.env.local` wali SAARI keys add karo (naam-value same).
3. **Deploy** → 2 min mein live URL mil jayega (`https://lexa-xxxx.vercel.app`).

### 6.3 Worker → Railway (worker Vercel pe nahi chalta)
1. https://railway.app → GitHub se login → **New Project → Deploy from GitHub repo** → wahi repo.
2. Service settings → **Start Command**: `npm run worker`
3. **Variables** mein wahi saari keys add karo.
4. Deploy. Ye background worker hamesha chalta rahega.

### 6.4 Redis
- Upstash wala `REDIS_URL` Vercel aur Railway dono mein same daalo (ek hi Redis use karenge).
- (Optional) Railway mein bhi Redis add kar sakti ho, phir uska URL dono jagah use karna.

Live URL ban gaya → wahi resume pe daalna. ✨

---

## 🆘 Common problems

| Problem | Fix |
|---|---|
| `node` not recognized | Node.js install karo, VS Code restart |
| `npm install` error | Internet check, dobara `npm install` |
| Document "failed" | PDF mein text hona chahiye (scanned image nahi); keys check karo |
| Chat answer nahi aaya | Anthropic/OpenAI billing/credit check; worker terminal chalu hai? |
| Worker "ready" nahi hua | `REDIS_URL` sahi hai? Upstash database active hai? |
| Citations khaali | Pehle document **ready** hona chahiye, tab hi search chalega |

---

Koi bhi step pe atke to mujhe wahi error message bhej dena — main exact fix bata dunga. 💪
