-- FILE SPACE share links migration. Run once in Supabase SQL Editor.
create table if not exists public.folder_shares (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  folder_id uuid not null references public.conversation_folders(id) on delete cascade,
  token_hash text not null unique,
  folder_title text not null,
  files jsonb not null default '[]'::jsonb,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.folder_shares enable row level security;
drop policy if exists "folder_shares_owner_insert" on public.folder_shares;
create policy "folder_shares_owner_insert" on public.folder_shares
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.conversation_folders f where f.id = folder_id and f.user_id = (select auth.uid()))
);
drop policy if exists "folder_shares_owner_select" on public.folder_shares;
create policy "folder_shares_owner_select" on public.folder_shares
for select to authenticated using (user_id = (select auth.uid()));

create extension if not exists pgcrypto with schema extensions;

create or replace function public.get_shared_folder(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare result jsonb;
begin
  select jsonb_build_object('folder_title', folder_title, 'files', files, 'expires_at', expires_at)
    into result
  from public.folder_shares
  where token_hash = encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex')
    and expires_at > now()
  limit 1;
  return result;
end;
$$;
revoke all on function public.get_shared_folder(text) from public;
grant execute on function public.get_shared_folder(text) to anon, authenticated;
