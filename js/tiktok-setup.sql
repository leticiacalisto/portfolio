-- =====================================================================
-- TIKTOK: HISTÓRICO PRA ABA TikTok (Visão geral, Séries, Vídeos)
-- Rodar UMA VEZ no SQL Editor do Supabase. Pode rodar de novo sem problema.
--
-- tk_conta_diaria  um dia por linha: o retrato dos números do perfil
--                  (a API do TikTok só dá o total de agora, então o
--                  crescimento sai da diferença entre um dia e outro).
-- tk_videos        um vídeo por linha, com os números e a SÉRIE da linha
--                  editorial. serie_auto = false quando você escolheu na mão.
-- Quem enche: Edge Function tk-coleta (pg_cron todo dia cedo e o botão
-- "Atualizar agora" da aba).
-- =====================================================================

create table if not exists public.tk_conta_diaria (
  dia          date primary key,
  seguidores   int,
  seguindo     int,
  curtidas     bigint,          -- curtidas somadas do perfil
  videos       int,
  views_total  bigint,          -- soma das visualizações dos vídeos listados
  atualizado   timestamptz not null default now()
);

create table if not exists public.tk_videos (
  video_id          text primary key,
  publicado_em      timestamptz,
  legenda           text,
  titulo            text,
  link              text,
  capa              text,
  duracao           int,        -- segundos
  views             bigint,
  curtidas          int,
  comentarios       int,
  compartilhamentos int,
  serie             text,
  serie_auto        boolean not null default true,
  metricas_em       timestamptz
);
create index if not exists tk_videos_publicado_idx on public.tk_videos (publicado_em desc);

alter table public.tk_conta_diaria enable row level security;
alter table public.tk_videos enable row level security;

do $$
begin
  if to_regprocedure('public.aplicar_politicas(text, text[], text)') is not null then
    perform public.aplicar_politicas('tk_conta_diaria', array['ugc_operacao'], 'ugc_operacao');
    perform public.aplicar_politicas('tk_videos',       array['ugc_operacao'], 'ugc_operacao');
  end if;
end $$;
