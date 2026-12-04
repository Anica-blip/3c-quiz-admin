# 🧩 3C Quiz Admin

> ⚖️ This repository is protected under a binding [Legal Disclaimer](./LEGAL_DISCLAIMER.md) that governs all use, cloning, and forking from the date of inception. Please read before use.

> **Visual Admin/Editor App for [3c-quiz](https://github.com/Anica-blip/3c-quiz)** — Dark Purple Edition, v3.2.0.
> Design your quizzes using a drag-and-drop WYSIWYG interface: position, style, and preview text blocks directly on your background images for each page.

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

## Features

- **Dark Purple UI** — full dark mode with purple accent theme
- **Mobile-first canvas** with fixed aspect ratio, matching the quiz app
- **Live preview** of each quiz page with the real background image
- **Drag, resize, and style text blocks** for titles, questions, answers, and results
- **Font size and color controls** for each text block
- **Slide-out Block Settings drawer** — opens on first block click, stays silent after close; reopen manually via ⚙ Block Settings button
- **Add, edit, or delete quizzes** with automatic quiz ID assignment (e.g., quiz.01, quiz.02)
- **Export/import quiz data as JSON** for use in the quiz app
- **Quiz Archive table** — view, edit, copy URL, and open all saved quizzes
- **Supabase + Cloudflare R2** integration — quiz JSON stored in R2, index in Supabase
- **Supports up to 8 questions and 4 answers per quiz**

---

## Getting Started

1. **Clone this repository**
   ```
   git clone https://github.com/Anica-blip/3c-quiz-admin.git
   ```

2. **Open `index.html` in your browser**  
   No build step required. All files are static.

3. **Add your images**  
   Place your background images in the `static/` folder. Use the same filenames as in your quiz app (`1.png`, `2.png`, etc).

4. **Start editing!**
   - Create new quizzes or edit existing ones from the Quiz Archive
   - Drag and style your text blocks on the canvas
   - Use ⚙ Block Settings to fine-tune position, size, color, and alignment
   - Save/export your quiz data for the main app

---

## Layout

```
┌─────────────────────────────────────────────────────┐
│  TOPBAR  — Title · Credits · Save Quiz · Export · Import │
├─────────────────────────────────────────────────────┤
│  SUBBAR  — New Quiz · Quiz ID · Title · Page Nav · BG │
├────────────┬────────────────────────┬───────────────┤
│  PAGES     │      CANVAS            │  ADD BLOCK    │
│  sidebar   │   (360 × 640 preview)  │  panel        │
│  (left)    │                        │  (right)      │
└────────────┴────────────────────────┴───────────────┘
│  QUIZ ARCHIVE — full table of saved quizzes          │
└──────────────────────────────────────────────────────┘
         [Block Settings drawer slides in from right]
```

---

## Project Structure

```
index.html       — main app entry point (clean, no inline bloat)
admin.app.js     — full editor logic (quiz CRUD, canvas, Supabase, R2)
admin.css        — dark purple theme, layout, drawer, archive styles
static/          — background images used for quiz pages
```

---

## Tech Stack

- Vanilla JS + CSS (no framework, no build step)
- [Supabase](https://supabase.com) — quiz index storage
- [Cloudflare R2](https://developers.cloudflare.com/r2/) via Worker — quiz JSON storage
- Google Fonts — Outfit + Open Sans

---

## License

MIT

---

## See Also

- [3c-quiz (main quiz app)](https://github.com/Anica-blip/3c-quiz)
- [3C Thread To Success™](https://github.com/Anica-blip)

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
