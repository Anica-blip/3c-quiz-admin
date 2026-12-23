-- Repo path: supabase/migrations/20261223_quizzes_drop_duplicate_read_policies_ROLLBACK.sql
-- Puts the two duplicate read policies back as they were on 23.12.2026.
create policy "Allow all read access" on public.quizzes for select to public using (true);
create policy "Allow select for all users" on public.quizzes for select to public using (true);
