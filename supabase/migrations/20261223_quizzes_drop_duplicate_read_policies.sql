-- Repo path: supabase/migrations/20261223_quizzes_drop_duplicate_read_policies.sql
-- Project: Aurion 3C Mascot (cgxjqsbrditbteqhdyus). Applied 23.12.2026 as migration "quizzes_drop_duplicate_read_policies".
-- quizzes had three public read policies that all said "using true". One is kept ("Public read access for quizzes"), two are dropped.
-- Behaviour does not change: anyone can still read the quiz index.
drop policy if exists "Allow all read access" on public.quizzes;
drop policy if exists "Allow select for all users" on public.quizzes;
