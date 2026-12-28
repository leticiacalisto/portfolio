-- Notificações do Meus hábitos. Aparelhos numa tabela própria: nada do painel chega aqui, nem o contrário.
create table habitos.aparelhos (
  id uuid primary key default gen_random_uuid(),
  uid uuid not null references habitos.perfis(id) on delete cascade,
  endpoint text not null unique check (length(endpoint) < 1000 and endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'),
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  criado timestamptz not null default now()
);
create index aparelhos_uid on habitos.aparelhos (uid);
create table habitos.enviados (
  uid uuid not null references habitos.perfis(id) on delete cascade,
  chave text not null, dia date not null, quando timestamptz not null default now(),
  primary key (uid, chave, dia)
);
alter table habitos.aparelhos enable row level security;
alter table habitos.enviados enable row level security;
revoke all on habitos.aparelhos, habitos.enviados from public, anon, authenticated;

create function public.hab_aviso_liga(e text, p text, a text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := habitos.eu();
begin
  insert into habitos.aparelhos (uid, endpoint, p256dh, auth) values (u, e, p, a)
  on conflict (endpoint) do update set uid = excluded.uid, p256dh = excluded.p256dh, auth = excluded.auth, criado = now();
  delete from habitos.aparelhos where uid = u and id not in (select id from habitos.aparelhos where uid = u order by criado desc limit 6);
end $$;
create function public.hab_aviso_desliga(e text) returns void language sql security definer set search_path = '' as $$
  delete from habitos.aparelhos where endpoint = e and uid = habitos.eu() $$;

create function habitos.hora_local(ts timestamptz, tz text) returns timestamp language plpgsql stable set search_path = '' as $$
begin return ts at time zone coalesce(tz, 'America/Sao_Paulo');
exception when others then return ts at time zone 'America/Sao_Paulo'; end $$;

-- o que vence nos últimos 10 minutos, no relógio de cada pessoa
create function habitos.devidos(ts timestamptz) returns table (uid uuid, tipo text, ref text, dia date) language sql stable security definer set search_path = '' as $$
  with p as (
    select c.uid, coalesce(c.data -> 'av', '{}') av, habitos.hora_local(ts, c.data #>> '{av,tz}') l
    from habitos.docs c where c.col = 'config' and c.id = 'app' and exists (select 1 from habitos.aparelhos x where x.uid = c.uid)
  ), s as (
    select p.uid, 'dia' tipo, '' ref, coalesce(av ->> 'diaH', '20:00') h, l from p where coalesce(av ->> 'dia', 'true') = 'true'
    union all select p.uid, 'manha', '', coalesce(av ->> 'manhaH', '08:00'), l from p where av ->> 'manha' = 'true'
    union all select p.uid, 'mes', '', '10:00', l from p where coalesce(av ->> 'mes', 'true') = 'true'
      and (l::date = (date_trunc('month', l) + interval '1 month - 1 day')::date or extract(day from l) = 3)
    union all select p.uid, 'prazo', '', '09:00', l from p where coalesce(av ->> 'prazo', 'true') = 'true'
    union all select p.uid, 'hab', d.id, t.h, l from p join habitos.docs d on d.uid = p.uid and d.col = 'habitos' and not habitos.fora(d.data) and d.data ->> 'lembOn' = 'true' and jsonb_typeof(d.data -> 'lemb') = 'array',
      lateral (select distinct x h from jsonb_array_elements_text(d.data -> 'lemb') x limit 8) t where coalesce(av ->> 'hab', 'true') = 'true'
  )
  select s.uid, s.tipo, case when s.tipo = 'hab' then s.ref || '|' || s.h else s.ref end, s.l::date from s
  where s.h ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    and s.l::date + case when s.h ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then s.h::time else '00:00'::time end <= s.l
    and s.l::date + case when s.h ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then s.h::time else '00:00'::time end > s.l - interval '10 minutes' $$;

create function habitos.manda(l jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  select decrypted_secret into k from vault.decrypted_secrets where name = 'push_key' limit 1;
  if k is null then return; end if;
  perform net.http_post(url := 'https://yqshjfzcoyiqikjnukyb.supabase.co/functions/v1/habitos-avisos', body := jsonb_build_object('l', l),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-key', k), timeout_milliseconds := 20000);
end $$;

-- roda a cada 5 minutos; cada aviso sai uma vez por dia
create function habitos.avisa() returns void language plpgsql security definer set search_path = '' as $$
declare l jsonb;
begin
  with n as (
    insert into habitos.enviados (uid, chave, dia) select d.uid, d.tipo || ':' || d.ref, d.dia from habitos.devidos(now()) d on conflict do nothing returning uid, chave, dia
  ) select jsonb_agg(jsonb_build_object('uid', uid, 'tipo', split_part(chave, ':', 1), 'ref', split_part(substr(chave, strpos(chave, ':') + 1), '|', 1), 'dia', dia)) into l from n;
  if l is not null then perform habitos.manda(l); end if;
  delete from habitos.enviados where dia < current_date - 5;
end $$;

create function public.hab_aviso_teste() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := habitos.eu();
begin
  perform habitos.tenta('tst:' || u, 6);
  insert into habitos.tentativas (chave) values ('tst:' || u);
  perform habitos.manda(jsonb_build_array(jsonb_build_object('uid', u, 'tipo', 'teste', 'ref', '', 'dia', current_date)));
end $$;

-- cutucada: só entre quem faz o mesmo hábito em grupo, uma por hábito e pessoa por dia
create function public.hab_cutuca(q uuid, d uuid, h text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := habitos.eu(); n int;
begin
  if q = u or not exists (select 1 from habitos.grupos(u) g where g.dono = d and g.col = 'habitos' and g.id = h and g.pessoa = q) then return; end if;
  if (select data #>> '{av,cut}' from habitos.docs where uid = q and col = 'config' and id = 'app') = 'false' then return; end if;
  insert into habitos.enviados (uid, chave, dia) values (q, 'cut:' || u || '|' || d || h, (now() at time zone 'America/Sao_Paulo')::date) on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then perform habitos.manda(jsonb_build_array(jsonb_build_object('uid', q, 'tipo', 'cut', 'ref', '', 'dia', current_date,
    'de', (select nome from habitos.perfis where id = u), 'h', (select data ->> 'nome' from habitos.docs where uid = d and col = 'habitos' and id = h)))); end if;
end $$;

-- só para o servidor: a mesma visão que a pessoa tem no app, e os aparelhos dela
create function public.hab_aviso_dados(q uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a jsonb; r jsonb;
begin
  select jsonb_agg(jsonb_build_object('id', id, 'e', endpoint, 'p', p256dh, 'a', auth)) into a from habitos.aparelhos where uid = q;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', q, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', q::text, true);
  r := public.hab_sinc('');
  return jsonb_build_object('ap', coalesce(a, '[]'), 'eu', r -> 'eu', 'docs', r -> 'docs', 'grupos', r -> 'grupos');
end $$;
create function public.hab_aviso_morto(ids uuid[]) returns void language sql security definer set search_path = '' as $$
  delete from habitos.aparelhos where id = any (ids) $$;

revoke execute on all functions in schema habitos from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure s, p.proname n from pg_proc p join pg_namespace x on x.oid = p.pronamespace where x.nspname = 'public' and p.proname in ('hab_aviso_liga', 'hab_aviso_desliga', 'hab_aviso_teste', 'hab_cutuca', 'hab_aviso_dados', 'hab_aviso_morto') loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role', f.s);
    execute format('grant execute on function %s to %s', f.s, case when f.n in ('hab_aviso_dados', 'hab_aviso_morto') then 'service_role' else 'authenticated' end);
  end loop;
end $$;
