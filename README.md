# 🧩 3C Quiz Admin

> ⚖️ This repository is protected under a binding [Legal Disclaimer](./LEGAL_DISCLAIMER.md) that governs all use, cloning, and forking from the date of inception. Please read before use.

> The owner-only editor that makes the quizzes for [3c-quiz](https://github.com/Anica-blip/3c-quiz), the public quiz player. Live at https://anica-blip.github.io/3c-quiz-admin/ (sign-in required).

---

**⚠️ Intellectual Property Notice**
This repository is open source under the MIT License — the code skeleton is free to clone and adapt.
The 3C Thread To Success™ brand, including its name, structure, characters (Caelum, Aurion, Jan, Casey, Anica), persona system (Falcon, Panther, Wolf, Lion), philosophy, and overall ecosystem identity remains the intellectual property of the creator and is **not** included in this license.
Commercial use of the brand or replication of the ecosystem identity is not permitted without permission.

---

## 🎭 The 3C Ecosystem

This project is part of a larger system built around five core identities:

**Aurion** → Engagement & Experience — 3C Mascot, community voice, diamond-energy guide
**Caelum** → Structure & Direction — Chief Advisor, PR Manager, Brand Integrity Officer
**Jan** → Clarity & Support — Writing Director, Lifeline Mentor & Anchor
**Casey** → Story & Play — Creative Director, Lifeline Playmaker & Ace Maven
**Anica (Founder)** → Authority & Vision — Systems Strategist, Project Architect, the Chef

Together, they create a balanced environment for growth, learning, and progression.

---

## 🧩 What Is 3C Quiz Admin?

A visual editor for the 3C quizzes. The owner designs each quiz page by eye: text blocks are dragged, resized and styled on top of the real background picture, then the quiz is saved. Visitors never see this app. They open a quiz link and play it in the 3C Quiz player.

Inside:

- **Visual editor** — a phone-shaped canvas with the real background image for each page (cover, intro, up to 8 questions with 3 or 4 answers, pre-result, results A to D, thank-you). Drag, resize and style text blocks; a settings drawer fine-tunes position, size, colour and alignment.
- **Quiz archive** — a table of every saved quiz with Edit, Copy link and Open. New quizzes get the next free number (`quiz.01`, `quiz.02` and so on).
- **Save** — writes the quiz file to Cloudflare R2 through the quiz Worker and updates the quiz index in Supabase. Export and import as JSON are also there.
- **Share page** (`landing.html`) — the public page a quiz link opens; it sends the visitor on to the player.

## ⚙️ How It Is Built

| Part | What |
|---|---|
| Front end | Plain HTML, CSS and JavaScript, no build step. Fonts are self-hosted (`fonts.css`) |
| Database | Supabase project Aurion 3C Mascot: the quiz index (`quizzes`) and the sign-in |
| Files | Cloudflare R2 bucket `3c-library-files`, folder `Quizzes/` (one JSON file per quiz) |
| Worker | `3c-quiz` — public read of a quiz, owner-only save (deployed by hand in the Cloudflare Dashboard; a record copy is in `worker/`) |
| Hosting | GitHub Pages |
| Admin access | GitHub sign-in through Supabase, owner only |

Names only here. Every address, table, policy and step is in [SETUP.md](SETUP.md).

## 🔐 Security and Privacy

- **Who can edit:** only the owner. The editor page is behind a guard: after GitHub sign-in it asks the database whether the account is the owner, and anyone else is signed out.
- **Who can read:** anyone can play a quiz and read the quiz index. Nothing about the people who play is collected or stored.
- **Who can write:** only the owner. The Worker checks the owner before it saves a quiz, and the database allows writes to the owner only.
- **No secrets** are kept in this repository. Only the public Supabase address and public key appear in the code, which is allowed by design.

## 📖 Documentation

- [SETUP.md](SETUP.md) — every connection and step to run, change or move this app
- [`worker/`](worker/) — record copy of the `3c-quiz` Worker and its settings
- [`supabase/migrations/`](supabase/migrations/) — the database changes made for this app, each with a rollback
- [LEGAL_DISCLAIMER.md](LEGAL_DISCLAIMER.md)

---

## 🎨 Credits

*Designed and Built with ❤️ by Claude (Anthropic) × Chef Anica · 3C Thread To Success™ Cooking Lab* 🧪👨‍🍳

*"Think Smarter, Not Harder — Zero Shortcuts"*

---

## 👤 Creator

**Anica-blip ("Chef")**
Founder of 3C Thread To Success™ ("Cooking Lab")
Independent Creator | Community Builder

---

## 🧠 Philosophy

*"Think it. Do it. Own it."*

This project was built from vision, persistence, and a commitment to creating meaningful and structured experiences — even with minimal resources. The Quiz Admin exists so that anyone can shape a quiz page by eye, with no code.
