-- =====================================================================
-- PÁGINA DO CLIENTE  (leticiacalisto.com/cliente/?c=TOKEN)
-- Rodar: supabase db query --linked -f js/cliente-pagina-setup.sql
-- Pode rodar de novo sem problema.
--
-- Um link por marca (empresas). Junta tudo de TODAS as campanhas com
-- aquela marca: contrato, informações (escopo, valor, adicionais),
-- briefing, produto (a marca cola o rastreio), roteiros, entregas e, nas
-- publis, as métricas do post. Fica ativa por 12 meses a partir do último
-- uso (a marca abrindo a página ou uma campanha nova/atualizada).
-- A página só lê pelas funções abaixo (security definer); as tabelas
-- continuam fechadas pro público.
-- =====================================================================

create table if not exists public.cliente_paginas (
  empresa_id    uuid primary key references public.empresas(id) on delete cascade,
  token         text not null unique,
  criado_em     timestamptz not null default now(),
  ultimo_uso_em timestamptz not null default now()
);

create table if not exists public.cliente_pedidos (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid references public.empresas(id) on delete cascade,
  contrato_id uuid references public.contratos(id) on delete set null,
  tipo        text not null,
  mensagem    text,
  status      text not null default 'novo',
  created_at  timestamptz not null default now()
);
create index if not exists cliente_pedidos_empresa_idx on public.cliente_pedidos (empresa_id, created_at desc);

alter table public.cliente_paginas enable row level security;
alter table public.cliente_pedidos enable row level security;
do $$
begin
  if to_regprocedure('public.aplicar_politicas(text, text[], text)') is not null then
    perform public.aplicar_politicas('cliente_paginas', array['ugc_operacao'], 'ugc_operacao');
    perform public.aplicar_politicas('cliente_pedidos', array['ugc_operacao'], 'ugc_operacao');
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Abrir a página
-- ---------------------------------------------------------------------
create or replace function public.cliente_abrir(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_pag     cliente_paginas;
  v_ultimo  timestamptz;
  v_marca   text;
  v_tema    jsonb;
  v_logo    jsonb;
begin
  select * into v_pag from cliente_paginas where token = p_token;
  if v_pag.empresa_id is null then return jsonb_build_object('erro', 'nao_encontrada'); end if;
  select nome into v_marca from empresas where id = v_pag.empresa_id;

  select greatest(v_pag.ultimo_uso_em, max(greatest(created_at, updated_at))) into v_ultimo
    from contratos where empresa_id = v_pag.empresa_id;
  if now() > coalesce(v_ultimo, v_pag.ultimo_uso_em) + interval '12 months' then
    return jsonb_build_object('expirada', true, 'marca', v_marca);
  end if;
  update cliente_paginas set ultimo_uso_em = now() where empresa_id = v_pag.empresa_id;

  -- cor e logo: do moodboard do roteiro mais recente da marca
  select r.conteudo #> '{moodboard,tema}', r.conteudo #> '{moodboard,logo}' into v_tema, v_logo
    from roteiros r join quadro_cards c on c.id = r.card_id join contratos k on k.id = c.contrato_id
   where k.empresa_id = v_pag.empresa_id and r.conteudo ? 'moodboard'
   order by r.enviado_em desc nulls last limit 1;

  return jsonb_build_object(
    'marca', v_marca,
    'tema', v_tema,
    'logo', v_logo,
    'expira_em', (now() + interval '12 months')::date,
    -- itens da Precificação com preço (o carrinho de extras)
    'loja', coalesce((select jsonb_agg(jsonb_build_object('id', i->>'id', 'nome', i->>'nome', 'preco', (i->>'preco')::numeric, 'categoria', i->>'categoria'))
                        from painel_config pc, jsonb_array_elements(pc.valor -> 'itens') i
                       where pc.chave = 'precificacao' and coalesce(i->>'preco', '') ~ '^[0-9.]+$' and (i->>'preco')::numeric > 0), '[]'::jsonb),
    'campanhas', coalesce((
      select jsonb_agg(camp order by (camp->>'ordem') desc)
      from (
        select jsonb_build_object(
          'id', k.id,
          'ordem', coalesce(k.data_assinatura::text, k.created_at::date::text),
          'nome', coalesce(nullif(k.nome, ''), 'Campanha'),
          'escopo', k.escopo,
          'valor', k.valor,
          'moeda', coalesce(k.moeda, 'BRL'),
          'qtde_videos', k.qtde_videos,
          'direito_uso_meses', k.direito_uso_meses,
          'data_assinatura', k.data_assinatura,
          'prazo_dias_uteis', k.prazo_entrega_dias_uteis,
          'pagamento', k.pagamento_condicao,
          'contrato', jsonb_build_object(
            'status', k.autentique_status,
            'link', k.autentique_link_assinatura,
            'pdf', case when k.autentique_status = 'assinado' then k.autentique_arquivo_assinado_url end,
            'gerado_em', k.autentique_gerado_em,
            'assinado_em', k.autentique_assinado_em),
          'briefing', (select jsonb_build_object('token', b.token, 'status', b.status, 'respondido_em', b.respondido_em)
                         from briefings b where b.contrato_id = k.id order by b.created_at desc limit 1),
          'briefing_pronto', case when k.briefing_texto is not null or k.briefing_link is not null
                               then jsonb_build_object('texto', k.briefing_texto, 'link', k.briefing_link, 'recebido_em', k.briefing_recebido_em) end,
          'produto', jsonb_build_object('enviado_em', k.produto_enviado_em, 'rastreio', k.produto_rastreio, 'recebido_em', k.produto_recebido_em),
          'videos', coalesce((
            select jsonb_agg(jsonb_build_object(
              'titulo', c.titulo,
              'formato', c.formato,
              'roteiro', (select jsonb_build_object('token', r.token, 'status', r.status, 'versao', r.versao, 'adicionais', r.comentarios -> 'adicionais')
                            from roteiros r where r.card_id = c.id order by r.versao desc limit 1),
              'entrega', (select jsonb_build_object('token', e.token, 'status', e.status, 'data_postagem', e.data_postagem)
                            from entregas e where e.card_id = c.id limit 1),
              'postagem', (select coalesce(s.data_fim, s.data_execucao) from quadro_subtarefas s
                            where s.card_id = c.id and lower(trim(s.nome)) in ('publicação', 'publicacao', 'postagem') limit 1),
              'metricas', case when c.formato = 'publipost' then (
                 select jsonb_build_object(
                   'publicado_em', p.publicado_em,
                   'instagram', (select jsonb_build_object('views', i.views, 'alcance', i.alcance, 'curtidas', i.curtidas, 'comentarios', i.comentarios,
                                   'salvos', i.salvos, 'compartilhamentos', i.compartilhamentos, 'link', i.link, 'atualizado', i.metricas_em)
                                   from ig_posts i where i.media_id = p.resultado #>> '{ig,id}'),
                   'youtube', (select jsonb_build_object('views', y.views, 'curtidas', y.curtidas, 'comentarios', y.comentarios,
                                   'compartilhamentos', y.compartilhamentos, 'link', y.link, 'atualizado', y.metricas_em)
                                   from yt_videos y where y.video_id = p.resultado #>> '{yt,id}'))
                   from pub_posts p where p.card_id = c.id and p.status = 'publicado' order by p.publicado_em desc limit 1)
                 end
            ) order by c.created_at)
            from quadro_cards c where c.contrato_id = k.id), '[]'::jsonb)
        ) as camp
        from contratos k where k.empresa_id = v_pag.empresa_id
      ) t
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- A marca avisa que enviou o produto (com o rastreio)
-- ---------------------------------------------------------------------
create or replace function public.cliente_produto(p_token text, p_contrato uuid, p_rastreio text)
returns text language plpgsql security definer set search_path = public as $$
declare v_emp uuid;
begin
  select empresa_id into v_emp from cliente_paginas where token = p_token;
  if v_emp is null then return 'nao_encontrada'; end if;
  update contratos set produto_rastreio = nullif(left(trim(coalesce(p_rastreio, '')), 300), ''),
                       produto_enviado_em = coalesce(produto_enviado_em, now()), updated_at = now()
   where id = p_contrato and empresa_id = v_emp;
  if not found then return 'nao_encontrada'; end if;
  return 'ok';
end;
$$;

-- ---------------------------------------------------------------------
-- A marca pede um extra (foto, vídeo novo, gancho, CTA, mais direito de uso)
-- ---------------------------------------------------------------------
create or replace function public.cliente_pedir(p_token text, p_contrato uuid, p_tipo text, p_mensagem text)
returns text language plpgsql security definer set search_path = public as $$
declare v_emp uuid;
begin
  select empresa_id into v_emp from cliente_paginas where token = p_token;
  if v_emp is null then return 'nao_encontrada'; end if;
  if p_tipo not in ('foto', 'video', 'gancho', 'cta', 'direito', 'outro') then return 'tipo'; end if;
  if (select count(*) from cliente_pedidos where empresa_id = v_emp and created_at > now() - interval '1 day') >= 20 then return 'limite'; end if;
  insert into cliente_pedidos (empresa_id, contrato_id, tipo, mensagem)
  values (v_emp, (select id from contratos where id = p_contrato and empresa_id = v_emp), p_tipo, left(coalesce(p_mensagem, ''), 2000));
  return 'ok';
end;
$$;

revoke all on function public.cliente_abrir(text) from public;
revoke all on function public.cliente_produto(text, uuid, text) from public;
revoke all on function public.cliente_pedir(text, uuid, text, text) from public;
grant execute on function public.cliente_abrir(text) to anon, authenticated;
grant execute on function public.cliente_produto(text, uuid, text) to anon, authenticated;
grant execute on function public.cliente_pedir(text, uuid, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Carrinho de extras: a marca monta com os itens da Precificação.
-- O preço é conferido aqui no banco (o que vem da página é só id e quantidade).
-- ---------------------------------------------------------------------
alter table public.cliente_pedidos add column if not exists itens jsonb;
alter table public.cliente_pedidos add column if not exists total numeric;

create or replace function public.cliente_carrinho(p_token text, p_contrato uuid, p_itens jsonb, p_obs text)
returns text language plpgsql security definer set search_path = public as $$
declare v_emp uuid; v_itens jsonb; v_total numeric; v_txt text;
begin
  select empresa_id into v_emp from cliente_paginas where token = p_token;
  if v_emp is null then return 'nao_encontrada'; end if;
  if jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 or jsonb_array_length(p_itens) > 30 then return 'vazio'; end if;
  if (select count(*) from cliente_pedidos where empresa_id = v_emp and created_at > now() - interval '1 day') >= 20 then return 'limite'; end if;
  select jsonb_agg(jsonb_build_object('id', t.id, 'nome', t.nome, 'qtd', t.qtd, 'preco', t.preco)), sum(t.qtd * t.preco),
         string_agg(t.qtd || 'x ' || t.nome, ', ')
    into v_itens, v_total, v_txt
    from (select i->>'id' id, i->>'nome' nome, (i->>'preco')::numeric preco, least(greatest((c->>'qtd')::int, 1), 50) qtd
            from jsonb_array_elements(p_itens) c
            join painel_config pc on pc.chave = 'precificacao'
            join lateral jsonb_array_elements(pc.valor -> 'itens') i on i->>'id' = c->>'id'
           where coalesce(c->>'qtd', '') ~ '^[0-9]+$' and coalesce(i->>'preco', '') ~ '^[0-9.]+$' and (i->>'preco')::numeric > 0) t;
  if v_itens is null then return 'vazio'; end if;
  insert into cliente_pedidos (empresa_id, contrato_id, tipo, mensagem, itens, total)
  values (v_emp, (select id from contratos where id = p_contrato and empresa_id = v_emp), 'carrinho',
          left(v_txt || ' · total R$ ' || replace(to_char(v_total, 'FM9999990.00'), '.', ',') || case when coalesce(trim(p_obs), '') <> '' then ' · ' || trim(p_obs) else '' end, 2000),
          v_itens, v_total);
  return 'ok';
end;
$$;
revoke all on function public.cliente_carrinho(text, uuid, jsonb, text) from public;
grant execute on function public.cliente_carrinho(text, uuid, jsonb, text) to anon, authenticated;
