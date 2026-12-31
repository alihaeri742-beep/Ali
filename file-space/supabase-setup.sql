-- FILE SPACE: run this entire script in Supabase SQL Editor.
-- Private bucket, per-user folders, and row-level security.
create extension if not exists pgcrypto;

create table if not exists public.conversation_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 120),
  created_at timestamptz not null default now()
);

create table if not exists public.file_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  folder_id uuid not null references public.conversation_folders(id) on delete cascade,
  file_name text not null,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  object_path text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists conversation_folders_user_created_idx on public.conversation_folders(user_id, created_at desc);
create index if not exists file_items_user_folder_created_idx on public.file_items(user_id, folder_id, created_at desc);

alter table public.conversation_folders enable row level security;
alter table public.file_items enable row level security;

drop policy if exists "folders_select_own" on public.conversation_folders;
create policy "folders_select_own" on public.conversation_folders for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "folders_insert_own" on public.conversation_folders;
create policy "folders_insert_own" on public.conversation_folders for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "folders_update_own" on public.conversation_folders;
create policy "folders_update_own" on public.conversation_folders for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "folders_delete_own" on public.conversation_folders;
create policy "folders_delete_own" on public.conversation_folders for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "files_select_own" on public.file_items;
create policy "files_select_own" on public.file_items for select to authenticated using (
  (select auth.uid()) = user_id and exists (select 1 from public.conversation_folders f where f.id = folder_id and f.user_id = (select auth.uid()))
);
drop policy if exists "files_insert_own" on public.file_items;
create policy "files_insert_own" on public.file_items for insert to authenticated with check (
  (select auth.uid()) = user_id and exists (select 1 from public.conversation_folders f where f.id = folder_id and f.user_id = (select auth.uid()))
  and split_part(object_path, '/', 1) = (select auth.uid())::text
);
drop policy if exists "files_delete_own" on public.file_items;
create policy "files_delete_own" on public.file_items for delete to authenticated using ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-files', 'chat-files', false, null, null)
on conflict (id) do update set public = false, allowed_mime_types = null;

drop policy if exists "chat_files_select_own" on storage.objects;
create policy "chat_files_select_own" on storage.objects for select to authenticated using (
  bucket_id = 'chat-files' and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "chat_files_insert_own" on storage.objects;
create policy "chat_files_insert_own" on storage.objects for insert to authenticated with check (
  bucket_id = 'chat-files' and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "chat_files_delete_own" on storage.objects;
create policy "chat_files_delete_own" on storage.objects for delete to authenticated using (
  bucket_id = 'chat-files' and (storage.foldername(name))[1] = (select auth.uid())::text
);

grant select, insert, update, delete on public.conversation_folders to authenticated;
grant select, insert, delete on public.file_items to authenticated;
