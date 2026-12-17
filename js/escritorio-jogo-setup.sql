-- =====================================================================
-- ESCRITÓRIO (JOGO): a reunião de segunda
-- Rodar UMA VEZ no SQL Editor do Supabase.
-- Deixa a rotina do Claude (no computador, com a mesma chave do radar:
-- painel_config "central_token") ler os recados e o resumo do jogo,
-- gravar o plano novo (trilhas, jornada, alvos) e marcar os recados como lidos.
-- O navegador continua gravando o resto pelo login do painel.
-- =====================================================================
create or replace function public.central_escritorio(p_token text, p_plano jsonb default null, p_lidos jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text;
begin
  select valor #>> '{}' into v_token from painel_config where chave = 'central_token';
  if v_token is null or length(v_token) < 32 or p_token is distinct from v_token then
    raise exception 'chave inválida';
  end if;

  -- plano novo que a reunião escreveu (trilhas, jornada, alvos, versao, atualizadoEm, nota)
  if p_plano is not null then
    insert into painel_config (chave, valor, updated_at) values ('escritorio_plano', p_plano, now())
    on conflict (chave) do update set valor = excluded.valor, updated_at = now();
  end if;

  -- recados lidos: { "<id do recado>": "o que mudou" }. Só mexe nos recados com esse id,
  -- então um recado deixado durante a reunião não se perde.
  if p_lidos is not null then
    update painel_config c
       set valor = (
         select coalesce(jsonb_object_agg(x.k, (
           select coalesce(jsonb_agg(case when p_lidos ? (e->>'id') then e || jsonb_build_object('lido', p_lidos->>(e->>'id')) else e end), '[]'::jsonb)
             from jsonb_array_elements(x.v) e)), '{}'::jsonb)
           from jsonb_each(c.valor) as x(k, v)),
           updated_at = now()
     where c.chave = 'escritorio_recados' and jsonb_typeof(c.valor) = 'object';
  end if;

  return jsonb_build_object(
    'recados', (select valor from painel_config where chave = 'escritorio_recados'),
    'plano',   (select valor from painel_config where chave = 'escritorio_plano'),
    'resumo',  (select valor->'resumo' from painel_config where chave = 'escritorio_jogo'),
    'jogo',    (select jsonb_build_object('xp', valor->'xp', 'trilha', valor->'trilha', 'sequencia', valor->'sequencia') from painel_config where chave = 'escritorio_jogo')
  );
end;
$$;

revoke all on function public.central_escritorio(text, jsonb, jsonb) from public;
grant execute on function public.central_escritorio(text, jsonb, jsonb) to anon, authenticated;
