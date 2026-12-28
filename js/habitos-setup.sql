-- Meus hábitos (web): cada pessoa só lê e grava o que é dela.
-- Nenhuma tabela é acessível direto: tudo passa pelas funções abaixo, que conferem auth.uid().
create schema habitos;
revoke all on schema habitos from public;

create table habitos.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null check (length(nome) between 1 and 60),
  dono boolean not null default false,
  proprio boolean not null default false, -- conta criada por este app
  codigo text not null unique,
  criado timestamptz not null default now()
);
create table habitos.docs (
  uid uuid not null references habitos.perfis(id) on delete cascade,
  col text not null check (col in ('config','habitos','regs','humor','estresse','vida','metas')),
  id text not null check (id ~ '^[A-Za-z0-9_.-]{1,140}$'),
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object'),
  upd timestamptz not null default now(),
  primary key (uid, col, id)
);
create table habitos.amizades (
  a uuid not null references habitos.perfis(id) on delete cascade,
  b uuid not null references habitos.perfis(id) on delete cascade,
  primary key (a, b), check (a < b)
);
create index amizades_b on habitos.amizades (b);
create table habitos.fotos (
  id uuid primary key default gen_random_uuid(),
  uid uuid not null references habitos.perfis(id) on delete cascade,
  dados text not null check (dados ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' and length(dados) < 900000),
  criado timestamptz not null default now()
);
create index fotos_uid on habitos.fotos (uid);
create table habitos.trocas (uid uuid primary key references habitos.perfis(id) on delete cascade, codigo_hash text not null, ate timestamptz not null);
create table habitos.tentativas (id bigint generated always as identity primary key, quando timestamptz not null default now(), chave text not null);
create index tentativas_q on habitos.tentativas (chave, quando);
create table habitos.semana (uid uuid primary key references habitos.perfis(id) on delete cascade, chave uuid not null unique default gen_random_uuid(), dados jsonb not null default '{}');

alter table habitos.perfis enable row level security;
alter table habitos.docs enable row level security;
alter table habitos.amizades enable row level security;
alter table habitos.fotos enable row level security;
alter table habitos.trocas enable row level security;
alter table habitos.tentativas enable row level security;
alter table habitos.semana enable row level security;
revoke all on all tables in schema habitos from public, anon, authenticated;

create function habitos.eu() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null or not exists (select 1 from habitos.perfis where id = u) then raise exception 'sem_conta' using errcode = '42501'; end if;
  return u;
end $$;

create function habitos.amigos(x uuid, y uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from habitos.amizades where a = least(x, y) and b = greatest(x, y)) $$;

create function habitos.so_daqui(q uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select proprio from habitos.perfis where id = q), false)
    and not exists (select 1 from public.perfis p where p.user_id = q)
    and not exists (select 1 from studio.equipe e where e.pessoa = q)
    and not exists (select 1 from studio.studios s where s.aluna = q)
    and not exists (select 1 from studio.liberadas l join auth.users u on lower(u.email) = l.email where u.id = q) $$;

create function habitos.codigo() returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) % 31), 1), '') from (select extensions.gen_random_bytes(8) b) x, generate_series(0, 7) i $$;

-- junta dois objetos por dentro; listas e valores simples são trocados
create function habitos.junta(x jsonb, y jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb; r jsonb := coalesce(x, '{}');
begin
  for k, v in select * from jsonb_each(y) loop
    if jsonb_typeof(v) = 'object' then
      r := jsonb_set(r, array[k], habitos.junta(case when jsonb_typeof(r -> k) = 'object' then r -> k else '{}' end, v), true);
    else r := jsonb_set(r, array[k], v, true); end if;
  end loop;
  return r;
end $$;

-- grava várias mudanças de uma vez: [{c, i, p}] junta, [{c, i, x:true}] apaga
create function public.hab_grava(ops jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := habitos.eu(); o jsonb;
begin
  if jsonb_typeof(ops) <> 'array' or jsonb_array_length(ops) > 500 or length(ops::text) > 3000000 then raise exception 'grande_demais'; end if;
  for o in select * from jsonb_array_elements(ops) loop
    if (o ->> 'x') = 'true' then
      delete from habitos.docs where uid = u and col = o ->> 'c' and id = o ->> 'i';
    else
      insert into habitos.docs (uid, col, id, data) values (u, o ->> 'c', o ->> 'i', habitos.junta('{}', o -> 'p'))
      on conflict (uid, col, id) do update set data = habitos.junta(habitos.docs.data, o -> 'p'), upd = now();
    end if;
  end loop;
  if (select count(*) from habitos.docs where uid = u) > 3000 or (select coalesce(sum(length(data::text)), 0) from habitos.docs where uid = u) > 12000000 then raise exception 'cheio'; end if;
end $$;

create function habitos.fora(d jsonb) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(d ->> 'lixo', '') = 'true' or coalesce(d ->> 'arq', '') = 'true' or coalesce(d ->> 'fora', '') = 'true' $$;

-- quem participa de cada hábito em grupo e desafio que eu enxergo
create function habitos.grupos(me uuid) returns table (dono uuid, col text, id text, data jsonb, pessoa uuid, pid text) language sql stable security definer set search_path = '' as $$
  with g as (
    select d.uid, d.col, d.id, d.data, case when d.col = 'habitos' then d.data -> 'amigos' else d.data -> 'pess' end l
    from habitos.docs d
    where d.col in ('habitos', 'metas') and not habitos.fora(d.data) and (d.col = 'habitos' or d.data ->> 'cat' = 'desafio')
      and (d.uid = me or habitos.amigos(d.uid, me))
  ), p as (
    select g.uid, g.col, g.id, g.data, g.uid pessoa, g.id pid from g where jsonb_typeof(g.l) = 'array' and jsonb_array_length(g.l) > 0
    union
    select g.uid, g.col, g.id, g.data, f.id, 'g' || replace(g.uid::text, '-', '') || '-' || g.id
    from g join habitos.perfis f on jsonb_typeof(g.l) = 'array' and g.l ? f.id::text and f.id <> g.uid and habitos.amigos(g.uid, f.id)
    where not exists (select 1 from habitos.docs o where o.uid = f.id and o.col = g.col and o.id = 'g' || replace(g.uid::text, '-', '') || '-' || g.id and habitos.fora(o.data))
  )
  select p.uid, p.col, p.id, p.data, p.pessoa, p.pid from p
  where exists (select 1 from p q where q.uid = p.uid and q.col = p.col and q.id = p.id and q.pessoa = me) $$;

create function public.hab_sinc(ver text default '') returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := habitos.eu(); r jsonb; v text;
begin
  with g as materialized (select * from habitos.grupos(u)),
  gente as (
    select f.id, f.nome, habitos.amigos(f.id, u) amigo from habitos.perfis f
    where f.id <> u and (habitos.amigos(f.id, u) or f.id in (select pessoa from g))
  )
  select jsonb_build_object(
    'eu', (select jsonb_build_object('id', id, 'nome', nome, 'dono', dono, 'codigo', codigo) from habitos.perfis where id = u),
    'docs', coalesce((select jsonb_agg(jsonb_build_array(col, id, data) order by col, id) from habitos.docs where uid = u), '[]'),
    'gente', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'nome', x.nome, 'amigo', x.amigo, 'foto', (select data ->> 'foto' from habitos.docs where uid = x.id and col = 'config' and id = 'app')) order by x.nome, x.id) from gente x), '[]'),
    'grupos', coalesce((select jsonb_agg(jsonb_build_object('dono', y.dono, 'col', y.col, 'id', y.id, 'pessoas', y.pessoas,
        'def', case when y.dono = u then null else (select jsonb_object_agg(e.key, e.value) from jsonb_each(y.data) e where e.key = any (case when y.col = 'habitos'
          then array['nome','icone','emoji','cor','tipo','per','alvo','un','dias','gesto','ini','fim'] else array['nome','cat','dur','ini','hab','foto','feita'] end)) end) order by y.col, y.dono, y.id)
      from (select dono, col, id, data, jsonb_agg(pessoa order by pessoa) pessoas from g group by dono, col, id, data) y), '[]'),
    'regs', coalesce((select jsonb_agg(jsonb_build_object('de', g.pessoa, 'dono', g.dono, 'h', g.id, 'ano', right(d.id, 4), 'v', d.data -> 'v') order by g.dono, g.id, g.pessoa, d.id)
      from g join habitos.docs d on d.uid = g.pessoa and d.col = 'regs' and d.id in (select g.pid || '_' || a from generate_series(2024, extract(year from now())::int + 1) a)
      where g.col = 'habitos' and g.pessoa <> u), '[]'),
    'marc', coalesce((select jsonb_agg(jsonb_build_object('de', g.pessoa, 'dono', g.dono, 'm', g.id, 'v', d.data #> '{marc,eu}', 'a', d.data -> 'auto') order by g.dono, g.id, g.pessoa)
      from g join habitos.docs d on d.uid = g.pessoa and d.col = 'metas' and d.id = g.pid
      where g.col = 'metas' and g.pessoa <> u), '[]'),
    'cut', coalesce((select jsonb_agg(jsonb_build_object('de', d.uid, 'k', left(e.key, -37), 'd', e.value ->> 'd') order by d.uid, e.key)
      from habitos.docs d, jsonb_each(case when jsonb_typeof(d.data -> 'cutuca') = 'object' then d.data -> 'cutuca' else '{}' end) e
      where d.col = 'config' and d.id = 'app' and d.uid <> u and habitos.amigos(d.uid, u) and right(e.key, 37) = '_' || u::text and e.value ->> 'd' >= (current_date - 1)::text), '[]')
  ) into r;
  v := md5(r::text);
  if v = ver then return jsonb_build_object('ver', v, 'igual', true); end if;
  return r || jsonb_build_object('ver', v);
end $$;

create function public.hab_foto_por(d text) returns uuid language plpgsql security definer set search_path = '' as $$
declare u uuid := habitos.eu(); i uuid;
begin
  if (select count(*) from habitos.fotos where uid = u) >= 80 then raise exception 'cheio'; end if;
  insert into habitos.fotos (uid, dados) values (u, d) returning id into i; return i;
end $$;
-- a foto é minha, é o perfil de alguém do meu grupo ou é de um desafio de que participo
create function public.hab_foto(i uuid) returns text language plpgsql stable security definer set search_path = '' as $$
declare u uuid := habitos.eu(); f habitos.fotos;
begin
  select * into f from habitos.fotos where id = i;
  if f.id is null then return null; end if;
  if f.uid = u
    or (exists (select 1 from habitos.docs where uid = f.uid and col = 'config' and id = 'app' and data ->> 'foto' = i::text)
        and (habitos.amigos(f.uid, u) or exists (select 1 from habitos.grupos(u) where pessoa = f.uid)))
    or exists (select 1 from habitos.grupos(u) where dono = f.uid and col = 'metas' and data ->> 'foto' = 'b:' || i::text)
  then return f.dados; end if;
  return null;
end $$;
create function public.hab_fotos_minhas() returns setof uuid language sql stable security definer set search_path = '' as $$
  select id from habitos.fotos where uid = habitos.eu() order by criado desc $$;
create function public.hab_foto_tira(i uuid) returns void language sql security definer set search_path = '' as $$
  delete from habitos.fotos where id = i and uid = habitos.eu() $$;

create function habitos.tenta(k text, n int) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from habitos.tentativas where quando < now() - interval '1 day';
  if (select count(*) from habitos.tentativas where chave = k and quando > now() - interval '15 minutes') >= n then raise exception 'muitas_tentativas'; end if;
end $$;

-- liga duas pessoas que já têm conta. Devolve o nome, ou null se o código não existe (a tentativa fica contada).
create function public.hab_conecta(cod text) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := habitos.eu(); p habitos.perfis;
begin
  perform habitos.tenta('con:' || u, 8);
  select * into p from habitos.perfis where codigo = upper(regexp_replace(cod, '[^A-Za-z0-9]', '', 'g'));
  if p.id is null then insert into habitos.tentativas (chave) values ('con:' || u); return null; end if;
  if p.id = u then return ''; end if;
  insert into habitos.amizades values (least(p.id, u), greatest(p.id, u)) on conflict do nothing;
  return p.nome;
end $$;
create function public.hab_desconecta(q uuid) returns void language sql security definer set search_path = '' as $$
  delete from habitos.amizades where a = least(q, habitos.eu()) and b = greatest(q, habitos.eu()) $$;
create function public.hab_troca_codigo() returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := habitos.eu(); c text := habitos.codigo();
begin update habitos.perfis set codigo = c where id = u; return c; end $$;
create function public.hab_meu_nome(n text) returns void language sql security definer set search_path = '' as $$
  update habitos.perfis set nome = left(trim(n), 60) where id = habitos.eu() and trim(n) <> '' $$;
create function public.hab_apaga_conta() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := habitos.eu(); s boolean := habitos.so_daqui(u);
begin
  delete from habitos.perfis where id = u;
  if s then delete from auth.users where id = u; end if;
end $$;
create function public.hab_confere_senha(s text) returns boolean language plpgsql security definer set search_path = '' as $$
declare u uuid := habitos.eu(); ok boolean;
begin
  perform habitos.tenta('sen:' || u, 8);
  select encrypted_password = extensions.crypt(s, encrypted_password) into ok from auth.users where id = u;
  if ok is not true then insert into habitos.tentativas (chave) values ('sen:' || u); return false; end if;
  return true;
end $$;
-- quem já tem conta no site entra no app com um convite
create function public.hab_entra(cod text, n text) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); p habitos.perfis;
begin
  if u is null or not exists (select 1 from auth.users where id = u) then raise exception 'sem_conta' using errcode = '42501'; end if;
  if exists (select 1 from habitos.perfis where id = u) then return 'ja'; end if;
  perform habitos.tenta('ent:' || u, 8);
  select * into p from habitos.perfis where codigo = upper(regexp_replace(cod, '[^A-Za-z0-9]', '', 'g')) and dono;
  if p.id is null then insert into habitos.tentativas (chave) values ('ent:' || u); return null; end if;
  insert into habitos.perfis (id, nome, codigo) values (u, left(trim(n), 60), habitos.codigo());
  insert into habitos.amizades values (least(p.id, u), greatest(p.id, u));
  return p.nome;
end $$;

-- só quem é dono do app: código para uma pessoa criar senha nova (vale 1 hora, uma vez)
create function public.hab_pessoas() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := habitos.eu();
begin
  if not (select dono from habitos.perfis where id = u) then raise exception 'so_dono' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nome', nome) order by nome) from habitos.perfis where id <> u), '[]');
end $$;
create function public.hab_codigo_senha(q uuid) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := habitos.eu(); c text := habitos.codigo();
begin
  if not (select dono from habitos.perfis where id = u) then raise exception 'so_dono' using errcode = '42501'; end if;
  if not habitos.so_daqui(q) then raise exception 'outra_conta'; end if;
  insert into habitos.trocas values (q, encode(extensions.digest(c, 'sha256'), 'hex'), now() + interval '1 hour')
  on conflict (uid) do update set codigo_hash = excluded.codigo_hash, ate = excluded.ate;
  return c;
end $$;

-- widget do iPhone: a semana fica atrás de uma chave aleatória, que a pessoa pode trocar
create function public.hab_semana_por(d jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare u uuid := habitos.eu(); k uuid;
begin
  if length(d::text) > 20000 then raise exception 'grande_demais'; end if;
  insert into habitos.semana (uid, dados) values (u, d) on conflict (uid) do update set dados = excluded.dados returning chave into k; return k;
end $$;
create function public.hab_semana_tira() returns void language sql security definer set search_path = '' as $$
  delete from habitos.semana where uid = habitos.eu() $$;

-- usadas só pela função "conta" (servidor)
create function public.hab_convite_vale(cod text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c text := upper(regexp_replace(cod, '[^A-Za-z0-9]', '', 'g')); p uuid;
begin
  perform habitos.tenta('conv', 25);
  select id into p from habitos.perfis where codigo = c and dono;
  if p is null then insert into habitos.tentativas (chave) values ('conv'); return '{"ok":false}'; end if;
  return jsonb_build_object('ok', true, 'de', p);
end $$;
create function public.hab_conta_nova(q uuid, n text, cod text) returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(regexp_replace(cod, '[^A-Za-z0-9]', '', 'g')); p uuid;
begin
  select id into p from habitos.perfis where codigo = c and dono;
  if p is null then raise exception 'convite'; end if;
  -- a área das alunas confia no e-mail confirmado: e-mail de aluna só entra pela conta que ela já tem
  if exists (select 1 from studio.liberadas l join auth.users u on lower(u.email) = l.email where u.id = q) then raise exception 'aluna'; end if;
  insert into habitos.perfis (id, nome, proprio, codigo) values (q, left(trim(n), 60), true, habitos.codigo());
  insert into habitos.amizades values (least(p, q), greatest(p, q));
end $$;
create function public.hab_troca_vale(mail text, cod text) returns uuid language plpgsql security definer set search_path = '' as $$
declare q uuid; c text := upper(regexp_replace(cod, '[^A-Za-z0-9]', '', 'g'));
begin
  perform habitos.tenta('troca', 15);
  delete from habitos.trocas t using auth.users a where a.id = t.uid and habitos.so_daqui(t.uid) and lower(a.email) = lower(trim(mail)) and t.ate > now() and t.codigo_hash = encode(extensions.digest(c, 'sha256'), 'hex') returning t.uid into q;
  if q is null then insert into habitos.tentativas (chave) values ('troca'); end if;
  return q;
end $$;

create function public.hab_semana_le(k uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select dados from habitos.semana where chave = k $$;

-- permissões: as internas de ninguém; as do app, só de quem entrou; as de servidor, só do servidor
revoke execute on all functions in schema habitos from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure s, p.proname n from pg_proc p join pg_namespace x on x.oid = p.pronamespace where x.nspname = 'public' and p.proname like 'hab\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role', f.s);
    execute format('grant execute on function %s to %s', f.s, case when f.n in ('hab_convite_vale', 'hab_conta_nova', 'hab_troca_vale', 'hab_semana_le') then 'service_role' else 'authenticated' end);
  end loop;
end $$;
