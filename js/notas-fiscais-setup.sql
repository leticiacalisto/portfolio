-- =====================================================================
-- NOTAS FISCAIS DE SERVIÇO (NFS-e Nacional) — aba Finanças > Notas fiscais
-- Rodar UMA VEZ no SQL Editor do Supabase (seguro rodar de novo).
--
-- nfse_config: dados fixos da empresa para a nota (uma linha só).
-- notas_fiscais: cada nota (rascunho → emitida / erro / cancelada).
-- A emissão em si é feita pela função "nfse" (supabase/functions/nfse),
-- que guarda o certificado A1 como segredo e fala direto com a Sefin
-- Nacional. O navegador nunca vê o certificado.
-- =====================================================================

create table if not exists nfse_config (
  id int primary key default 1 check (id = 1),
  ambiente text not null default '2' check (ambiente in ('1', '2')), -- 2 = produção restrita (teste), 1 = produção
  cnpj text,
  inscricao_municipal text,
  cod_municipio text not null default '4205407',        -- Florianópolis (IBGE)
  op_simp_nac text not null default '3' check (op_simp_nac in ('1', '2', '3')), -- 3 = ME/EPP no Simples
  reg_ap_trib_sn text not null default '1',
  reg_esp_trib text not null default '0',
  c_trib_nac text,                                      -- código de tributação nacional (6 dígitos)
  c_trib_mun text,
  c_nbs text,
  p_tot_trib_sn numeric(5,2),                           -- % aproximado dos tributos (Simples)
  descricao_padrao text,
  email text,
  fone text,
  serie text not null default '1',
  proximo_numero bigint not null default 1,             -- próximo nDPS
  updated_at timestamptz not null default now()
);
insert into nfse_config (id) values (1) on conflict (id) do nothing;

create table if not exists notas_fiscais (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid references contratos(id) on delete set null,
  receita_id uuid references financas_receitas(id) on delete set null,
  tomador_documento text,
  tomador_nome text,
  tomador_email text,
  descricao text,
  valor numeric(12,2),
  competencia date not null default (now() at time zone 'America/Sao_Paulo')::date,
  status text not null default 'rascunho'
    check (status in ('rascunho', 'emitindo', 'emitida', 'erro', 'verificar', 'cancelada', 'externa')),
  ambiente text,
  serie text,
  n_dps bigint,
  id_dps text,
  chave_acesso text,
  numero_nfse text,
  emitida_em timestamptz,
  xml_nfse text,
  mensagens jsonb not null default '[]'::jsonb,         -- erros/alertas da Sefin
  cancelada_em timestamptz,
  motivo_cancelamento text,
  xml_evento text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notas_fiscais_contrato on notas_fiscais(contrato_id);
create index if not exists idx_notas_fiscais_status on notas_fiscais(status);
create unique index if not exists idx_notas_fiscais_id_dps on notas_fiscais(id_dps) where id_dps is not null;

-- Reserva o próximo número da DPS sem repetir (só a função de emissão chama).
create or replace function nfse_reservar_numero()
returns table (serie text, numero bigint)
language sql
security definer
set search_path = public
as $$
  update nfse_config
     set proximo_numero = proximo_numero + 1, updated_at = now()
   where id = 1
  returning serie, proximo_numero - 1;
$$;
revoke all on function nfse_reservar_numero() from public, anon, authenticated;

alter table nfse_config enable row level security;
alter table notas_fiscais enable row level security;

-- Permissões: mesmo recurso das finanças (contador lê; só quem edita finanças altera).
do $$
begin
  if to_regprocedure('public.aplicar_politicas(text, text[], text)') is not null then
    perform public.aplicar_politicas('nfse_config', array['ugc_financas'], 'ugc_financas');
    perform public.aplicar_politicas('notas_fiscais', array['ugc_financas'], 'ugc_financas');
  else
    drop policy if exists "autenticados podem tudo em nfse_config" on nfse_config;
    create policy "autenticados podem tudo em nfse_config" on nfse_config for all to authenticated using (true) with check (true);
    drop policy if exists "autenticados podem tudo em notas_fiscais" on notas_fiscais;
    create policy "autenticados podem tudo em notas_fiscais" on notas_fiscais for all to authenticated using (true) with check (true);
  end if;
end $$;
