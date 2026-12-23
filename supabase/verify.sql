-- Somente teste. Não cria logins persistentes nem envia e-mails. A transação é revertida.
begin;
insert into auth.users(id) values ('aaaaaaaa-8888-4444-a111-aaaaaaaaaaaa'),('bbbbbbbb-8888-4444-b111-bbbbbbbbbbbb');
set local role authenticated;
set local request.jwt.claim.sub='aaaaaaaa-8888-4444-a111-aaaaaaaaaaaa';
select public.evolui_start('[]','[]');
insert into public.templates(title,body,specialty,category,shared) values
 ('Privado','texto','Geral','evolucao',false),('Turma','conteúdo','Geral','anamnese',true);
insert into public.exam_snippets(specialty,exam_type,shortcut_label,template_text) values ('Geral','Lab','Lab','Hb {{Hb}}');
insert into public.draft_evolutions(id,label,specialty,expires_at) values
 ('aaaaaaaa-8888-4444-a111-aaaaaaaaaaa1','Caso A','Geral',now()+interval '999 hours');
do $test$
declare exp timestamptz;
begin
 select expires_at into strict exp from public.draft_evolutions;
 update public.draft_evolutions set expires_at=now()+interval '99 hours',content='teste';
 if (select expires_at from public.draft_evolutions)<>exp or exp>clock_timestamp()+interval '24 hours'
  then raise exception 'TTL incorreto'; end if;
 begin
   update public.draft_evolutions set user_id='bbbbbbbb-8888-4444-b111-bbbbbbbbbbbb';
   raise exception 'troca de dono permitida';
 exception when others then
   if sqlerrm <> 'Identidade imutável' and sqlstate<>'42501' then raise; end if;
 end;
end $test$;
set local request.jwt.claim.sub='bbbbbbbb-8888-4444-b111-bbbbbbbbbbbb';
select public.evolui_start('[]','[]');
do $test$
declare snap jsonb;
begin
 snap:=public.evolui_snapshot();
 if (select count(*) from public.profiles)<>1 or exists(select from public.templates)
   or exists(select from public.draft_evolutions) or exists(select from public.exam_snippets)
   or jsonb_array_length(snap->'library')<>1 or snap->'library'->0->>'title'<>'Turma'
   or (snap->'library'->0) ? 'user_id' then raise exception 'falha de isolamento'; end if;
 update public.shared_templates set body='indevido';
 if found then raise exception 'alteração por colega'; end if;
 delete from public.shared_templates;
 if found then raise exception 'exclusão por colega'; end if;
 delete from public.draft_evolutions;
 if found then raise exception 'exclusão de nota alheia'; end if;
 begin
   insert into public.templates(user_id,title,body,specialty,category)
   values ('aaaaaaaa-8888-4444-a111-aaaaaaaaaaaa','Outro','x','Geral','evolucao');
   raise exception 'inserção indevida';
 exception when insufficient_privilege then null;
 end;
end $test$;
set local request.jwt.claim.sub='aaaaaaaa-8888-4444-a111-aaaaaaaaaaaa';
update public.templates set body='modificado' where shared;
do $test$
begin
 if (select body from public.shared_templates limit 1) is distinct from 'modificado' then raise exception 'publicação'; end if;
 update public.templates set shared=false;
 if exists(select from public.shared_templates) then raise exception 'despublicação'; end if;
 delete from public.draft_evolutions;
 begin
   insert into public.draft_evolutions(id,label,specialty) values ('aaaaaaaa-8888-4444-a111-aaaaaaaaaaa1','Replay','Geral');
   raise exception 'ressurreição após exclusão';
 exception when unique_violation then null; end;
 begin
   insert into public.draft_evolutions(label,specialty,expires_at) values ('Vencido','Geral',now()-interval '2 hours');
   raise exception 'rascunho vencido aceito';
 exception when insufficient_privilege then null; end;
end $test$;
reset role;
select 'OK' as evolui_rls_ttl,
 not has_table_privilege('anon','public.shared_templates','select') as modelos_protegidos,
 not has_function_privilege('anon','public.evolui_snapshot()','execute') as rpc_protegida;
rollback;
