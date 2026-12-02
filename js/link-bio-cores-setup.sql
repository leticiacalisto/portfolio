-- LINK DA BIO: cores escolhidas no painel (aba Link da bio > Cores).
-- Um JSON em bio_perfil.cores, ex.: {"pagina":"#4A3226","destaque":"#E4A2A8",
-- "botao":"#FAF5EC","categoria":"#EFE3C6","capa":"#f3eee9"}. Vazio = cores padrão.
alter table bio_perfil add column if not exists cores jsonb;
