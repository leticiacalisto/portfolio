-- =====================================================================
-- LEADS CREATORS (rodar UMA VEZ no SQL Editor do Supabase; seguro rodar
-- de novo). Quem quer o prompt do GLUP (leticiacalisto.com/glup) deixa
-- nome, WhatsApp e e-mail. O visitante só GRAVA: não lê nada da tabela.
-- No painel: Criação de Conteúdo → Leads Creators.
-- =====================================================================

create table if not exists leads_creators (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  whatsapp text not null,
  email text not null,
  origem text not null default 'glup',          -- de qual página veio (glup, outros materiais no futuro)
  utm jsonb not null default '{}'::jsonb,        -- utm_source, utm_campaign... do link, quando houver
  consentimento boolean not null default true,   -- aceitou receber contato
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_leads_creators_criado on leads_creators(created_at desc);

alter table leads_creators enable row level security;

-- Visitante do site: só pode cadastrar, com campos de tamanho razoável
drop policy if exists "visitante cadastra lead creator" on leads_creators;
create policy "visitante cadastra lead creator"
  on leads_creators for insert to anon
  with check (
    length(nome) between 2 and 120
    and length(whatsapp) between 8 and 30
    and length(email) between 5 and 160
    and position('@' in email) > 1
    and length(origem) <= 40
    and observacoes is null
  );

-- Painel: mesmas permissões das outras tabelas (só quem tem 'ugc_operacao')
do $$
begin
  if to_regprocedure('public.aplicar_politicas(text, text[], text)') is not null then
    perform public.aplicar_politicas('leads_creators', array['ugc_operacao'], 'ugc_operacao');
  else
    drop policy if exists "autenticados podem tudo em leads_creators" on leads_creators;
    create policy "autenticados podem tudo em leads_creators"
      on leads_creators for all to authenticated using (true) with check (true);
  end if;
end $$;

grant insert on leads_creators to anon;

-- Notificação no celular quando chega um lead (se as notificações já estão ativas)
do $$
begin
  if to_regprocedure('public.push_enviar(text, text, text)') is not null then
    execute $f$
      create or replace function push_lead_creator() returns trigger
      language plpgsql security definer set search_path = public as $b$
      begin
        perform push_enviar('Novo lead do GLUP', new.nome, 'lead_creator:' || new.id);
        return new;
      end;
      $b$;
    $f$;
    execute 'drop trigger if exists push_lead_creator on leads_creators';
    execute 'create trigger push_lead_creator after insert on leads_creators for each row execute function push_lead_creator()';
  end if;
end $$;
