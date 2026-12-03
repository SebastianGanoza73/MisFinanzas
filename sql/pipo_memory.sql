begin;
alter table public.pipo_chat_state add column if not exists memory_enabled boolean not null default false;
create table if not exists public.pipo_memory_rules (
 user_id uuid not null references public.pipo_chat_state(user_id) on delete cascade,
 term text not null check(char_length(term) between 2 and 60),
 category_id text not null check(char_length(category_id) between 1 and 80),
 created_at timestamptz not null default now(),
 primary key(user_id,term)
);
alter table public.pipo_memory_rules enable row level security;
revoke all on public.pipo_memory_rules from public, anon, authenticated;
grant select on public.pipo_memory_rules to authenticated;
drop policy if exists pipo_memory_own on public.pipo_memory_rules;
create policy pipo_memory_own on public.pipo_memory_rules for select to authenticated using (user_id=(select auth.uid()));
create or replace function public.pipo_memory_change(p_revision bigint,p_enabled boolean,p_delete text) returns bigint language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare u uuid:=auth.uid(); r bigint;
begin
 if u is null then raise exception 'Authentication required'; end if;
 select revision into r from public.pipo_chat_state where user_id=u for update;
 if not found or r is distinct from p_revision then raise exception 'Chat changed' using errcode='40001'; end if;
 if p_enabled is not null then update public.pipo_chat_state set memory_enabled=p_enabled where user_id=u; end if;
 if p_delete is not null then delete from public.pipo_memory_rules where user_id=u and term=p_delete; end if;
 update public.pipo_chat_state set revision=r+1 where user_id=u;
 return r+1;
end; $$;
create or replace function public.pipo_memory_learn(p_revision bigint,p_request uuid,p_term text,p_category text,p_question text) returns bigint language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare u uuid:=auth.uid(); r bigint; enabled boolean; label text; result bigint;
begin
 if u is null then raise exception 'Authentication required'; end if;
 select revision,memory_enabled into r,enabled from public.pipo_chat_state where user_id=u for update;
 if not found or r is distinct from p_revision then raise exception 'Chat changed' using errcode='40001'; end if;
 if not enabled then raise exception 'Memory disabled'; end if;
 if p_term is null or char_length(p_term) not between 2 and 60 or p_term !~ '^[a-z0-9]+( [a-z0-9]+)*$' then raise exception 'Invalid term'; end if;
 select c.nombre into label from public.categorias c where c.user_id=u and c.id::text=p_category and c.tipo='egreso' and c.activa is not false and (c.parent_id is null or exists(select 1 from public.categorias p where p.id=c.parent_id and p.user_id=u and p.activa is not false));
 if not found then raise exception 'Invalid category'; end if;
 if (select count(*) from public.pipo_memory_rules where user_id=u)>=100 and not exists(select 1 from public.pipo_memory_rules where user_id=u and term=p_term) then raise exception 'Memory full'; end if;
 result:=public.pipo_chat_append(p_revision,p_request,p_question,'Recordaré esta preferencia: '||p_term||' → '||label||'. Puedes cambiarla en Memoria de PIPO.');
 insert into public.pipo_memory_rules(user_id,term,category_id) values(u,p_term,p_category) on conflict(user_id,term) do update set category_id=excluded.category_id,created_at=now();
 return result;
end; $$;
create or replace function public.pipo_chat_reset(p_revision bigint) returns bigint language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare u uuid:=auth.uid(); r bigint;
begin
 if u is null then raise exception 'Authentication required'; end if;
 select revision into r from public.pipo_chat_state where user_id=u for update;
 if not found or r is distinct from p_revision then raise exception 'Chat changed' using errcode='40001'; end if;
 delete from public.pipo_memory_rules where user_id=u;
 delete from public.pipo_chat_turns where user_id=u;
 update public.pipo_chat_state set revision=r+1 where user_id=u;
 return r+1;
end; $$;
revoke all on function public.pipo_memory_change(bigint,boolean,text),public.pipo_memory_learn(bigint,uuid,text,text,text),public.pipo_chat_reset(bigint) from public,anon,authenticated;
grant execute on function public.pipo_memory_change(bigint,boolean,text),public.pipo_memory_learn(bigint,uuid,text,text,text),public.pipo_chat_reset(bigint) to authenticated;
commit;
