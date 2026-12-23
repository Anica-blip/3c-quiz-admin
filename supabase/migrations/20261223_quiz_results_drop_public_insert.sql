-- Repo path: supabase/migrations/20261223_quiz_results_drop_public_insert.sql
-- Project: Aurion 3C Mascot (cgxjqsbrditbteqhdyus). Applied 23.12.2026 as migration "quiz_results_drop_public_insert".
-- quiz_results: nothing writes to this table and nothing needs a public insert (Chef, 23.12.2026).
-- Add a visitor insert policy back only when a feature needs it (Standard B3: insert only, no public read).
drop policy if exists "quiz_results_public_insert" on public.quiz_results;
