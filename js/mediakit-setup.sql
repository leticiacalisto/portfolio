-- =====================================================================
-- MEDIA KIT PÚBLICO (leticiacalisto.com/MediaKit)
-- Uma função só, que a página pública chama sem login. Ela lê as tabelas
-- que as coletas diárias já enchem (ig-coleta, tk-coleta, yt-coleta) e
-- devolve SÓ números agregados: nada de comentários, DMs, leads, posts
-- de teste ou vídeos não listados (entregas de marca).
-- As tabelas continuam fechadas pro público; só esta função é liberada.
-- =====================================================================

create or replace function public.mediakit_dados()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
with
ig_hoje as (select * from ig_conta_diaria order by dia desc limit 1),
ig_antes as (
  select seguidores from ig_conta_diaria
  where dia <= current_date - 30 and seguidores is not null
  order by dia desc limit 1
),
ig_30 as (
  select sum(alcance) alcance, sum(views) views, sum(interacoes) interacoes,
         sum(contas_engajadas) engajadas, sum(visitas_perfil) visitas,
         count(*) dias, min(dia) desde
  from ig_conta_diaria where dia > current_date - 30
),
ig_p as (
  select * from ig_posts
  where not teste and publicado_em > now() - interval '90 days'
),
ig_med as (
  select count(*) posts,
         round(avg(views) filter (where formato = 'reel'))  media_views_reel,
         round(avg(alcance)) media_alcance,
         round(avg(interacoes)) media_interacoes,
         round(avg(salvos + compartilhamentos)) media_salvos_compart,
         case when sum(alcance) > 0
              then round(100.0 * sum(interacoes) / sum(alcance), 1) end taxa
  from ig_p
),
ig_top as (
  select coalesce(jsonb_agg(jsonb_build_object(
           'link', link, 'imagem', miniatura, 'formato', formato,
           'views', views, 'alcance', alcance, 'interacoes', interacoes,
           'data', publicado_em) order by views desc nulls last), '[]'::jsonb) lista
  from (select * from ig_posts where not teste and link is not null
        and publicado_em > now() - interval '180 days'
        order by views desc nulls last limit 4) t
),
tk_hoje as (select * from tk_conta_diaria order by dia desc limit 1),
tk_antes as (
  select seguidores from tk_conta_diaria
  where dia <= current_date - 30 and seguidores is not null
  order by dia desc limit 1
),
tk_med as (
  select count(*) videos,
         round(avg(views)) media_views,
         sum(views) views,
         case when sum(views) > 0
              then round(100.0 * sum(coalesce(curtidas,0) + coalesce(comentarios,0)
                         + coalesce(compartilhamentos,0)) / sum(views), 1) end taxa
  from tk_videos where publicado_em > now() - interval '90 days'
),
tk_top as (
  select coalesce(jsonb_agg(jsonb_build_object(
           'link', link, 'imagem', capa, 'views', views, 'curtidas', curtidas,
           'data', publicado_em) order by views desc nulls last), '[]'::jsonb) lista
  from (select * from tk_videos where link is not null
        order by views desc nulls last limit 4) t
),
yt_hoje as (select * from yt_conta_diaria order by dia desc limit 1),
yt_30 as (
  select sum(views) views, sum(minutos) minutos, sum(inscritos_ganhos) ganhos
  from yt_analytics_dia where dia > current_date - 30
),
yt_med as (
  select count(*) videos, round(avg(views)) media_views,
         case when sum(views) > 0
              then round(100.0 * sum(coalesce(curtidas,0) + coalesce(comentarios,0)) / sum(views), 1) end taxa
  from yt_videos where privacidade = 'public'
),
yt_top as (
  select coalesce(jsonb_agg(jsonb_build_object(
           'link', link, 'imagem', capa, 'titulo', titulo, 'views', views,
           'data', publicado_em) order by views desc nulls last), '[]'::jsonb) lista
  from (select * from yt_videos where privacidade = 'public' and link is not null
        order by views desc nulls last limit 4) t
)
select jsonb_build_object(
  'atualizado', greatest(
     (select atualizado from ig_hoje), (select atualizado from tk_hoje), (select atualizado from yt_hoje)),
  'instagram', jsonb_build_object(
     'seguidores',       (select seguidores from ig_hoje),
     'seguidores_antes', (select seguidores from ig_antes),
     'alcance_30d',      (select alcance from ig_30),
     'views_30d',        (select views from ig_30),
     'interacoes_30d',   (select interacoes from ig_30),
     'engajadas_30d',    (select engajadas from ig_30),
     'visitas_30d',      (select visitas from ig_30),
     'dias_30d',         (select dias from ig_30),
     'posts_90d',        (select posts from ig_med),
     'media_views_reel', (select media_views_reel from ig_med),
     'media_alcance',    (select media_alcance from ig_med),
     'media_interacoes', (select media_interacoes from ig_med),
     'media_salvos_compart', (select media_salvos_compart from ig_med),
     'taxa_engajamento', (select taxa from ig_med),
     'genero',  (select dados->'valores' from ig_publico where chave = 'seg_gender'),
     'idade',   (select dados->'valores' from ig_publico where chave = 'seg_age'),
     'paises',  (select dados->'valores' from ig_publico where chave = 'seg_country'),
     'cidades', (select dados->'valores' from ig_publico where chave = 'seg_city'),
     'top',     (select lista from ig_top)
  ),
  'tiktok', jsonb_build_object(
     'seguidores',       (select seguidores from tk_hoje),
     'seguidores_antes', (select seguidores from tk_antes),
     'curtidas',         (select curtidas from tk_hoje),
     'views_total',      (select views_total from tk_hoje),
     'videos',           (select videos from tk_hoje),
     'videos_90d',       (select videos from tk_med),
     'views_90d',        (select views from tk_med),
     'media_views',      (select media_views from tk_med),
     'taxa_engajamento', (select taxa from tk_med),
     'top',              (select lista from tk_top)
  ),
  'youtube', jsonb_build_object(
     'inscritos',        (select seguidores from yt_hoje),
     'views_total',      (select views_total from yt_hoje),
     'videos',           (select videos from yt_med),
     'views_30d',        (select views from yt_30),
     'minutos_30d',      (select minutos from yt_30),
     'inscritos_30d',    (select ganhos from yt_30),
     'media_views',      (select media_views from yt_med),
     'taxa_engajamento', (select taxa from yt_med),
     'idade_genero',     (select dados from yt_publico where chave = 'idade_genero'),
     'top',              (select lista from yt_top)
  )
);
$$;

revoke all on function public.mediakit_dados() from public;
grant execute on function public.mediakit_dados() to anon, authenticated;
