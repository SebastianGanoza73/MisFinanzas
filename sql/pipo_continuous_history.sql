begin;
create table if not exists public.pipo_chat_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0
);
create table if not exists public.pipo_chat_turns (
  user_id uuid not null references public.pipo_chat_state(user_id) on delete cascade,
  turn_no bigint not null,
  request_id uuid not null,
  question text not null check (char_length(question) between 1 and 2000),
  answer text not null check (char_length(answer) between 1 and 12000),
  created_at timestamptz not null default now(),
  primary key(user_id, turn_no), unique(user_id, request_id)
);
alter table public.pipo_chat_state enable row level security;
alter table public.pipo_chat_turns enable row level security;
revoke all on public.pipo_chat_state, public.pipo_chat_turns from public, anon, authenticated;
grant select on public.pipo_chat_state, public.pipo_chat_turns to authenticated;
drop policy if exists pipo_state_read_own on public.pipo_chat_state;
create policy pipo_state_read_own on public.pipo_chat_state for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists pipo_turn_read_own on public.pipo_chat_turns;
create policy pipo_turn_read_own on public.pipo_chat_turns for select to authenticated using (user_id = (select auth.uid()));
create or replace function public.pipo_chat_open() returns bigint language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare u uuid := auth.uid(); r bigint;
begin
  if u is null then raise exception 'Authentication required'; end if;
  insert into public.pipo_chat_state(user_id) values(u) on conflict do nothing;
  select revision into r from public.pipo_chat_state where user_id=u;
  return r;
end; $$;
create or replace function public.pipo_chat_append(p_revision bigint,p_request uuid,p_question text,p_answer text) returns bigint language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare u uuid := auth.uid(); r bigint; existing bigint;
begin
  if u is null then raise exception 'Authentication required'; end if;
  select revision into r from public.pipo_chat_state where user_id=u for update;
  if not found then raise exception 'Chat not initialized'; end if;
  select turn_no into existing from public.pipo_chat_turns where user_id=u and request_id=p_request;
  if found then return existing; end if;
  if p_revision is distinct from r then raise exception 'Chat changed' using errcode='40001'; end if;
  if p_request is null or p_question is null or p_answer is null or char_length(btrim(p_question)) not between 1 and 2000 or char_length(btrim(p_answer)) not between 1 and 12000 then raise exception 'Invalid message'; end if;
  insert into public.pipo_chat_turns(user_id,turn_no,request_id,question,answer) values(u,r+1,p_request,p_question,p_answer);
  update public.pipo_chat_state set revision=r+1 where user_id=u;
  return r+1;
end; $$;
create or replace function public.pipo_chat_reset(p_revision bigint) returns bigint language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare u uuid := auth.uid(); r bigint;
begin
  if u is null then raise exception 'Authentication required'; end if;
  select revision into r from public.pipo_chat_state where user_id=u for update;
  if not found or p_revision is distinct from r then raise exception 'Chat changed' using errcode='40001'; end if;
  delete from public.pipo_chat_turns where user_id=u;
  update public.pipo_chat_state set revision=r+1 where user_id=u;
  return r+1;
end; $$;
revoke all on function public.pipo_chat_open(),public.pipo_chat_append(bigint,uuid,text,text),public.pipo_chat_reset(bigint) from public,anon,authenticated;
grant execute on function public.pipo_chat_open(),public.pipo_chat_append(bigint,uuid,text,text),public.pipo_chat_reset(bigint) to authenticated;
commit;
