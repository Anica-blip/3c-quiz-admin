-- Repo path: supabase/migrations/20261223_quiz_results_owner_only_is_owner_ROLLBACK.sql
-- Puts quiz_results back as it was on 23.12.2026 before the change.
-- Replace <OWNER_EMAIL> with the owner sign-in email (not written here on purpose).
drop policy if exists "quiz_results_owner_all" on public.quiz_results;
create policy "Allow all read access" on public.quiz_results
  for select to public using (true);
create policy "quiz_results_owner_all" on public.quiz_results
  for all to authenticated
  using ((auth.jwt() ->> 'email') = '<OWNER_EMAIL>')
  with check ((auth.jwt() ->> 'email') = '<OWNER_EMAIL>');
