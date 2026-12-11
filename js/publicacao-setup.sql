-- =====================================================================
-- PUBLICAÇÃO AUTOMÁTICA (aba Publicação, em Criação de Conteúdo).
-- Rodar UMA VEZ no SQL Editor do Supabase. Pode rodar de novo sem problema.
--
-- pub_posts   a fila: o que publicar, onde (ig / yt / tk), quando, e o
--             resultado em cada rede. Quem publica é a Edge Function
--             pub-publicar, chamada pelo pg_cron a cada minuto.
-- pub_contas  as chaves do YouTube e do TikTok (tokens). NINGUÉM do painel
--             lê esta tabela: só as Edge Functions, com a service_role.
-- pub_oauth   estado temporário do "Conectar conta" (proteção do login).
-- bucket publicacoes: os vídeos e fotos que vão ser publicados. É público
--             porque a Meta e o TikTok precisam buscar o arquivo por link;
--             os nomes são sorteados e os arquivos saem 7 dias depois de
--             publicados.
-- =====================================================================

create table if not exists public.pub_posts (
  id             uuid primary key default gen_random_uuid(),
  titulo_interno text,                                  -- só pra você se achar na fila
  redes          text[] not null default '{}',          -- ig, yt, tk
  formato        text not null default 'reel' check (formato in ('reel', 'feed', 'carrossel', 'story')),
  legenda        text not null default '',
  yt_titulo      text,                                  -- título do YouTube (até 100)
  opcoes         jsonb not null default '{}'::jsonb,    -- ig_feed, ig_collab, yt_privacidade, tk_modo, tk_privacidade
  midias         jsonb not null default '[]'::jsonb,    -- [{ path, url, tipo: video|image, tamanho }]
  capa_url       text,                                  -- capa do Reel (opcional)
  agendado_para  timestamptz,
  status         text not null default 'rascunho' check (status in ('rascunho', 'agendado', 'publicando', 'publicado', 'parcial', 'erro')),
  resultado      jsonb not null default '{}'::jsonb,    -- { ig: { status, link, erro, ... }, yt: {...}, tk: {...} }
  publicado_em   timestamptz,
  midias_limpas  boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists idx_pub_posts_fila on public.pub_posts (status, agendado_para);

drop trigger if exists trg_touch_pub_posts on public.pub_posts;
create trigger trg_touch_pub_posts before update on public.pub_posts
for each row execute function public.touch_updated_at();

create table if not exists public.pub_contas (
  rede             text primary key check (rede in ('yt', 'tk')),
  conta_nome       text,
  conta_id         text,
  access_token     text,
  refresh_token    text,
  expira_em        timestamptz,     -- validade do access_token
  refresh_expira_em timestamptz,    -- validade do refresh_token (TikTok: ~1 ano)
  atualizado_em    timestamptz not null default now()
);

create table if not exists public.pub_oauth (
  estado     text primary key,
  rede       text not null,
  criado_em  timestamptz not null default now()
);

-- ---------- Permissões ----------
alter table public.pub_posts  enable row level security;
alter table public.pub_contas enable row level security;
alter table public.pub_oauth  enable row level security;
revoke all on public.pub_posts, public.pub_contas, public.pub_oauth from anon;
-- Tokens e estados: nenhum acesso pelo painel (sem política = ninguém, só a service_role)
revoke all on public.pub_contas, public.pub_oauth from authenticated;

do $$
begin
  if to_regprocedure('public.aplicar_politicas(text, text[], text)') is not null then
    perform public.aplicar_politicas('pub_posts', array['ugc_operacao'], 'ugc_operacao');
  else
    drop policy if exists "painel_logado" on public.pub_posts;
    create policy "painel_logado" on public.pub_posts for all to authenticated using (true) with check (true);
  end if;
end $$;

-- ---------- Bucket dos arquivos ----------
insert into storage.buckets (id, name, public, allowed_mime_types)
values ('publicacoes', 'publicacoes', true, array['video/mp4', 'video/quicktime', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "subir arquivos de publicacao" on storage.objects;
drop policy if exists "trocar arquivos de publicacao" on storage.objects;
drop policy if exists "apagar arquivos de publicacao" on storage.objects;
create policy "subir arquivos de publicacao" on storage.objects for insert to authenticated
  with check (bucket_id = 'publicacoes' and (select public.pode('ugc_operacao', 'escrever')));
create policy "trocar arquivos de publicacao" on storage.objects for update to authenticated
  using (bucket_id = 'publicacoes' and (select public.pode('ugc_operacao', 'escrever')));
create policy "apagar arquivos de publicacao" on storage.objects for delete to authenticated
  using (bucket_id = 'publicacoes' and (select public.pode('ugc_operacao', 'escrever')));
