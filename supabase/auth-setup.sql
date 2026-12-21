-- 就活ノート: ログインした本人のデータだけを読み書きできるようにする。
-- Supabase の SQL Editor で全体を一度実行します。行は削除しません。
begin;

alter table public.companies add column if not exists user_id uuid default auth.uid() references auth.users(id);
alter table public.events add column if not exists user_id uuid default auth.uid() references auth.users(id);
alter table public.companies enable row level security;
alter table public.events enable row level security;

-- 以前に作ったポリシーが残ると他人に許可される場合があるため、2テーブル分を作り直す
do $$
declare p record;
begin
  for p in select policyname, tablename from pg_policies
    where schemaname = 'public' and tablename in ('companies', 'events')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

revoke all on public.companies, public.events from anon, authenticated;
grant select, insert, update on public.companies, public.events to authenticated;

create policy own_companies on public.companies for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy own_events on public.events for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.companies c where c.id = company_id and c.user_id = auth.uid()));

commit;
