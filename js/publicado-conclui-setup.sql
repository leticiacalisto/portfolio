-- =====================================================================
-- POST PUBLICADO -> VÍDEO CONCLUÍDO (Linha de produção)
-- Rodar: supabase db query --linked -f js/publicado-conclui-setup.sql
-- Pode rodar de novo sem problema.
--
-- Quando o post de um card sai (pela Publicação ou vinculado à mão na
-- linha do tempo), a etapa Publicação e as de produção ficam concluídas
-- e o vídeo vai pra última coluna (Concluído). "Envio de métricas" fica
-- aberta: ainda é tarefa mandar os números pra marca.
--
-- Rascunho que nasce da data do card: a legenda vem da entrega (a que a
-- marca aprovou) ou do roteiro (campo legenda ou seção "Legenda...").
-- =====================================================================

create or replace function public.pub_post_conclui_card() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_final uuid := producao_coluna_final();
begin
  if new.card_id is null or new.status is distinct from 'publicado' then return new; end if;
  if tg_op = 'UPDATE' and old.status is not distinct from 'publicado' and old.card_id is not distinct from new.card_id then return new; end if;

  update quadro_subtarefas set feito = true, status = 'concluido', updated_at = now()
   where card_id = new.card_id and coalesce(status, 'pendente') <> 'concluido'
     and lower(trim(nome)) not in ('envio de métricas', 'envio de metricas', 'métricas', 'metricas');

  if v_final is not null then
    update quadro_cards set coluna_id = v_final, concluido_em = coalesce(concluido_em, new.publicado_em, now()), updated_at = now()
     where id = new.card_id and coluna_id is distinct from v_final;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_pub_post_conclui_card on public.pub_posts;
create trigger trg_pub_post_conclui_card after insert or update of status, card_id on public.pub_posts
for each row execute function public.pub_post_conclui_card();

-- Legenda do cliente (entrega > roteiro)
create or replace function public.legenda_do_card(p_card uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  v text;
  c jsonb;
begin
  select nullif(trim(legenda), '') into v from entregas where card_id = p_card order by updated_at desc nulls last limit 1;
  if v is not null then return v; end if;
  select conteudo into c from roteiros where card_id = p_card order by versao desc limit 1;
  if c is null then return null; end if;
  if jsonb_typeof(c->'legenda') = 'string' then
    v := c->>'legenda';
  elsif jsonb_typeof(c->'legenda') = 'object' then
    v := coalesce(c->'legenda'->>'texto', (select string_agg(x, E'\n\n') from jsonb_array_elements_text(coalesce(c->'legenda'->'itens', '[]'::jsonb)) x));
  else
    select string_agg(x, E'\n\n') into v
      from (select s from jsonb_array_elements(coalesce(c->'secoes', '[]'::jsonb)) s where s->>'titulo' ~* '^legenda' limit 1) t,
           jsonb_array_elements_text(coalesce(t.s->'itens', '[]'::jsonb)) x;
  end if;
  v := trim(regexp_replace(regexp_replace(coalesce(v, ''), '<br\s*/?>', E'\n', 'gi'), '<[^>]+>', '', 'g'));
  return nullif(v, '');
end;
$$;

-- Mesmo gatilho de js/linha-do-tempo-setup.sql, agora com a legenda completa
create or replace function public.etapa_publicacao_para_post()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_dia date;
  v_card record;
  v_post record;
  v_hora time;
begin
  if pg_trigger_depth() > 1 then return new; end if;  -- veio do outro lado da sincronização
  if lower(trim(new.nome)) not in ('publicação', 'publicacao', 'postagem') then return new; end if;
  v_dia := coalesce(new.data_fim, new.data_execucao);
  if tg_op = 'UPDATE' and v_dia is not distinct from coalesce(old.data_fim, old.data_execucao) then return new; end if;
  if v_dia is null then return new; end if;

  select id, titulo, formato into v_card from quadro_cards where id = new.card_id;
  if v_card.id is null or coalesce(v_card.formato, '') not in ('post', 'publipost') then return new; end if;

  select id, agendado_para, status into v_post from pub_posts
   where card_id = new.card_id order by created_at desc limit 1;

  if v_post.id is not null then
    if v_post.status not in ('rascunho', 'agendado', 'erro') then return new; end if;  -- já saiu
    v_hora := coalesce((v_post.agendado_para at time zone 'America/Sao_Paulo')::time, time '12:00');
    update pub_posts set agendado_para = (v_dia + v_hora) at time zone 'America/Sao_Paulo', updated_at = now()
     where id = v_post.id;
  else
    insert into pub_posts (titulo_interno, redes, formato, legenda, status, agendado_para, card_id, opcoes)
    values (v_card.titulo, array['ig'], 'reel', coalesce(legenda_do_card(new.card_id), ''), 'rascunho',
            (v_dia + time '12:00') at time zone 'America/Sao_Paulo', new.card_id,
            '{"ig_feed": true, "ig_collab": "", "yt_privacidade": "public", "tk_modo": "rascunho", "tk_privacidade": ""}'::jsonb);
  end if;
  return new;
end;
$$;

-- Rascunhos que já existem sem legenda: preenche agora
update pub_posts p set legenda = legenda_do_card(p.card_id), updated_at = now()
 where p.card_id is not null and p.status in ('rascunho', 'agendado', 'erro')
   and coalesce(trim(p.legenda), '') = '' and legenda_do_card(p.card_id) is not null;

-- Vídeos que já foram publicados e ficaram parados na coluna: acerta agora
do $$
declare r record;
begin
  for r in select distinct on (card_id) card_id, publicado_em from pub_posts
            where card_id is not null and status = 'publicado' order by card_id, publicado_em desc loop
    update quadro_subtarefas set feito = true, status = 'concluido', updated_at = now()
     where card_id = r.card_id and coalesce(status, 'pendente') <> 'concluido'
       and lower(trim(nome)) not in ('envio de métricas', 'envio de metricas', 'métricas', 'metricas');
    update quadro_cards set coluna_id = producao_coluna_final(), concluido_em = coalesce(concluido_em, r.publicado_em, now()), updated_at = now()
     where id = r.card_id and coluna_id is distinct from producao_coluna_final();
  end loop;
end $$;
