-- =====================================================================
-- LINK DA BIO (leticiacalisto.com/bio) + aba "Link da bio" no painel
-- (Criação de Conteúdo). Rodar UMA VEZ no Supabase.
--
-- bio_links: um botão por linha. Visitante (anon) só LÊ os ativos.
-- bio_perfil: uma linha só (id = 1) com nome, frase e foto do topo.
-- Cliques e visitas: contadores somados pelas funções bio_clique e
-- bio_visita (o visitante não consegue editar nada, só somar 1).
-- Quem edita: a mesma regra da tabela afiliados (copiada de lá, para
-- os e-mails não entrarem neste repositório).
-- =====================================================================

create table if not exists bio_links (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  subtitulo text,
  url text not null,
  icone text not null default 'link',      -- portfolio | whatsapp | curso | instagram | tiktok | youtube | email | cupom | loja | link
  estilo text not null default 'botao',    -- destaque | botao | icone (bolinha na fileira de redes do topo)
  secao text,                              -- título do grupo (ex.: "Cursos que eu indico"); vazio = sem título
  ordem int not null default 0,
  ativo boolean not null default true,
  cliques int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bio_perfil (
  id int primary key default 1 check (id = 1),
  nome text,
  frase text,
  foto_url text,
  visitas int not null default 0,
  updated_at timestamptz not null default now()
);
insert into bio_perfil (id, nome, frase) values
  (1, 'Letícia Calisto', 'UGC Creator. Eu faço vídeos que vendem pra marcas e ensino você a fazer também.')
on conflict (id) do nothing;

alter table bio_links enable row level security;
alter table bio_perfil enable row level security;

drop policy if exists "publico le links ativos" on bio_links;
create policy "publico le links ativos" on bio_links for select to anon using (ativo);
drop policy if exists "publico le perfil da bio" on bio_perfil;
create policy "publico le perfil da bio" on bio_perfil for select to anon using (true);

do $$
declare q text;
begin
  select qual into q from pg_policies where schemaname = 'public' and tablename = 'afiliados' and policyname = 'dono_total';
  if q is null then q := 'true'; end if;
  execute 'drop policy if exists dono_total on bio_links';
  execute format('create policy dono_total on bio_links for all to authenticated using (%s) with check (%s)', q, q);
  execute 'drop policy if exists dono_total on bio_perfil';
  execute format('create policy dono_total on bio_perfil for all to authenticated using (%s) with check (%s)', q, q);
end $$;

create or replace function public.bio_clique(p_id uuid)
returns void language sql security definer set search_path = public as $$
  update bio_links set cliques = cliques + 1 where id = p_id and ativo;
$$;
create or replace function public.bio_visita()
returns void language sql security definer set search_path = public as $$
  update bio_perfil set visitas = visitas + 1 where id = 1;
$$;
grant execute on function public.bio_clique(uuid) to anon, authenticated;
grant execute on function public.bio_visita() to anon, authenticated;

-- Links iniciais (só se a tabela estiver vazia)
insert into bio_links (titulo, subtitulo, url, icone, estilo, secao, ordem)
select * from (values
  ('Meu portfólio de UGC', 'Os vídeos que eu fiz pra marcas', 'https://leticiacalisto.com', 'portfolio', 'destaque', null, 10),
  ('Fala comigo no WhatsApp', 'Pra parcerias e orçamentos', 'https://wa.me/5548984666886?text=' || 'Oi%2C%20Let%C3%ADcia!%20Vim%20pelo%20link%20da%20bio.', 'whatsapp', 'botao', 'Trabalhe comigo', 20),
  ('TikTok', null, 'https://www.tiktok.com/@byleticiacalisto', 'tiktok', 'icone', null, 90),
  ('YouTube', null, 'https://www.youtube.com/@leticiaacalisto', 'youtube', 'icone', null, 91)
) as v(titulo, subtitulo, url, icone, estilo, secao, ordem)
where not exists (select 1 from bio_links);
