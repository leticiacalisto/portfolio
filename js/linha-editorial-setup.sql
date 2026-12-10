-- =====================================================================
-- LINHA EDITORIAL (aba Linha editorial › Planejador, em Criação de Conteúdo).
-- Rodar UMA VEZ no SQL Editor do Supabase. Pode rodar de novo sem problema.
--
-- A linha editorial mora em painel_config "linha_editorial" (JSON: etiquetas,
-- horários da semana em ordem de prioridade, frequência e regra da publi) e as
-- ideias em painel_config "brainstorm_ideias". Nenhuma tabela nova.
--
-- Esta função deixa o radar diário, no computador, LER a linha editorial e o
-- equilíbrio das ideias do Brainstorm (pra sugerir pauta onde falta ideia).
-- Usa a mesma chave do central_gravar (painel_config "central_token").
-- Só leitura: não grava nada.
-- =====================================================================

create or replace function public.central_ler_linha(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text;
  v_linha jsonb;
  v_ideias jsonb;
begin
  select valor #>> '{}' into v_token from painel_config where chave = 'central_token';
  if v_token is null or length(v_token) < 32 or p_token is distinct from v_token then
    raise exception 'chave inválida';
  end if;

  select valor into v_linha from painel_config where chave = 'linha_editorial';

  -- só o que o radar precisa das ideias: título e etiquetas das que ainda são ideia
  select coalesce(jsonb_agg(jsonb_build_object('titulo', i->>'titulo', 'etiquetas', coalesce(i->'etiquetas', '[]'::jsonb))), '[]'::jsonb)
    into v_ideias
    from painel_config c, jsonb_array_elements(c.valor) i
   where c.chave = 'brainstorm_ideias'
     and jsonb_typeof(c.valor) = 'array'
     and i->>'deletadaEm' is null
     and coalesce(i->>'status', 'ideia') <> 'video';

  return jsonb_build_object('linha', v_linha, 'ideias', coalesce(v_ideias, '[]'::jsonb));
end $$;

revoke all on function public.central_ler_linha(text) from public;
grant execute on function public.central_ler_linha(text) to anon, authenticated;
