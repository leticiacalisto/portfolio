import { createClient } from "npm:@supabase/supabase-js@2";
import forge from "npm:node-forge@1.3.1";
import { abrirPfx, type CertificadoA1 } from "./certificado.ts";
import { assinarXml, digitos, lerTag, montarCancelamento, montarDps, montarIdDps } from "./nfse-xml.ts";

// =====================================================================
// NFS-e NACIONAL — emite, consulta e cancela notas de serviço direto na
// Sefin Nacional, sem API paga no meio.
//
// Publicar (verificação de JWT padrão; a função confere a dona sozinha):
//   supabase functions deploy nfse --project-ref <ref-do-painel>
//
// Segredos (Supabase > Edge Functions > Secrets):
//   NFSE_PFX_B64    certificado A1 (.pfx) em base64 (a aba Notas fiscais converte)
//   NFSE_PFX_SENHA  senha do certificado
//   NFSE_ASSINATURA opcional: "sha256" (o padrão do manual é sha1)
//   SITE_URL        opcional (padrão https://www.leticiacalisto.com)
//
// Ações (POST JSON { acao, ... }):
//   diagnostico            abre o certificado e testa a conexão com a Sefin
//   emitir    { id }       emite a nota (rascunho/erro → emitida)
//   consultar { id }       resolve nota "verificar" (falha de comunicação)
//   cancelar  { id, motivo: "1"|"2"|"9", texto }
// =====================================================================

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE = (Deno.env.get("SITE_URL") ?? "https://www.leticiacalisto.com").replace(/\/$/, "");
const ALG = Deno.env.get("NFSE_ASSINATURA") === "sha256" ? "sha256" : "sha1";

const URL_SEFIN: Record<string, string> = {
  "1": "https://sefin.nfse.gov.br/SefinNacional",
  "2": "https://sefin.producaorestrita.nfse.gov.br/SefinNacional",
};

const ORIGENS = new Set([SITE, SITE.replace("://www.", "://"), "http://localhost:5500", "http://127.0.0.1:5500"]);
function cors(req: Request) {
  const origem = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGENS.has(origem) ? origem : SITE,
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

// ------------------------------------------------------------ certificado

let certCache: CertificadoA1 | null = null;
function certificado(): CertificadoA1 {
  if (certCache) return certCache;
  const b64 = Deno.env.get("NFSE_PFX_B64");
  const senha = Deno.env.get("NFSE_PFX_SENHA");
  if (!b64 || senha === undefined) {
    throw new Error("Certificado não configurado: falta cadastrar NFSE_PFX_B64 e NFSE_PFX_SENHA nos segredos do Supabase.");
  }
  certCache = abrirPfx(forge, b64, senha);
  return certCache;
}

// ------------------------------------------------------------ HTTP com mTLS

interface Resposta { status: number; corpo: Record<string, unknown> | null; texto: string }
class ErroComunicacao extends Error {}

// deno-lint-ignore no-explicit-any
let clienteTls: any = null;
async function chamarSefin(ambiente: string, metodo: string, caminho: string, corpo?: unknown): Promise<Resposta> {
  const cert = certificado();
  const url = URL_SEFIN[ambiente] + caminho;
  const dados = corpo === undefined ? undefined : JSON.stringify(corpo);
  let status = 0, texto = "";
  try {
    // deno-lint-ignore no-explicit-any
    const D = Deno as any;
    if (typeof D.createHttpClient === "function") {
      // nomes novos (cert/key) e antigos (certChain/privateKey), conforme a versão do runtime
      clienteTls ??= D.createHttpClient({ cert: cert.certPem, key: cert.chavePem, certChain: cert.certPem, privateKey: cert.chavePem });
      const r = await fetch(url, {
        method: metodo,
        headers: { Accept: "application/json", ...(dados ? { "Content-Type": "application/json" } : {}) },
        body: dados,
        // @ts-ignore: opção do Deno
        client: clienteTls,
        signal: AbortSignal.timeout(60_000),
      });
      status = r.status;
      texto = await r.text();
    } else {
      ({ status, texto } = await viaNodeHttps(url, metodo, cert, dados));
    }
  } catch (e) {
    throw new ErroComunicacao(`Falha de comunicação com a Sefin Nacional: ${(e as Error).message}`);
  }
  let json: Record<string, unknown> | null = null;
  try { json = texto ? JSON.parse(texto) : null; } catch { /* corpo não-JSON */ }
  return { status, corpo: json, texto };
}

async function viaNodeHttps(url: string, metodo: string, cert: CertificadoA1, dados?: string): Promise<{ status: number; texto: string }> {
  const { request } = await import("node:https");
  return await new Promise((resolve, reject) => {
    const req = request(url, {
      method: metodo,
      key: cert.chavePem,
      cert: cert.certPem,
      headers: { Accept: "application/json", ...(dados ? { "Content-Type": "application/json", "Content-Length": new TextEncoder().encode(dados).length } : {}) },
      timeout: 60_000,
    }, (res) => {
      const partes: Uint8Array[] = [];
      res.on("data", (p: Uint8Array) => partes.push(p));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, texto: new TextDecoder().decode(concat(partes)) }));
    });
    req.on("timeout", () => req.destroy(new Error("tempo esgotado")));
    req.on("error", reject);
    if (dados) req.write(dados);
    req.end();
  });
}

function concat(partes: Uint8Array[]): Uint8Array {
  const total = partes.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let i = 0;
  for (const p of partes) { out.set(p, i); i += p.length; }
  return out;
}

// ------------------------------------------------------------ gzip + base64

async function gzipB64(texto: string): Promise<string> {
  const stream = new Blob([texto]).stream().pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
async function gunzipB64(b64: string): Promise<string> {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return await new Response(stream).text();
}

// ------------------------------------------------------------ respostas da Sefin

/** Lê um campo ignorando maiúsculas/minúsculas (a API mistura "Codigo"/"codigo"). */
function campo(obj: Record<string, unknown> | null, nome: string): unknown {
  if (!obj) return undefined;
  const k = Object.keys(obj).find((x) => x.toLowerCase() === nome.toLowerCase());
  return k ? obj[k] : undefined;
}
interface Mensagem { codigo?: string; descricao: string; complemento?: string }
function mensagens(valor: unknown): Mensagem[] {
  const lista = Array.isArray(valor) ? valor : valor ? [valor] : [];
  return lista.filter((m) => m && typeof m === "object").map((m) => ({
    codigo: campo(m, "codigo") as string | undefined,
    descricao: String(campo(m, "descricao") ?? campo(m, "mensagem") ?? JSON.stringify(m)),
    complemento: (campo(m, "complemento") as string | undefined) ?? undefined,
  }));
}
function erros(r: Resposta): Mensagem[] {
  const e = mensagens(campo(r.corpo, "erros") ?? campo(r.corpo, "erro"));
  return e.length ? e : [{ codigo: String(r.status), descricao: r.texto.slice(0, 500) || "Resposta vazia da Sefin Nacional" }];
}

// ------------------------------------------------------------ ações

async function config() {
  const { data, error } = await db.from("nfse_config").select("*").eq("id", 1).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Configuração da nota não encontrada (rode js/notas-fiscais-setup.sql).");
  return data;
}

async function salvar(id: string, campos: Record<string, unknown>) {
  const { error } = await db.from("notas_fiscais").update({ ...campos, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}

async function guardarAutorizada(id: string, chave: string, xml: string, alertas: Mensagem[]) {
  await salvar(id, {
    status: "emitida",
    chave_acesso: chave,
    numero_nfse: lerTag(xml, "nNFSe"),
    emitida_em: lerTag(xml, "dhProc") ?? new Date().toISOString(),
    xml_nfse: xml,
    mensagens: alertas,
  });
}

async function emitir(id: string) {
  const cfg = await config();
  const { data: nota, error } = await db.from("notas_fiscais").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!nota) return { ok: false, erro: "Nota não encontrada." };
  if (!["rascunho", "erro"].includes(nota.status)) return { ok: false, erro: `Esta nota está "${nota.status}" e não pode ser emitida de novo.` };

  const cert = certificado();
  if (cert.validoAte < new Date()) return { ok: false, erro: "O certificado digital está vencido." };
  if (cert.cnpj && digitos(cfg.cnpj) && cert.cnpj !== digitos(cfg.cnpj)) {
    return { ok: false, erro: "O CNPJ do certificado é diferente do CNPJ da configuração." };
  }

  // Mesmo número em nova tentativa (DPS rejeitada não fica registrada);
  // se mudou de ambiente, pega número novo.
  let serie = nota.serie as string | null, numero = nota.n_dps as number | null;
  if (!numero || nota.ambiente !== cfg.ambiente) {
    const { data: r, error: e2 } = await db.rpc("nfse_reservar_numero");
    if (e2) throw e2;
    const linha = Array.isArray(r) ? r[0] : r;
    serie = String(linha.serie);
    numero = Number(linha.numero);
  }

  let dps;
  try {
    dps = montarDps({
      ambiente: cfg.ambiente,
      prestador: {
        cnpj: cfg.cnpj, codMunicipio: cfg.cod_municipio, inscricaoMunicipal: cfg.inscricao_municipal,
        fone: cfg.fone, email: cfg.email, opSimpNac: cfg.op_simp_nac, regApTribSN: cfg.reg_ap_trib_sn, regEspTrib: cfg.reg_esp_trib,
      },
      tomador: { documento: nota.tomador_documento, nome: nota.tomador_nome, email: nota.tomador_email },
      servico: {
        cTribNac: cfg.c_trib_nac, cTribMun: cfg.c_trib_mun, cNBS: cfg.c_nbs,
        descricao: nota.descricao, pTotTribSN: cfg.p_tot_trib_sn,
      },
      serie: serie!, numero: numero!, valor: Number(nota.valor), competencia: nota.competencia,
    });
  } catch (e) {
    await salvar(id, { status: "erro", mensagens: [{ descricao: (e as Error).message }], serie, n_dps: numero, ambiente: cfg.ambiente });
    return { ok: false, erro: (e as Error).message };
  }

  await salvar(id, { status: "emitindo", serie, n_dps: numero, id_dps: dps.id, ambiente: cfg.ambiente, mensagens: [] });
  const assinado = assinarXml(dps.xml, dps.id, cert.assinador, ALG);

  let r: Resposta;
  try {
    r = await chamarSefin(cfg.ambiente, "POST", "/nfse", { dpsXmlGZipB64: await gzipB64(assinado) });
  } catch (e) {
    // não dá pra saber se a Sefin processou: fica "verificar" e o botão Consultar resolve
    await salvar(id, { status: "verificar", mensagens: [{ descricao: (e as Error).message }] });
    return { ok: false, erro: "A Sefin não respondeu. A nota ficou como \"verificar\": use Consultar daqui a pouco." };
  }
  if (r.status >= 500) {
    await salvar(id, { status: "verificar", mensagens: erros(r) });
    return { ok: false, erro: `A Sefin respondeu com erro ${r.status}. Use Consultar daqui a pouco.` };
  }
  const chave = campo(r.corpo, "chaveAcesso") as string | undefined;
  const xmlB64 = campo(r.corpo, "nfseXmlGZipB64") as string | undefined;
  if (r.status < 300 && chave && xmlB64) {
    await guardarAutorizada(id, chave, await gunzipB64(xmlB64), mensagens(campo(r.corpo, "alertas")));
    return { ok: true, chave };
  }
  const msgs = erros(r);
  await salvar(id, { status: "erro", mensagens: msgs });
  return { ok: false, erro: "A Sefin recusou a nota.", mensagens: msgs };
}

async function consultar(id: string) {
  const { data: nota } = await db.from("notas_fiscais").select("*").eq("id", id).maybeSingle();
  if (!nota) return { ok: false, erro: "Nota não encontrada." };
  const cfg = await config();
  const ambiente = nota.ambiente ?? cfg.ambiente;
  const idDps = nota.id_dps ?? (nota.n_dps ? montarIdDps(cfg.cod_municipio, cfg.cnpj, nota.serie, nota.n_dps) : null);
  if (!idDps) return { ok: false, erro: "Esta nota ainda não foi enviada." };
  const r1 = await chamarSefin(ambiente, "GET", `/dps/${idDps.replace(/^DPS/, "")}`);
  const chave = campo(r1.corpo, "chaveAcesso") as string | undefined;
  if (!chave) {
    if (r1.status === 404 || r1.status < 500) {
      await salvar(id, { status: "erro", mensagens: [{ descricao: "A Sefin não registrou esta nota. Pode emitir de novo." }] });
      return { ok: true, situacao: "nao_registrada" };
    }
    return { ok: false, erro: `A Sefin respondeu ${r1.status}. Tente mais tarde.` };
  }
  const r2 = await chamarSefin(ambiente, "GET", `/nfse/${chave}`);
  const xmlB64 = campo(r2.corpo, "nfseXmlGZipB64") as string | undefined;
  if (!xmlB64) return { ok: false, erro: "Achei a chave, mas não consegui baixar a nota. Tente mais tarde." };
  await guardarAutorizada(id, chave, await gunzipB64(xmlB64), []);
  return { ok: true, situacao: "emitida", chave };
}

async function cancelar(id: string, motivo: string, texto: string) {
  const { data: nota } = await db.from("notas_fiscais").select("*").eq("id", id).maybeSingle();
  if (!nota) return { ok: false, erro: "Nota não encontrada." };
  if (nota.status !== "emitida" || !nota.chave_acesso) return { ok: false, erro: "Só dá pra cancelar nota emitida." };
  const cfg = await config();
  const ambiente = nota.ambiente ?? cfg.ambiente;
  const ev = montarCancelamento({ ambiente, cnpjAutor: cfg.cnpj, chave: nota.chave_acesso, motivo: motivo as "1" | "2" | "9", texto });
  const assinado = assinarXml(ev.xml, ev.id, certificado().assinador, ALG);
  const r = await chamarSefin(ambiente, "POST", `/nfse/${nota.chave_acesso}/eventos`, {
    pedidoRegistroEventoXmlGZipB64: await gzipB64(assinado),
  });
  const xmlB64 = campo(r.corpo, "eventoXmlGZipB64") as string | undefined;
  if (r.status < 300 && xmlB64) {
    await salvar(id, { status: "cancelada", cancelada_em: new Date().toISOString(), motivo_cancelamento: texto, xml_evento: await gunzipB64(xmlB64) });
    return { ok: true };
  }
  const msgs = erros(r);
  await salvar(id, { mensagens: msgs });
  return { ok: false, erro: "A Sefin recusou o cancelamento.", mensagens: msgs };
}

async function diagnostico() {
  const cfg = await config();
  const c = certificado();
  // DPS que não existe: se o mTLS funciona, a Sefin responde 404 (e não erro de conexão/403)
  let conexao: string;
  try {
    const r = await chamarSefin(cfg.ambiente, "GET", `/dps/${montarIdDps(cfg.cod_municipio, cfg.cnpj || c.cnpj || "0", cfg.serie, 999999999999999).slice(3)}`);
    conexao = r.status === 404 || r.status === 200 ? "ok" : r.status === 401 || r.status === 403 ? `recusada (HTTP ${r.status})` : `HTTP ${r.status}`;
  } catch (e) {
    conexao = (e as Error).message;
  }
  return {
    ok: true,
    titular: c.titular,
    cnpj_certificado: c.cnpj,
    valido_ate: c.validoAte.toISOString(),
    cnpj_confere: !cfg.cnpj || !c.cnpj || digitos(cfg.cnpj) === c.cnpj,
    ambiente: cfg.ambiente,
    conexao,
  };
}

// ------------------------------------------------------------ entrada

Deno.serve(async (req) => {
  const h = cors(req);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...h, "content-type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  if (req.method !== "POST") return json({ erro: "método não permitido" }, 405);

  // só a dona do painel (perfis.papel = 'dono') emite e cancela notas
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: quem } = jwt ? await db.auth.getUser(jwt) : { data: null };
  if (!quem?.user) return json({ erro: "não autorizado" }, 401);
  const { data: eu } = await db.from("perfis").select("papel, ativo").eq("user_id", quem.user.id).maybeSingle();
  if (!eu || !eu.ativo || eu.papel !== "dono") return json({ erro: "só a administradora emite notas" }, 403);

  const b = await req.json().catch(() => null);
  if (!b || typeof b.acao !== "string") return json({ erro: "pedido inválido" }, 400);
  try {
    if (b.acao === "diagnostico") return json(await diagnostico());
    if (typeof b.id !== "string") return json({ erro: "falta o id da nota" }, 400);
    if (b.acao === "emitir") return json(await emitir(b.id));
    if (b.acao === "consultar") return json(await consultar(b.id));
    if (b.acao === "cancelar") return json(await cancelar(b.id, String(b.motivo ?? ""), String(b.texto ?? "")));
    return json({ erro: "ação desconhecida" }, 400);
  } catch (e) {
    const msg = (e as Error).message ?? String(e);
    return json({ ok: false, erro: msg }, e instanceof ErroComunicacao ? 502 : 500);
  }
});
