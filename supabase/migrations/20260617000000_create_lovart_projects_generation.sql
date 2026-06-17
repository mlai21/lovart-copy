create extension if not exists pgcrypto with schema extensions;

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled',
  initial_prompt text,
  thumbnail_url text,
  canvas_nodes jsonb not null default '[]'::jsonb,
  canvas_edges jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_user_updated_idx on public.projects (user_id, updated_at desc);

create table public.project_assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'reference' check (kind in ('reference', 'generated', 'thumbnail')),
  storage_path text not null,
  public_url text not null,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null default 0,
  width integer,
  height integer,
  created_at timestamptz not null default now()
);

create index project_assets_project_created_idx on public.project_assets (project_id, created_at desc);
create index project_assets_user_created_idx on public.project_assets (user_id, created_at desc);

create table public.generation_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  model_id text not null check (model_id in ('gpt-image2', 'nano-banana')),
  provider_task_id text,
  status text not null default 'submitted' check (status in ('draft', 'submitted', 'succeeded', 'failed', 'canceled')),
  prompt text not null,
  request_payload jsonb not null default '{}'::jsonb,
  response_payload jsonb not null default '{}'::jsonb,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index generation_jobs_project_created_idx on public.generation_jobs (project_id, created_at desc);
create index generation_jobs_user_created_idx on public.generation_jobs (user_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger projects_set_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

create trigger generation_jobs_set_updated_at
before update on public.generation_jobs
for each row execute function public.set_updated_at();

alter table public.projects enable row level security;
alter table public.project_assets enable row level security;
alter table public.generation_jobs enable row level security;

create policy "Users can read own projects"
on public.projects for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can create own projects"
on public.projects for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update own projects"
on public.projects for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete own projects"
on public.projects for delete
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can read own project assets"
on public.project_assets for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can create own project assets"
on public.project_assets for insert
to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.projects
    where projects.id = project_assets.project_id
      and projects.user_id = (select auth.uid())
  )
);

create policy "Users can delete own project assets"
on public.project_assets for delete
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can read own generation jobs"
on public.generation_jobs for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can create own generation jobs"
on public.generation_jobs for insert
to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.projects
    where projects.id = generation_jobs.project_id
      and projects.user_id = (select auth.uid())
  )
);

create policy "Users can update own generation jobs"
on public.generation_jobs for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'project-assets',
  'project-assets',
  true,
  31457280,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Project asset uploads are user scoped" on storage.objects;
drop policy if exists "Project asset reads are user scoped" on storage.objects;
drop policy if exists "Project asset updates are user scoped" on storage.objects;
drop policy if exists "Project asset deletes are user scoped" on storage.objects;

create policy "Project asset uploads are user scoped"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'project-assets'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

create policy "Project asset reads are user scoped"
on storage.objects for select
to authenticated
using (
  bucket_id = 'project-assets'
  and owner_id = (select auth.uid()::text)
);

create policy "Project asset updates are user scoped"
on storage.objects for update
to authenticated
using (
  bucket_id = 'project-assets'
  and owner_id = (select auth.uid()::text)
)
with check (
  bucket_id = 'project-assets'
  and owner_id = (select auth.uid()::text)
);

create policy "Project asset deletes are user scoped"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'project-assets'
  and owner_id = (select auth.uid()::text)
);
