-- Travel OS: sincronização entre os aparelhos da Luana e do Pedro.
-- Colar inteiro no SQL Editor do Supabase e clicar em Run. Pode rodar de novo sem problema.

create table if not exists public.spaces (
  id uuid primary key default gen_random_uuid(),
  name text,
  created_at timestamptz not null default now()
);
create table if not exists public.space_members (
  space_id uuid not null references public.spaces on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  email text,
  primary key (space_id, user_id)
);
create table if not exists public.space_invites (
  space_id uuid not null references public.spaces on delete cascade,
  email text not null,
  primary key (space_id, email)
);
create table if not exists public.space_data (
  space_id uuid not null references public.spaces on delete cascade,
  key text not null,
  value jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (space_id, key)
);
create index if not exists space_data_updated on public.space_data (space_id, updated_at);

-- a hora da mudança é sempre a do servidor (os relógios dos celulares podem divergir)
create or replace function public.touch_space_data() returns trigger language plpgsql as $$
begin new.updated_at := clock_timestamp(); new.updated_by := auth.uid(); return new; end $$;
drop trigger if exists space_data_touch on public.space_data;
create trigger space_data_touch before insert or update on public.space_data for each row execute function public.touch_space_data();

create or replace function public.is_member(s uuid) returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.space_members where space_id = s and user_id = auth.uid());
$$;

-- cria o espaço e já coloca quem criou como membro
create or replace function public.create_space(space_name text) returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.spaces(name) values (space_name) returning id into sid;
  insert into public.space_members(space_id, user_id, email) values (sid, auth.uid(), auth.email());
  return sid;
end $$;

-- quem foi convidado entra no espaço ao fazer login com o e-mail convidado
create or replace function public.accept_invites() returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.space_members(space_id, user_id, email)
    select space_id, auth.uid(), auth.email() from public.space_invites where lower(email) = lower(auth.email())
    on conflict do nothing;
  delete from public.space_invites where lower(email) = lower(auth.email());
end $$;

alter table public.spaces enable row level security;
alter table public.space_members enable row level security;
alter table public.space_invites enable row level security;
alter table public.space_data enable row level security;

drop policy if exists "membros veem o espaço" on public.spaces;
create policy "membros veem o espaço" on public.spaces for select using (public.is_member(id));
drop policy if exists "membros veem membros" on public.space_members;
create policy "membros veem membros" on public.space_members for select using (public.is_member(space_id));
drop policy if exists "membros convidam" on public.space_invites;
create policy "membros convidam" on public.space_invites for all using (public.is_member(space_id)) with check (public.is_member(space_id));
drop policy if exists "membros usam os dados" on public.space_data;
create policy "membros usam os dados" on public.space_data for all using (public.is_member(space_id)) with check (public.is_member(space_id));

-- avisos em tempo real quando o outro aparelho muda algo
do $$ begin
  alter publication supabase_realtime add table public.space_data;
exception when duplicate_object then null; end $$;

-- fotos e documentos
insert into storage.buckets (id, name, public) values ('files', 'files', false) on conflict (id) do nothing;
drop policy if exists "membros leem arquivos" on storage.objects;
create policy "membros leem arquivos" on storage.objects for select using (bucket_id = 'files' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "membros enviam arquivos" on storage.objects;
create policy "membros enviam arquivos" on storage.objects for insert with check (bucket_id = 'files' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "membros trocam arquivos" on storage.objects;
create policy "membros trocam arquivos" on storage.objects for update using (bucket_id = 'files' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "membros apagam arquivos" on storage.objects;
create policy "membros apagam arquivos" on storage.objects for delete using (bucket_id = 'files' and public.is_member(((storage.foldername(name))[1])::uuid));

-- permissões para usuários logados (projetos novos do Supabase não liberam sozinhos)
grant usage on schema public to authenticated;
grant select on public.spaces, public.space_members to authenticated;
grant select, insert, update, delete on public.space_invites, public.space_data to authenticated;
grant execute on function public.is_member(uuid), public.create_space(text), public.accept_invites(), public.touch_space_data() to authenticated;

-- Guias públicos: cópia limpa do roteiro que qualquer pessoa com o link lê.
create table if not exists public.public_guides (
  id text primary key,
  space_id uuid not null references public.spaces on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
alter table public.public_guides enable row level security;
drop policy if exists "guias: leitura pública" on public.public_guides;
create policy "guias: leitura pública" on public.public_guides for select to anon, authenticated using (true);
drop policy if exists "guias: membros publicam" on public.public_guides;
create policy "guias: membros publicam" on public.public_guides for insert to authenticated with check (public.is_member(space_id));
drop policy if exists "guias: membros atualizam" on public.public_guides;
create policy "guias: membros atualizam" on public.public_guides for update to authenticated using (public.is_member(space_id)) with check (public.is_member(space_id));
drop policy if exists "guias: membros apagam" on public.public_guides;
create policy "guias: membros apagam" on public.public_guides for delete to authenticated using (public.is_member(space_id));
grant select on public.public_guides to anon;
grant select, insert, update, delete on public.public_guides to authenticated;
