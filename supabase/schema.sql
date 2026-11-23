-- Run in Supabase SQL editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  plan text not null default 'free',
  created_at timestamptz default now()
);

create table if not exists public.handoffs (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade,
  title text not null,
  provider text,
  content text not null,
  created_at timestamptz not null default now()
);

-- User feedback & queries table
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete set null,
  user_email text,
  content text not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.handoffs enable row level security;
alter table public.feedback enable row level security;

create policy "own profile read" on public.profiles for select using (auth.uid() = id);
create policy "own handoffs all" on public.handoffs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "anyone can insert feedback" on public.feedback for insert with check (true);
create policy "admin can view feedback" on public.feedback for select using (auth.uid() = user_id);

create or replace function public.handle_new_user() returns trigger as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end; $$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Backfill any existing users into public.profiles
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;
