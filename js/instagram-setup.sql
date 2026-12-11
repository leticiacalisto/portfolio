-- =====================================================================
-- INSTAGRAM (aba Instagram, em Criação de Conteúdo): automação de DM
-- (estilo ManyChat) e métricas pela API oficial da Meta.
-- Rodar UMA VEZ no SQL Editor do Supabase. Pode rodar de novo sem problema.
--
-- Quem escreve: as Edge Functions (instagram-webhook, ig-scheduler,
-- ig-token-refresh), com a service_role. Quem lê e edita pelo painel:
-- só quem tem 'ugc_operacao' (mesma regra das outras tabelas).
-- O agendamento (pg_cron) fica FORA do repositório, porque leva a senha
-- SCHED_SECRET: o script dele fica só no computador, nunca neste repositório.
-- =====================================================================

-- Extensão pra gerar uuid (já vem ligada no Supabase, mas não custa garantir)
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- ig_automations: cada automação (gatilho + conversa)
-- Toda a conversa (inclusive a Mensagem 1) mora no campo "flow".
-- ---------------------------------------------------------------------
create table if not exists public.ig_automations (
  id                     uuid primary key default gen_random_uuid(),
  nome                   text not null default 'Nova automação',
  keyword                text default '',          -- palavras separadas por vírgula
  match_any              boolean not null default false, -- qualquer comentário ativa
  active                 boolean not null default true,
  media_ids              text[] not null default '{}',   -- posts escolhidos (vazio = todos)
  public_reply           text default '',
  public_reply_variants  text[] not null default '{}',   -- variações A/B da resposta pública
  flow                   jsonb not null default '{"steps":[]}'::jsonb,
  asset_ids              text[] not null default '{}',
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- ig_leads: cada pessoa que interagiu (o contato fica salvo aqui)
-- ---------------------------------------------------------------------
create table if not exists public.ig_leads (
  ig_user_id     text primary key,
  username       text,
  last_source    text,          -- comment / dm / story_reply
  last_keyword   text,
  automation_id  uuid references public.ig_automations(id) on delete set null,
  flow_step      text,          -- em que passo da conversa a pessoa está
  link_sent      boolean not null default false,
  expecting      jsonb,         -- quando um passo pediu um dado (email, telefone)
  tags           text[] not null default '{}',
  email          text,
  telefone       text,
  dados          jsonb not null default '{}'::jsonb, -- campos livres extras
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- ig_deliveries: log de cada envio (serve pra contagens e pra regra do 1 por dia)
-- ---------------------------------------------------------------------
create table if not exists public.ig_deliveries (
  id             bigserial primary key,
  ig_user_id     text,
  automation_id  uuid,
  canal          text,   -- private_reply / dm
  tipo           text,   -- flow / link / text
  status         text,   -- ok / erro / na_fila
  motivo         text,
  ts             timestamptz not null default now()
);
create index if not exists ig_deliveries_user_ts on public.ig_deliveries (ig_user_id, ts desc);
create index if not exists ig_deliveries_ts on public.ig_deliveries (ts desc);

-- ---------------------------------------------------------------------
-- ig_send_queue: fila de envios segurados pelo freio
-- ---------------------------------------------------------------------
create table if not exists public.ig_send_queue (
  id             bigserial primary key,
  comment_id     text unique not null,
  automation_id  uuid,
  ig_user_id     text,
  username       text,
  status         text not null default 'pendente', -- pendente / enviado / erro / expirado
  tentativas     int not null default 0,
  created_at     timestamptz not null default now(),
  sent_at        timestamptz,
  last_error     text
);
create index if not exists ig_send_queue_status on public.ig_send_queue (status, created_at);

-- ---------------------------------------------------------------------
-- ig_send_budget: o CONTADOR do freio. Uma linha por "chave" (ex: private_reply).
-- SEM ESSA TABELA, o freio não tem onde contar e NENHUMA DM por comentário sai.
-- ---------------------------------------------------------------------
create table if not exists public.ig_send_budget (
  id            text primary key,          -- ex: 'private_reply'
  min_count     int not null default 0,
  hour_count    int not null default 0,
  day_count     int not null default 0,
  min_start     timestamptz not null default now(),
  hour_start    timestamptz not null default now(),
  day_start     timestamptz not null default now(),
  err_streak    int not null default 0,    -- falhas duras seguidas
  cap_minute    int not null default 6,    -- tetos CONSERVADORES (bem abaixo do Instagram)
  cap_hour      int not null default 60,
  cap_day       int not null default 180,
  paused_until  timestamptz                -- disjuntor: se preenchido e no futuro, não envia
);

-- Linha inicial (seed) com os tetos padrão
insert into public.ig_send_budget (id) values ('private_reply')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- ig_scheduled: passos da conversa com atraso ("manda daqui a X segundos")
-- ---------------------------------------------------------------------
create table if not exists public.ig_scheduled (
  id             bigserial primary key,
  ig_user_id     text not null,
  automation_id  uuid,
  step_id        text not null,
  send_at        timestamptz not null,
  sent           boolean not null default false,
  created_at     timestamptz not null default now()
);
create index if not exists ig_scheduled_due on public.ig_scheduled (sent, send_at);

-- ---------------------------------------------------------------------
-- ig_assets: biblioteca de arquivos (PDF, áudio, foto, vídeo)
-- ---------------------------------------------------------------------
create table if not exists public.ig_assets (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null,
  tipo           text not null,  -- image / audio / video / file
  public_url     text not null,
  attachment_id  text,           -- cache do Instagram (reaproveita o upload)
  size_bytes     bigint,
  created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- ig_token_status: validade do token do Instagram
-- ---------------------------------------------------------------------
create table if not exists public.ig_token_status (
  id                 text primary key default 'main',
  expires_at         timestamptz,
  last_ok            boolean,
  last_error         text,
  last_refreshed_at  timestamptz,
  updated_at         timestamptz not null default now()
);
insert into public.ig_token_status (id) values ('main') on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- ig_bot_sends: ids (mid) das mensagens que o PRÓPRIO sistema enviou.
-- Serve pra ignorar o "echo" e não confundir envio automático com resposta manual.
-- ---------------------------------------------------------------------
create table if not exists public.ig_bot_sends (
  mid  text primary key,
  ts   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- ig_processed_events: "já processei esse id" (evita responder 2x o mesmo evento)
-- ---------------------------------------------------------------------
create table if not exists public.ig_processed_events (
  event_id  text primary key,
  ts        timestamptz not null default now()
);

-- Atualiza o updated_at sozinho
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_touch_automations on public.ig_automations;
create trigger trg_touch_automations before update on public.ig_automations
for each row execute function public.touch_updated_at();

drop trigger if exists trg_touch_leads on public.ig_leads;
create trigger trg_touch_leads before update on public.ig_leads
for each row execute function public.touch_updated_at();

-- =====================================================================
-- FREIO DE ENVIO
-- AVISO: sem estas duas funções, o freio falha FECHADO e NENHUMA DM por
-- comentário sai (tudo vai pra fila e a fila nunca anda).
-- =====================================================================
-- ---------------------------------------------------------------------
-- take_send_slot(chave): tenta pegar UMA ficha de envio.
-- Retorna true = pode enviar agora / false = segura (vai pra fila).
-- Usa SELECT ... FOR UPDATE, então duas chamadas ao mesmo tempo nunca
-- passam do teto (trava atômica).
-- ---------------------------------------------------------------------
create or replace function public.take_send_slot(p_key text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.ig_send_budget%rowtype;
  agora timestamptz := now();
begin
  -- Garante que a linha existe (se alguém esqueceu o seed)
  insert into public.ig_send_budget (id) values (p_key) on conflict (id) do nothing;

  -- Trava a linha do contador
  select * into b from public.ig_send_budget where id = p_key for update;

  -- Disjuntor ligado? Não envia.
  if b.paused_until is not null and b.paused_until > agora then
    return false;
  end if;

  -- Zera cada janela quando ela vira (minuto, hora, dia)
  if agora - b.min_start >= interval '1 minute' then
    b.min_count := 0; b.min_start := agora;
  end if;
  if agora - b.hour_start >= interval '1 hour' then
    b.hour_count := 0; b.hour_start := agora;
  end if;
  if agora - b.day_start >= interval '1 day' then
    b.day_count := 0; b.day_start := agora;
  end if;

  -- Bateu algum teto? Grava as janelas zeradas e devolve false
  if b.min_count >= b.cap_minute or b.hour_count >= b.cap_hour or b.day_count >= b.cap_day then
    update public.ig_send_budget
       set min_count = b.min_count, hour_count = b.hour_count, day_count = b.day_count,
           min_start = b.min_start, hour_start = b.hour_start, day_start = b.day_start
     where id = p_key;
    return false;
  end if;

  -- Tem ficha: conta +1 em todas as janelas
  update public.ig_send_budget
     set min_count  = b.min_count + 1,
         hour_count = b.hour_count + 1,
         day_count  = b.day_count + 1,
         min_start  = b.min_start, hour_start = b.hour_start, day_start = b.day_start,
         paused_until = null
   where id = p_key;
  return true;
end $$;

-- ---------------------------------------------------------------------
-- record_send_result(chave, deu_certo, falha_dura)
-- Alimenta o disjuntor: 3 falhas DURAS seguidas (bloqueio, limite do
-- Instagram) pausam os envios por 3 horas. Um sucesso zera a sequência.
-- ---------------------------------------------------------------------
create or replace function public.record_send_result(p_key text, p_ok boolean, p_hard boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  streak int;
begin
  if p_ok then
    update public.ig_send_budget set err_streak = 0 where id = p_key;
    return;
  end if;

  if p_hard then
    update public.ig_send_budget
       set err_streak = err_streak + 1
     where id = p_key
     returning err_streak into streak;

    if streak >= 3 then
      update public.ig_send_budget
         set paused_until = now() + interval '3 hours',
             err_streak = 0
       where id = p_key;
    end if;
  end if;
end $$;

-- Só a service_role (as Edge Functions) chama o freio
revoke all on function public.take_send_slot(text) from public, anon, authenticated;
revoke all on function public.record_send_result(text, boolean, boolean) from public, anon, authenticated;
grant execute on function public.take_send_slot(text) to service_role;
grant execute on function public.record_send_result(text, boolean, boolean) to service_role;

-- =====================================================================
-- PERMISSÕES: mesma regra do resto do painel (ugc_operacao)
-- =====================================================================
do $$
declare
  t text;
begin
  foreach t in array array[
    'ig_automations','ig_leads','ig_deliveries','ig_send_queue','ig_send_budget',
    'ig_scheduled','ig_assets','ig_token_status','ig_bot_sends','ig_processed_events'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    if to_regprocedure('public.aplicar_politicas(text, text[], text)') is not null then
      perform public.aplicar_politicas(t, array['ugc_operacao'], 'ugc_operacao');
    else
      execute format('drop policy if exists "painel_logado" on public.%I', t);
      execute format('create policy "painel_logado" on public.%I for all to authenticated using (true) with check (true)', t);
    end if;
  end loop;
end $$;
