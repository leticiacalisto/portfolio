-- =====================================================================
-- INSTAGRAM: HISTÓRICO PRA ESTRATÉGIA (aba Instagram > Visão geral, Séries, Posts)
-- Rodar UMA VEZ no SQL Editor do Supabase. Pode rodar de novo sem problema.
--
-- ig_conta_diaria  um dia por linha: seguidores no fim do dia, quem entrou,
--                  quem saiu, alcance (seguidores x não seguidores) etc.
--                  A Meta só guarda ~30 dias; aqui o histórico fica pra sempre.
-- ig_posts         um post por linha, com os números e a SÉRIE da linha
--                  editorial (etiqueta). serie_auto = false quando você
--                  escolheu a série na mão (o robô não mexe mais).
-- Quem enche as duas é a Edge Function ig-coleta (pg_cron todo dia cedo
-- e o botão "Atualizar agora" da aba).
-- =====================================================================

create table if not exists public.ig_conta_diaria (
  dia              date primary key,
  seguidores       int,           -- no fim do dia (hoje: agora)
  entraram         int,           -- começaram a seguir
  sairam           int,           -- deixaram de seguir
  alcance          int,
  alcance_seg      int,           -- alcance entre quem já segue
  alcance_nao_seg  int,           -- alcance entre quem não segue
  views            int,
  contas_engajadas int,
  interacoes       int,
  visitas_perfil   int,
  toques_link      int,
  atualizado       timestamptz not null default now()
);

create table if not exists public.ig_posts (
  media_id        text primary key,
  publicado_em    timestamptz,
  formato         text,            -- reel / carrossel / foto
  legenda         text,
  link            text,
  miniatura       text,
  alcance         int,
  views           int,
  curtidas        int,
  comentarios     int,
  salvos          int,
  compartilhamentos int,
  interacoes      int,
  seguidores_ganhos int,           -- só a Meta informa em foto e carrossel
  visitas_perfil  int,             -- idem
  tempo_medio_ms  int,             -- só reels
  serie           text,            -- id da etiqueta da linha editorial (ou null)
  serie_auto      boolean not null default true,
  metricas_em     timestamptz,
  atualizado      timestamptz not null default now()
);
create index if not exists idx_ig_posts_data on public.ig_posts (publicado_em desc);

-- Série escolhida no editor da Publicação (vai junto pro ig_posts quando publica)
alter table public.pub_posts add column if not exists serie text;

-- ---------- Permissões (mesma regra do resto do painel) ----------
alter table public.ig_conta_diaria enable row level security;
alter table public.ig_posts        enable row level security;
revoke all on public.ig_conta_diaria, public.ig_posts from anon;

do $$
begin
  if to_regprocedure('public.aplicar_politicas(text, text[], text)') is not null then
    perform public.aplicar_politicas('ig_conta_diaria', array['ugc_operacao'], 'ugc_operacao');
    perform public.aplicar_politicas('ig_posts',        array['ugc_operacao'], 'ugc_operacao');
  else
    drop policy if exists "painel_logado" on public.ig_conta_diaria;
    create policy "painel_logado" on public.ig_conta_diaria for all to authenticated using (true) with check (true);
    drop policy if exists "painel_logado" on public.ig_posts;
    create policy "painel_logado" on public.ig_posts for all to authenticated using (true) with check (true);
  end if;
end $$;

-- O agendamento (pg_cron chamando a ig-coleta todo dia às 6h) fica fora do
-- repositório porque leva a chave SCHED_SECRET.
