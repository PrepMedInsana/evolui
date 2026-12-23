-- Evolui • instalação em projeto Supabase dedicado (SQL Editor, papel postgres).
-- Idempotente para esta versão. O relógio de 24 h começa na criação, inclusive offline.
begin;
create schema if not exists evolui_private;
revoke all on schema evolui_private from public, anon;
grant usage on schema evolui_private to authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (length(display_name) <= 64),
  default_specialty text not null default 'Clínica Médica' check (length(default_specialty) between 1 and 64),
  created_at timestamptz not null default now(),
  revision uuid not null default gen_random_uuid(),
  changed_at timestamptz not null default now()
);
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  specialty text not null check(length(specialty) between 1 and 64),
  category text not null check(category in ('anamnese','evolucao','exame','checklist')),
  title text not null check(length(title) between 1 and 100),
  body text not null check(length(body) between 1 and 24000),
  shared boolean not null default false,
  updated_at timestamptz not null default now(),
  revision uuid not null default gen_random_uuid()
);
create table if not exists public.exam_snippets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  specialty text not null check(length(specialty) between 1 and 64),
  exam_type text not null check(length(exam_type) between 1 and 60),
  shortcut_label text not null check(length(shortcut_label) between 1 and 60),
  template_text text not null check(length(template_text) between 1 and 3000),
  updated_at timestamptz not null default now(),
  revision uuid not null default gen_random_uuid()
);
create table if not exists public.draft_evolutions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  label text not null default 'Caso 1' check(length(label) between 1 and 64),
  specialty text not null check(length(specialty) between 1 and 64),
  content text not null default '' check(length(content)<=60000),
  exams_notes text not null default '' check(length(exams_notes)<=30000),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  updated_at timestamptz not null default now(),
  revision uuid not null default gen_random_uuid()
);
-- Projeção para a turma. Sem perfil, e-mail, notas de exames ou rascunhos.
create table if not exists public.shared_templates (
  id uuid primary key references public.templates(id) on delete cascade,
  specialty text not null, category text not null, title text not null,
  body text not null, updated_at timestamptz not null, revision uuid not null
);
-- Guarda só o identificador até o vencimento. Impede reinserção se a resposta
-- do primeiro INSERT se perder e, nesse meio-tempo, outro aparelho apagar a nota.
create table if not exists evolui_private.draft_receipts (
  id uuid primary key, user_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists templates_owner_specialty on public.templates(user_id,specialty,category);
create index if not exists snippets_owner_type on public.exam_snippets(user_id,exam_type);
create index if not exists drafts_owner_time on public.draft_evolutions(user_id,updated_at desc);
create index if not exists drafts_expiration on public.draft_evolutions(expires_at);
create index if not exists receipts_expiration on evolui_private.draft_receipts(expires_at);
create index if not exists receipts_owner on evolui_private.draft_receipts(user_id);
create index if not exists shared_templates_specialty on public.shared_templates(specialty,category);

revoke all on table public.profiles, public.templates, public.exam_snippets, public.draft_evolutions,
 public.shared_templates, evolui_private.draft_receipts from public, anon, authenticated;
grant select, insert on public.profiles to authenticated;
grant update (display_name,default_specialty,revision,changed_at) on public.profiles to authenticated;
grant select, insert, update, delete on public.templates, public.exam_snippets, public.draft_evolutions to authenticated;
grant select, insert, delete on public.shared_templates to authenticated;
grant update (title,body,specialty,category,updated_at,revision) on public.shared_templates to authenticated;
grant select, insert on evolui_private.draft_receipts to authenticated;

alter table public.profiles enable row level security;
alter table public.templates enable row level security;
alter table public.exam_snippets enable row level security;
alter table public.draft_evolutions enable row level security;
alter table public.shared_templates enable row level security;
alter table evolui_private.draft_receipts enable row level security;

drop policy if exists own_profile on public.profiles;
create policy own_profile on public.profiles for all to authenticated
 using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
drop policy if exists own_templates on public.templates;
create policy own_templates on public.templates for all to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists own_snippets on public.exam_snippets;
create policy own_snippets on public.exam_snippets for all to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists own_live_drafts on public.draft_evolutions;
create policy own_live_drafts on public.draft_evolutions for all to authenticated
 using ((select auth.uid()) = user_id and expires_at > statement_timestamp())
 with check ((select auth.uid()) = user_id and expires_at > statement_timestamp()
   and expires_at <= statement_timestamp() + interval '24 hours');
drop policy if exists own_receipts on evolui_private.draft_receipts;
create policy own_receipts on evolui_private.draft_receipts for all to authenticated
 using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
-- Leitura de cópias publicadas por contas autenticadas. Apenas o autor do
-- original pode criar, atualizar ou retirar sua própria cópia.
drop policy if exists read_publications on public.shared_templates;
create policy read_publications on public.shared_templates for select to authenticated
 using ((select auth.uid()) is not null);
drop policy if exists publish_own on public.shared_templates;
create policy publish_own on public.shared_templates for insert to authenticated
 with check (exists(select 1 from public.templates t where t.id=shared_templates.id and t.shared and t.user_id=(select auth.uid())
   and (t.title,t.body,t.specialty,t.category,t.revision,t.updated_at) =
   (shared_templates.title,shared_templates.body,shared_templates.specialty,shared_templates.category,shared_templates.revision,shared_templates.updated_at)));
drop policy if exists edit_publications on public.shared_templates;
create policy edit_publications on public.shared_templates for update to authenticated
 using (exists(select 1 from public.templates t where t.id=shared_templates.id and t.user_id=(select auth.uid())))
 with check (exists(select 1 from public.templates t where t.id=shared_templates.id and t.shared and t.user_id=(select auth.uid())
   and (t.title,t.body,t.specialty,t.category,t.revision,t.updated_at) =
   (shared_templates.title,shared_templates.body,shared_templates.specialty,shared_templates.category,shared_templates.revision,shared_templates.updated_at)));
drop policy if exists remove_publications on public.shared_templates;
create policy remove_publications on public.shared_templates for delete to authenticated
 using (exists(select 1 from public.templates t where t.id=shared_templates.id and t.user_id=(select auth.uid())));

create or replace function evolui_private.stamp() returns trigger
 language plpgsql security invoker set search_path='' as $fn$
begin
 if tg_op='UPDATE' then
   if (old.id,old.user_id) is distinct from (new.id,new.user_id) then raise exception 'Identidade imutável'; end if;
   if old.revision = new.revision then new.revision := gen_random_uuid(); end if;
 end if;
 new.updated_at := clock_timestamp();
 if tg_table_name='draft_evolutions' then
   if tg_op='INSERT' then
     new.expires_at := least(new.expires_at,statement_timestamp()+interval '24 hours');
     insert into evolui_private.draft_receipts values(new.id,new.user_id,new.expires_at);
   else
     new.expires_at := old.expires_at;
   end if;
 end if;
 return new;
end $fn$;

create or replace function evolui_private.notify_change() returns trigger
 language plpgsql security invoker set search_path='' as $fn$
begin
 if tg_table_name='templates' and tg_op<>'DELETE' then
   if new.shared then
     insert into public.shared_templates(id,specialty,category,title,body,updated_at,revision)
       values(new.id,new.specialty,new.category,new.title,new.body,new.updated_at,new.revision)
       on conflict(id) do update set specialty=excluded.specialty,category=excluded.category,
         title=excluded.title,body=excluded.body,updated_at=excluded.updated_at,revision=excluded.revision;
   elsif tg_op='UPDATE' then
     delete from public.shared_templates where id=new.id;
   end if;
 end if;
 -- Só o perfil do proprietário sinaliza as mudanças privadas via Realtime.
 -- Evita publicar DELETE de rascunhos, que não aceita filtros de linha.
 if auth.uid() is not null then
   update public.profiles set changed_at=clock_timestamp() where id=auth.uid();
 end if;
 return null;
end $fn$;

do $block$
declare t text;
begin
 foreach t in array array['templates','exam_snippets','draft_evolutions'] loop
   execute format('drop trigger if exists evolui_stamp on public.%I',t);
   execute format('create trigger evolui_stamp before insert or update on public.%I for each row execute function evolui_private.stamp()',t);
   execute format('drop trigger if exists evolui_notify on public.%I',t);
   execute format('create trigger evolui_notify after insert or update or delete on public.%I for each row execute function evolui_private.notify_change()',t);
 end loop;
end $block$;

-- A primeira sessão cria o perfil e a biblioteca pessoal uma única vez.
create or replace function public.evolui_start(models jsonb, masks jsonb)
 returns void language plpgsql security invoker set search_path='' as $fn$
begin
 if auth.uid() is null then raise exception 'Acesso negado'; end if;
 insert into public.profiles(id) values (auth.uid()) on conflict(id) do nothing;
 if found then
   insert into public.templates(specialty,category,title,body)
     select specialty,category,title,body from jsonb_to_recordset(models)
      as x(specialty text,category text,title text,body text);
   insert into public.exam_snippets(specialty,exam_type,shortcut_label,template_text)
     select specialty,exam_type,shortcut_label,template_text from jsonb_to_recordset(masks)
      as x(specialty text,exam_type text,shortcut_label text,template_text text);
 end if;
end $fn$;

-- Uma consulta consistente por ciclo. O RLS filtra todas as relações.
create or replace function public.evolui_snapshot() returns jsonb
 language sql stable security invoker set search_path='' as $fn$
 select jsonb_build_object(
   'now',statement_timestamp(),
   'profiles',coalesce((select jsonb_agg(p) from public.profiles p where p.id=auth.uid()),'[]'::jsonb),
   'templates',coalesce((select jsonb_agg(t order by t.updated_at desc) from public.templates t where t.user_id=auth.uid()),'[]'::jsonb),
   'exam_snippets',coalesce((select jsonb_agg(e order by e.updated_at) from public.exam_snippets e where e.user_id=auth.uid()),'[]'::jsonb),
   'draft_evolutions',coalesce((select jsonb_agg(d order by d.updated_at desc) from public.draft_evolutions d where d.user_id=auth.uid() and d.expires_at>statement_timestamp()),'[]'::jsonb),
   'library',coalesce((select jsonb_agg(s order by s.updated_at desc) from public.shared_templates s
     where not exists(select 1 from public.templates t where t.id=s.id and t.user_id=auth.uid())),'[]'::jsonb)
 )
$fn$;
revoke all on function evolui_private.stamp(),evolui_private.notify_change(),public.evolui_start(jsonb,jsonb),public.evolui_snapshot() from public, anon;
grant execute on function evolui_private.stamp(),evolui_private.notify_change(),public.evolui_start(jsonb,jsonb),public.evolui_snapshot() to authenticated;

-- SUPABASE REALTIME
do $block$
declare t text;
begin
 foreach t in array array['profiles','shared_templates'] loop
   if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
     execute format('alter publication supabase_realtime add table public.%I',t);
   end if;
 end loop;
end $block$;

-- SUPABASE CRON
create extension if not exists pg_cron;
select cron.schedule('evolui-ttl-24h','* * * * *',$job$
 delete from public.draft_evolutions where expires_at <= clock_timestamp();
 delete from evolui_private.draft_receipts where expires_at <= clock_timestamp();
$job$);
commit;
