-- Application documents must not be embedded in authentication JWTs.
-- Preserve every legacy value before removing those fields from auth metadata.
create table if not exists public.willow_legacy_tracking (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  value jsonb not null,
  captured_at timestamptz not null default clock_timestamp(),
  primary key (user_id, kind)
);
create table if not exists public.willow_account_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind ~ '^[a-zA-Z]+$'),
  entries jsonb not null default '{}'::jsonb,
  version bigint not null default 0,
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, kind)
);
create table if not exists public.willow_account_state_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  version bigint not null,
  entries jsonb not null,
  captured_at timestamptz not null default clock_timestamp()
);
revoke insert, update, delete on public.willow_legacy_tracking, public.willow_account_state, public.willow_account_state_history from anon, authenticated;
grant select on public.willow_legacy_tracking, public.willow_account_state, public.willow_account_state_history to authenticated;
alter table public.willow_legacy_tracking enable row level security;
alter table public.willow_account_state enable row level security;
alter table public.willow_account_state_history enable row level security;
create policy "Read own legacy tracking" on public.willow_legacy_tracking for select to authenticated using (auth.uid() = user_id);
create policy "Read own account state" on public.willow_account_state for select to authenticated using (auth.uid() = user_id);
create policy "Read own state history" on public.willow_account_state_history for select to authenticated using (auth.uid() = user_id);

create or replace function public.willow_sync_state(
  p_user_id uuid, p_kind text, p_operations jsonb,
  p_initial_only boolean default false, p_authoritative boolean default false
) returns public.willow_account_state
language plpgsql security definer set search_path = '' as $$
declare
  current_row public.willow_account_state;
  merged jsonb;
  entry_key text;
  operation jsonb;
  previous jsonb;
  server_clock bigint;
  changed boolean := false;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then raise exception 'Account does not match session' using errcode = '42501'; end if;
  if p_kind !~ '^[a-zA-Z]+$' or jsonb_typeof(p_operations) <> 'object' then raise exception 'Invalid tracking update'; end if;
  insert into public.willow_account_state(user_id, kind) values(p_user_id, p_kind) on conflict do nothing;
  select * into current_row from public.willow_account_state where user_id = p_user_id and kind = p_kind for update;
  if p_initial_only and current_row.version > 0 then return current_row; end if;
  merged := current_row.entries;
  select greatest(floor(extract(epoch from clock_timestamp()) * 1000)::bigint,
    coalesce(max((value->>'clock')::bigint), 0) + 1) into server_clock from jsonb_each(merged);
  for entry_key, operation in select * from jsonb_each(p_operations) loop
    if jsonb_typeof(entry_key::jsonb) <> 'array'
       or operation->>'type' not in ('object', 'records', 'set', 'value')
       or jsonb_typeof(operation->'clock') <> 'number'
       or jsonb_typeof(operation->'revision') <> 'string'
       or jsonb_typeof(operation->'deleted') <> 'boolean' then raise exception 'Invalid tracking field'; end if;
    previous := merged->entry_key;
    if p_authoritative then operation := jsonb_set(operation, '{clock}', to_jsonb(server_clock)); end if;
    if previous is null or (operation->>'clock')::bigint > (previous->>'clock')::bigint
       or ((operation->>'clock')::bigint = (previous->>'clock')::bigint and (operation->>'revision') collate "C" > (previous->>'revision') collate "C") then
      merged := jsonb_set(merged, array[entry_key], operation);
      changed := true;
    end if;
  end loop;
  if changed then
    insert into public.willow_account_state_history(user_id, kind, version, entries)
      values(p_user_id, p_kind, current_row.version, current_row.entries);
    update public.willow_account_state set entries = merged, version = version + 1, updated_at = clock_timestamp()
      where user_id = p_user_id and kind = p_kind returning * into current_row;
  end if;
  return current_row;
end;
$$;
revoke all on function public.willow_sync_state(uuid, text, jsonb, boolean, boolean) from public, anon;
grant execute on function public.willow_sync_state(uuid, text, jsonb, boolean, boolean) to authenticated;

-- Keep a backup of late writes from older app versions. Do not let those
-- writes enlarge the next JWT or replace the recovered account state.
create or replace function public.willow_protect_auth_metadata()
returns trigger language plpgsql security definer set search_path = '' as $$
declare field_name text; field_value jsonb; field_kind text;
begin
  for field_name, field_value in select * from jsonb_each(coalesce(new.raw_user_meta_data, '{}'::jsonb)) loop
    if field_name ~ '^willow_tracking_[a-zA-Z]+$' then
      field_kind := substring(field_name from length('willow_tracking_') + 1);
      insert into public.willow_account_state_history(user_id, kind, version, entries)
        values(new.id, 'legacy:' || field_kind, 0, jsonb_build_object('value', field_value));
      insert into public.willow_legacy_tracking(user_id, kind, value) values(new.id, field_kind, field_value)
        on conflict(user_id, kind) do update set value = excluded.value, captured_at = clock_timestamp();
      new.raw_user_meta_data := new.raw_user_meta_data - field_name;
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function public.willow_protect_auth_metadata() from public, anon, authenticated;
create trigger willow_protect_auth_metadata before update of raw_user_meta_data on auth.users
for each row execute function public.willow_protect_auth_metadata();

-- This update invokes the trigger, taking backups and stripping only Willow's
-- application data. Email, identity, and other sign-in metadata are preserved.
update auth.users set raw_user_meta_data = raw_user_meta_data
where exists(select 1 from jsonb_object_keys(coalesce(raw_user_meta_data, '{}'::jsonb)) k where k ~ '^willow_tracking_[a-zA-Z]+$');

create table if not exists public.willow_conversation_deletions (
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null,
  deleted_at timestamptz not null default clock_timestamp(),
  primary key(user_id, conversation_id)
);
revoke insert, update, delete on public.willow_conversation_deletions from anon, authenticated;
grant select on public.willow_conversation_deletions to authenticated;
alter table public.willow_conversation_deletions enable row level security;
create policy "Read own archive deletions" on public.willow_conversation_deletions for select to authenticated using(auth.uid() = user_id);

create or replace function public.willow_store_conversation(p_record jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := (p_record->>'user_id')::uuid;
begin
  if auth.uid() is null or auth.uid() <> owner_id then raise exception 'Account does not match session' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text || ':' || (p_record->>'id'), 0));
  if exists(select 1 from public.willow_conversation_deletions where user_id = owner_id and conversation_id = (p_record->>'id')::uuid) then return; end if;
  insert into public.willow_conversations(id,user_id,mode,title,messages,phase_assessment,summary,created_at,updated_at)
    values((p_record->>'id')::uuid,owner_id,p_record->>'mode',p_record->>'title',coalesce(p_record->'messages','[]'::jsonb),
      p_record->'phase_assessment',coalesce(p_record->'summary','{}'::jsonb),(p_record->>'created_at')::timestamptz,(p_record->>'updated_at')::timestamptz)
    on conflict(id) do update set mode=excluded.mode,title=excluded.title,messages=excluded.messages,
      phase_assessment=excluded.phase_assessment,summary=excluded.summary,updated_at=excluded.updated_at
    where public.willow_conversations.user_id=owner_id and public.willow_conversations.updated_at <= excluded.updated_at;
end;
$$;
create or replace function public.willow_delete_conversation(p_user_id uuid,p_conversation_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or auth.uid() <> p_user_id then raise exception 'Account does not match session' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || p_conversation_id::text, 0));
  insert into public.willow_conversation_deletions(user_id,conversation_id) values(p_user_id,p_conversation_id) on conflict do nothing;
  delete from public.willow_conversations where user_id=p_user_id and id=p_conversation_id;
end;
$$;
revoke all on function public.willow_store_conversation(jsonb) from public, anon;
revoke all on function public.willow_delete_conversation(uuid,uuid) from public, anon;
grant execute on function public.willow_store_conversation(jsonb) to authenticated;
grant execute on function public.willow_delete_conversation(uuid,uuid) to authenticated;

alter table public.willow_conversations add column if not exists synced_at timestamptz not null default clock_timestamp();
create or replace function public.willow_stamp_archive_sync()
returns trigger language plpgsql set search_path = '' as $$
begin new.synced_at := clock_timestamp(); return new; end;
$$;
create trigger willow_stamp_archive_sync before insert or update on public.willow_conversations
for each row execute function public.willow_stamp_archive_sync();
create or replace function public.willow_archive_version(p_user_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare revision text;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then raise exception 'Account does not match session' using errcode = '42501'; end if;
  select jsonb_build_array(
    (select max(synced_at) from public.willow_conversations where user_id=p_user_id),
    (select max(deleted_at) from public.willow_conversation_deletions where user_id=p_user_id))::text into revision;
  return revision;
end;
$$;
revoke all on function public.willow_archive_version(uuid) from public, anon;
grant execute on function public.willow_archive_version(uuid) to authenticated;
