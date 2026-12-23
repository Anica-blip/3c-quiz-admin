-- Repo path: supabase/migrations/20261223_quiz_results_drop_public_insert_ROLLBACK.sql
-- Puts the public insert policy back as it was on 23.12.2026.
create policy "quiz_results_public_insert" on public.quiz_results
  for insert to anon, authenticated
  with check (true);
