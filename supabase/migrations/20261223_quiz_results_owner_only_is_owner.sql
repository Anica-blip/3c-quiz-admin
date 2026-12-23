-- Repo path: supabase/migrations/20261223_quiz_results_owner_only_is_owner.sql
-- Project: Aurion 3C Mascot (cgxjqsbrditbteqhdyus). Applied 23.12.2026 as migration "quiz_results_owner_only_is_owner".
-- quiz_results: no public read; the owner policy uses is_owner(); visitor insert stays (Standard B3).
drop policy if exists "Allow all read access" on public.quiz_results;
drop policy if exists "quiz_results_owner_all" on public.quiz_results;
create policy "quiz_results_owner_all" on public.quiz_results
  for all to authenticated
  using ((select public.is_owner()))
  with check ((select public.is_owner()));
