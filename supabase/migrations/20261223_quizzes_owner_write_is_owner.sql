-- Repo path: supabase/migrations/20261223_quizzes_owner_write_is_owner.sql
-- Project: Aurion 3C Mascot (cgxjqsbrditbteqhdyus). Applied 23.12.2026 as migration "quizzes_owner_write_is_owner".
-- quizzes: the owner write policy uses is_owner(); the three public read policies are not touched.
drop policy if exists "quizzes_owner_write" on public.quizzes;
create policy "quizzes_owner_write" on public.quizzes
  for all to authenticated
  using ((select public.is_owner()))
  with check ((select public.is_owner()));
