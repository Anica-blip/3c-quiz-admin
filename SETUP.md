<!-- Repo path: SETUP.md (3c-quiz-admin) -->
# 3C Quiz Admin — SETUP

Names only. No secret values are written in this file. Written to the Cooking Lab Standard, section G (v1.4).

---

## 1. What it is

Repo: `Anica-blip/3c-quiz-admin`. The owner-only editor that makes the quizzes of the 3C ecosystem. The owner lays out each quiz page on top of its background picture and saves it. The quiz file goes to Cloudflare R2 through the Worker `3c-quiz`, and a line in the quiz index goes to Supabase. The public player is a separate repo, `3c-quiz`, which loads a quiz from the same Worker. This repo also holds the public share page `landing.html`, the page a quiz link opens.

## 2. Addresses

| What | Address |
|---|---|
| Editor (owner only) | `https://anica-blip.github.io/3c-quiz-admin/` |
| Sign-in page | `https://anica-blip.github.io/3c-quiz-admin/login.html` |
| Share page (public) | `https://anica-blip.github.io/3c-quiz-admin/landing.html?quiz=<quiz name>`, for example `?quiz=quiz.01`; it sends the visitor to the player |
| Player (other repo) | `https://anica-blip.github.io/3c-quiz/?quizUrl=<quiz name>` |
| Worker | `https://3c-quiz.3c-innertherapy.workers.dev/quiz/<quiz name>` |

## 3. External services

| Service | Used for |
|---|---|
| GitHub Pages | Hosts the editor, the sign-in page and the share page |
| Supabase project Aurion 3C Mascot (`cgxjqsbrditbteqhdyus`) | Sign-in (GitHub through Supabase) and the quiz index table |
| Cloudflare Worker `3c-quiz` | Public read and owner-only save of a quiz file |
| Cloudflare R2 bucket `3c-library-files`, folder `Quizzes/` | One JSON file per quiz, `Quizzes/<quiz name>.json` |
| jsDelivr (`cdn.jsdelivr.net`) | Serves the Supabase browser library (`@supabase/supabase-js@2`) to the pages |
| Fonts | None from outside. Open Sans and Outfit are self-hosted (`fonts.css`, `fonts/`, SIL Open Font License 1.1) |

## 4. Supabase

Project Aurion 3C Mascot. Row Level Security is on for both tables (checked 23.12.2026).

| Table | Rows | Who can read | Who can write |
|---|---|---|---|
| `quizzes` (quiz index: `quiz_slug`, `quiz_url`, `title`, `r2_key`, dates) | 12 | Everyone (one read policy) | Owner only, by `is_owner()` |
| `quiz_results` (`quiz_id`, `user_id`, `answers`, `score`, dates) | 0 | Owner only | Owner only. No visitor insert. Nothing in this app or in the player writes to it |

Function used: `is_owner()` (fixed search path). It answers true only when the signed-in account is the owner's. It is used by the guard, the login page, the Worker and both tables' owner policies.

Migrations applied on 23.12.2026, saved in `supabase/migrations/`, each with a `_ROLLBACK.sql` (the rollbacks hold `<OWNER_EMAIL>` as a placeholder, so no email is in the repo):

1. `quiz_results_owner_only_is_owner` — no public read; owner policy by `is_owner()`.
2. `quizzes_owner_write_is_owner` — owner write policy by `is_owner()` (it compared the sign-in email before).
3. `quizzes_drop_duplicate_read_policies` — three identical public read policies cut to one.
4. `quiz_results_drop_public_insert` — visitor insert removed (Chef, 23.12.2026). Add it back only when a feature needs it, insert only.

Checked after the changes: security advisor shows no issues; an anonymous write to `quizzes` is blocked; an anonymous read of `quizzes` still works.

## 5. Workers

**`3c-quiz`** — deployed **by hand in the Cloudflare Dashboard** (paste into Edit code, then Deploy), not with Wrangler. Latest deployment `d2e6773c`, 23.12.2026 (Chef). The record copy of the code is `worker/3c-quiz-worker.js`; `worker/wrangler.toml` is a record only, the Dashboard does not read it.

Route table:

| Route | Who | Answer |
|---|---|---|
| `GET /quiz/<name>` | Public (any origin) | The quiz JSON, or 404 |
| `PUT /quiz/<name>` | Owner only | Saves to R2. 401 no or expired sign-in, 403 not the owner, 503 the owner check could not be made, 400 body is not valid JSON, 413 body over 256 KB |
| `OPTIONS` | Browser preflight | Same origin rules as the real method |
| Any other method | | 405 |

- Owner check: the Worker sends the caller's token to `<SUPABASE_URL>/rest/v1/rpc/is_owner`; only `true` passes; it fails closed.
- Owner calls are allowed from one origin: `https://anica-blip.github.io`.
- File names: letters, digits, dot, dash, underscore only. Size limit: 256 KB (largest quiz today about 23 KB).
- Variables and secrets: none (Dashboard shows none, 23.12.2026). Only the public Supabase address and public key are in the code. Binding: `QUIZ_BUCKET` to bucket `3c-library-files`.
- Settings read in the Dashboard (23.12.2026): compatibility date `2026-03-12`, no compatibility flags, placement Default, cache Disabled.
- Observability: **off** (Workers Logs and Workers Traces disabled; checked by Chef after the deploy of 23.12.2026).

## 6. Login

- Supabase project: Aurion 3C Mascot. Provider: GitHub.
- Session name (`storageKey`): `sb-quiz-admin-login`. The guard, the sign-in page and the editor all use it. (Before 23.12.2026 this app used the default session name shared with other repos, so everyone signs in once again after that date.)
- Redirect URL that must be on Supabase's list (Authentication, URL Configuration): `https://anica-blip.github.io/3c-quiz-admin/**`. Not checked in the dashboard; sign-in worked before the 23.12 change with the same address.
- Owner check: the guard (`auth-guard.js`) and the sign-in page (`login.html`) both call `is_owner()`. Another account is signed out and sees "not the owner". If the check cannot run, the page stays hidden and the visitor goes to the sign-in page (fails closed).
- `next` redirect after sign-in: accepted only if the address is on `https://anica-blip.github.io/3c-quiz-admin/` and is not the sign-in page; anything else goes to the editor.
- Session end: the guard sends the visitor to the sign-in page with the message "Your session has ended".
- Sign out: call `QuizAdminAuth.signOut()` (there is no sign-out button in the editor).
- Public pages that never load the guard: `landing.html`.

## 7. Deploy

**Website:** edit the files, commit to `main`; GitHub Pages rebuilds in about 1 to 2 minutes. (The Pages source setting was not checked; the live site serves the root of the repo.)

**Worker:** edit `worker/3c-quiz-worker.js` in this repo, open the Worker `3c-quiz` in the Cloudflare Dashboard, Edit code, paste the file (the comment lines at the top may stay), press Deploy. Afterwards check that Observability still shows Disabled.

**Live check after a deploy:**
- Open `https://3c-quiz.3c-innertherapy.workers.dev/quiz/quiz.01`: it shows the quiz.
- An unsigned `PUT` answers 401 and saves nothing: `curl -i -X PUT https://3c-quiz.3c-innertherapy.workers.dev/quiz/zz-test -d '{}'`. (The Standard's example uses `DELETE`; this Worker answers 405 to `DELETE`.)
- Sign in to the editor and save one quiz.

## 8. Tests

| Check | Result |
|---|---|
| Worker: public read, unsigned PUT 401, wrong account 403, owner PUT 200, disallowed origin blocked, owner check down 503, bad JSON 400, over 256 KB 413, DELETE 405 | Passed 23.12.2026: 16 of 16, run against stand-ins for Supabase and R2, on the code in `worker/` |
| Live Worker after Chef's deploy | Passed 23.12.2026: `GET /quiz/quiz.02` still returns the quiz |
| Guard, sign-in page, `next` check, session name, fonts, share page | Passed 23.12.2026: 22 of 22 checks in a headless browser, with a stand-in for Supabase |
| Database: anonymous write to `quizzes` blocked; anonymous read works; advisor clean | Passed 23.12.2026 (rolled-back test) |
| Live unsigned `PUT` returns 401, live wrong account returns 403, live disallowed origin blocked | Not tested live (the live Worker cannot be written to from Champ's session) |
| Real GitHub sign-in on the new session name, and a real owner save from the editor | Not tested. Chef's live save is the check |

## 9. Open points

- Chef: delete `Quizzes/quiz.13.json` in the R2 bucket `3c-library-files` (the test quiz "testing"; its index row was removed on 23.12.2026).
- Chef: sign in once and save one quiz (the live check above), because the session name changed.
- The editor's feature list in `README.md` was carried over; it was not re-tested in this session.
- Supabase's redirect list entry was not seen in the dashboard (section 6).
- The player repo `3c-quiz` still holds 8 quiz files in `quizzes/` that the player does not read; they are cleared in that repo's job.

## 10. Change log

| Date | Change | By |
|---|---|---|
| 23.12.2026 | Owner-only guard (`is_owner()`), session name `sb-quiz-admin-login`, same-site check on `next`, sign-in page rewritten to match | Champ, on Chef's word |
| 23.12.2026 | Fonts self-hosted (`fonts.css`, `fonts/`); Google Fonts links removed | Champ, on Chef's word |
| 23.12.2026 | `landing.html`: share picture and address point to this repo | Champ, on Chef's word |
| 23.12.2026 | Worker record added in `worker/`; 256 KB size limit added and deployed by Chef (`d2e6773c`) | Champ and Chef |
| 23.12.2026 | Database policies moved to `is_owner()`, duplicates and visitor insert removed, `quiz.13` removed from the index (`supabase/migrations/`) | Champ, on Chef's word |
| 23.12.2026 | README.md brought to the full template; SETUP.md added | Champ, on Chef's word (Chief's report 23.12) |
