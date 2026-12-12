-- =====================================================================
-- LINHA DO TEMPO DO CARD (Produção)
-- Rodar: supabase db query --linked -f js/linha-do-tempo-setup.sql
-- Pode rodar de novo sem problema.
--
-- 1. Produto da campanha: quando a marca envia (com código ou link de
--    rastreio) e quando chega.
-- 2. Data de postagem sincronizada nos dois sentidos:
--    etapa "Publicação" do card (é a data do Calendário)  <->  pub_posts
--    - mudou a data no card/calendário/página de entrega: o post da aba
--      Publicação muda junto (e, se o vídeo é Post ou Publipost e ainda não
--      tem post, nasce um RASCUNHO com a data; rascunho nunca é publicado
--      sozinho);
--    - mudou a data na aba Publicação: a etapa do card e o calendário mudam.
-- =====================================================================

alter table public.contratos add column if not exists produto_enviado_em  timestamptz;
alter table public.contratos add column if not exists produto_rastreio    text;
alter table public.contratos add column if not exists produto_recebido_em timestamptz;

-- ---------------------------------------------------------------------
-- Etapa Publicação: as duas datas (execução e fim) andam juntas
-- ---------------------------------------------------------------------
create or replace function public.etapa_publicacao_normaliza()
returns trigger language plpgsql as $$
begin
  if lower(trim(new.nome)) in ('publicação', 'publicacao', 'postagem') then
    if new.data_execucao is distinct from old.data_execucao and new.data_fim is not distinct from old.data_fim then
      new.data_fim := new.data_execucao;
    elsif new.data_fim is distinct from old.data_fim and new.data_execucao is not distinct from old.data_execucao then
      new.data_execucao := new.data_fim;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_etapa_publicacao_normaliza on public.quadro_subtarefas;
create trigger trg_etapa_publicacao_normaliza
  before update of data_execucao, data_fim on public.quadro_subtarefas
  for each row execute function public.etapa_publicacao_normaliza();

-- ---------------------------------------------------------------------
-- Card -> Publicação
-- ---------------------------------------------------------------------
create or replace function public.etapa_publicacao_para_post()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_dia date;
  v_card record;
  v_post record;
  v_hora time;
  v_legenda text;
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
    select case when jsonb_typeof(conteudo->'legenda') = 'string' then conteudo->>'legenda' end into v_legenda
      from roteiros where card_id = new.card_id order by versao desc limit 1;
    insert into pub_posts (titulo_interno, redes, formato, legenda, status, agendado_para, card_id, opcoes)
    values (v_card.titulo, array['ig'], 'reel', coalesce(v_legenda, ''), 'rascunho',
            (v_dia + time '12:00') at time zone 'America/Sao_Paulo', new.card_id,
            '{"ig_feed": true, "ig_collab": "", "yt_privacidade": "public", "tk_modo": "rascunho", "tk_privacidade": ""}'::jsonb);
  end if;
  return new;
end;
$$;
drop trigger if exists trg_etapa_publicacao_para_post on public.quadro_subtarefas;
create trigger trg_etapa_publicacao_para_post
  after insert or update of data_execucao, data_fim on public.quadro_subtarefas
  for each row execute function public.etapa_publicacao_para_post();

-- ---------------------------------------------------------------------
-- Publicação -> card (e calendário)
-- ---------------------------------------------------------------------
create or replace function public.post_para_etapa_publicacao()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_dia date;
begin
  if pg_trigger_depth() > 1 then return new; end if;
  if new.card_id is null or new.agendado_para is null then return new; end if;
  if tg_op = 'UPDATE' and new.agendado_para is not distinct from old.agendado_para and new.card_id is not distinct from old.card_id then return new; end if;
  v_dia := (new.agendado_para at time zone 'America/Sao_Paulo')::date;
  update quadro_subtarefas set data_execucao = v_dia, data_fim = v_dia, updated_at = now()
   where card_id = new.card_id and lower(trim(nome)) in ('publicação', 'publicacao', 'postagem')
     and (data_execucao is distinct from v_dia or data_fim is distinct from v_dia);
  return new;
end;
$$;
drop trigger if exists trg_post_para_etapa_publicacao on public.pub_posts;
create trigger trg_post_para_etapa_publicacao
  after insert or update of agendado_para, card_id on public.pub_posts
  for each row execute function public.post_para_etapa_publicacao();

-- ---------------------------------------------------------------------
-- Briefing pronto que a marca mandou (texto colado ou link do Drive)
-- ---------------------------------------------------------------------
alter table public.contratos add column if not exists briefing_texto       text;
alter table public.contratos add column if not exists briefing_link        text;
alter table public.contratos add column if not exists briefing_recebido_em timestamptz;
