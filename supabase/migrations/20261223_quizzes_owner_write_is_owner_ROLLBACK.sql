-- Repo path: supabase/migrations/20261223_quizzes_owner_write_is_owner_ROLLBACK.sql
-- Puts the quizzes owner write policy back as it was on 23.12.2026 before the change.
-- Replace <OWNER_EMAIL> with the owner sign-in email (not written here on purpose).
drop policy if exists "quizzes_owner_write" on public.quizzes;
create policy "quizzes_owner_write" on public.quizzes
  for all to authenticated
  using ((auth.jwt() ->> 'email') = '<OWNER_EMAIL>')
  with check ((auth.jwt() ->> 'email') = '<OWNER_EMAIL>');
