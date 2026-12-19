// =====================================================================
// NFS-e NACIONAL — montagem e assinatura dos XMLs (sem dependências).
//
// Leiaute v1.02 da DPS e do pedido de evento (esquemas oficiais de
// 08/12/2026, gov.br/nfse). A Sefin recusa o leiaute 1.01 (erro E1235).
//
// O XML sai compacto, em UTF-8, sem prefixos e sempre com tag de abertura
// e fechamento (nunca <tag/>). Assim o texto que montamos já é a forma
// canônica (C14N 1.0) do elemento assinado, e dá pra calcular o digest sem
// biblioteca de XML.
//
// Assinatura (padrão do Manual Integrado do Sistema Nacional NFS-e):
// enveloped, <Signature> sem prefixo logo depois de infDPS/infPedReg,
// Reference URI="#Id", transformações enveloped-signature + C14N 1.0,
// RSA-SHA1 / SHA-1, KeyInfo só com o certificado do titular.
// =====================================================================

export const NS_NFSE = "http://www.sped.fazenda.gov.br/nfse";
export const NS_DS = "http://www.w3.org/2000/09/xmldsig#";
export const VERSAO_LEIAUTE = "1.02";
export const VERSAO_APLICATIVO = "painel-lc/1.0"; // até 20 caracteres
const C14N = "http://www.w3.org/TR/2001/REC-xml-c14n-20010315";
const ENVELOPED = "http://www.w3.org/2000/09/xmldsig#enveloped-signature";
const ALGORITMOS = {
  sha1: { assinatura: "http://www.w3.org/2000/09/xmldsig#rsa-sha1", digest: "http://www.w3.org/2000/09/xmldsig#sha1" },
  sha256: { assinatura: "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256", digest: "http://www.w3.org/2001/04/xmlenc#sha256" },
} as const;
export type Algoritmo = keyof typeof ALGORITMOS;

export const CODIGO_CANCELAMENTO = "101101";

// ------------------------------------------------------------ texto

/** Só dígitos. */
export const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");

/**
 * Limpa texto para o tipo TSString (U+0020 a U+00FF): troca travessões, aspas
 * curvas e emojis, junta espaços. Com multilinha, mantém as quebras (\n).
 */
export function limparTexto(texto: unknown, multilinha = false): string {
  let t = String(texto ?? "").normalize("NFC")
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "-")
    .replace(/\u00A0/g, " ")
    .replace(/\r\n?/g, "\n");
  // tudo fora do Latin-1 (emoji etc.) sai
  t = [...t].filter((c) => c === "\n" || (c.codePointAt(0)! >= 0x20 && c.codePointAt(0)! <= 0xff)).join("");
  if (multilinha) {
    t = t.split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  } else {
    t = t.replace(/\s+/g, " ").trim();
  }
  return t;
}

/** Escapa texto de elemento como o C14N faz (&, <, >). */
function esc(t: string): string {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
/** Escapa valor de atributo como o C14N faz. */
function escAttr(t: string): string {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;")
    .replace(/\t/g, "&#x9;").replace(/\n/g, "&#xA;");
}

/** <nome>valor</nome>; vazio/nulo não gera nada. */
export function tag(nome: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "";
  return `<${nome}>${esc(String(valor))}</${nome}>`;
}
/** Grupo com filhos; se todos vierem vazios, o grupo não sai. */
export function grupo(nome: string, ...filhos: string[]): string {
  const dentro = filhos.join("");
  return dentro ? `<${nome}>${dentro}</${nome}>` : "";
}

/** 1500 → "1500.00" */
export function dec2(v: number | string): string {
  const n = Math.round(Number(v) * 100) / 100;
  if (!Number.isFinite(n) || n < 0) throw new Error(`Valor inválido: ${v}`);
  return n.toFixed(2);
}

/** AAAA-MM-DDThh:mm:ss-03:00 (horário de Brasília, sem frações). */
export function dataHoraBrasilia(d: Date): string {
  const b = new Date(d.getTime() - 3 * 3600_000);
  return b.toISOString().slice(0, 19) + "-03:00";
}
export function dataBrasilia(d: Date): string {
  return dataHoraBrasilia(d).slice(0, 10);
}

// ------------------------------------------------------------ DPS

export interface Prestador {
  cnpj: string;
  codMunicipio: string;        // IBGE, 7 dígitos (Florianópolis = 4205407)
  inscricaoMunicipal?: string | null;
  fone?: string | null;
  email?: string | null;
  opSimpNac: "1" | "2" | "3";  // 1 não optante, 2 MEI, 3 ME/EPP
  regApTribSN?: "1" | "2" | "3" | null; // só para opSimpNac = 3
  regEspTrib: string;          // 0 = nenhum
}

export interface Tomador {
  documento: string;           // CNPJ (14) ou CPF (11)
  nome: string;
  email?: string | null;
  fone?: string | null;
}

export interface Servico {
  cTribNac: string;            // código de tributação nacional (6 dígitos)
  cTribMun?: string | null;
  cNBS?: string | null;
  descricao: string;
  infoComplementar?: string | null;
  pTotTribSN?: number | string | null; // % aproximado dos tributos no Simples (Lei 12.741)
}

export interface DadosDps {
  ambiente: "1" | "2";         // 1 produção, 2 produção restrita (teste)
  prestador: Prestador;
  tomador: Tomador;
  servico: Servico;
  serie: string | number;      // 1 a 49999 (aplicativo próprio)
  numero: number;              // nDPS, sequencial por série
  valor: number;
  competencia: string;         // AAAA-MM-DD
  emitidaEm?: Date;
}

/** "DPS" + município (7) + tipo (1 CPF / 2 CNPJ) + inscrição (14) + série (5) + número (15). */
export function montarIdDps(codMunicipio: string, documento: string, serie: string | number, numero: number): string {
  const doc = digitos(documento);
  const tipo = doc.length === 11 ? "1" : "2";
  return `DPS${digitos(codMunicipio)}${tipo}${doc.padStart(14, "0")}${String(serie).padStart(5, "0")}${String(numero).padStart(15, "0")}`;
}

function documentoXml(doc: string): string {
  const d = digitos(doc);
  if (d.length === 14) return tag("CNPJ", d);
  if (d.length === 11) return tag("CPF", d);
  throw new Error("Documento do tomador precisa ser CNPJ (14 dígitos) ou CPF (11).");
}

function telefone(v?: string | null) {
  const d = digitos(v);
  return d.length >= 6 && d.length <= 20 ? d : "";
}

/** Confere o que dá pra conferir antes de mandar (a Sefin confere o resto). */
export function validarDps(d: DadosDps): string[] {
  const erros: string[] = [];
  const p = d.prestador;
  if (digitos(p.cnpj).length !== 14) erros.push("CNPJ da empresa (prestador) precisa ter 14 dígitos.");
  if (digitos(p.codMunicipio).length !== 7) erros.push("Código IBGE do município precisa ter 7 dígitos.");
  if (!/^\d{6}$/.test(digitos(d.servico.cTribNac))) erros.push("Código de tributação nacional precisa ter 6 dígitos.");
  const ser = Number(d.serie);
  if (!(ser >= 1 && ser <= 49999)) erros.push("Série precisa estar entre 1 e 49999.");
  if (!(d.numero >= 1)) erros.push("Número da DPS inválido.");
  if (!(d.valor > 0)) erros.push("Valor da nota precisa ser maior que zero.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.competencia)) erros.push("Competência inválida.");
  const doc = digitos(d.tomador.documento);
  if (doc.length !== 14 && doc.length !== 11) erros.push("CNPJ/CPF do cliente (tomador) inválido.");
  if (!limparTexto(d.tomador.nome)) erros.push("Falta o nome/razão social do cliente.");
  const desc = limparTexto(d.servico.descricao, true);
  if (!desc) erros.push("Falta a descrição do serviço.");
  if (desc.length > 2000) erros.push("Descrição do serviço passa de 2000 caracteres.");
  if (p.opSimpNac === "3" && (d.servico.pTotTribSN === null || d.servico.pTotTribSN === undefined || d.servico.pTotTribSN === "")) {
    erros.push("Para ME/EPP no Simples, informe o % aproximado de tributos (pTotTribSN) na configuração.");
  }
  return erros;
}

/** XML da DPS (sem assinatura). Devolve também o Id. */
export function montarDps(d: DadosDps): { id: string; xml: string } {
  const erros = validarDps(d);
  if (erros.length) throw new Error(erros.join(" "));
  const p = d.prestador, t = d.tomador, s = d.servico;
  const serie = String(Number(d.serie));
  const id = montarIdDps(p.codMunicipio, p.cnpj, serie, d.numero);
  // folga de 60 s: a Sefin recusa dhEmi depois do horário de processamento
  const dhEmi = dataHoraBrasilia(new Date((d.emitidaEm ?? new Date()).getTime() - 60_000));

  const prest = grupo(
    "prest",
    tag("CNPJ", digitos(p.cnpj)),
    tag("IM", limparTexto(p.inscricaoMunicipal)),
    // xNome e end não vão quando o próprio prestador emite (E0121/E0128)
    tag("fone", telefone(p.fone)),
    tag("email", limparTexto(p.email)),
    grupo(
      "regTrib",
      tag("opSimpNac", p.opSimpNac),
      p.opSimpNac === "3" ? tag("regApTribSN", p.regApTribSN || "1") : "",
      tag("regEspTrib", p.regEspTrib || "0"),
    ),
  );

  const toma = grupo(
    "toma",
    documentoXml(t.documento),
    tag("xNome", limparTexto(t.nome).slice(0, 300)),
    tag("fone", telefone(t.fone)),
    tag("email", limparTexto(t.email).slice(0, 80)),
  );

  const serv = grupo(
    "serv",
    grupo("locPrest", tag("cLocPrestacao", digitos(p.codMunicipio))),
    grupo(
      "cServ",
      tag("cTribNac", digitos(s.cTribNac)),
      tag("cTribMun", digitos(s.cTribMun)),
      tag("cNBS", digitos(s.cNBS)),
      tag("xDescServ", limparTexto(s.descricao, true)), // v1.02: último de cServ
    ),
    s.infoComplementar ? grupo("infoCompl", tag("xInfComp", limparTexto(s.infoComplementar).slice(0, 2000))) : "",
  );

  const totTrib = p.opSimpNac === "3"
    ? tag("pTotTribSN", dec2(s.pTotTribSN!))
    : tag("indTotTrib", "0");

  const valores = grupo(
    "valores",
    grupo("vServPrest", tag("vServ", dec2(d.valor))),
    grupo(
      "trib",
      grupo(
        "tribMun",
        tag("tribISSQN", "1"),   // 1 = operação tributável
        tag("tpRetISSQN", "1"),  // 1 = não retido
      ),
      grupo("totTrib", totTrib),
    ),
  );

  const inf =
    `<infDPS Id="${escAttr(id)}">` +
    tag("tpAmb", d.ambiente) +
    tag("dhEmi", dhEmi) +
    tag("verAplic", VERSAO_APLICATIVO) +
    tag("serie", serie) +
    tag("nDPS", String(d.numero)) +
    tag("dCompet", d.competencia) +
    tag("tpEmit", "1") +      // emitente = prestador
    tag("finNFSe", "0") +     // NFS-e regular
    tag("cLocEmi", digitos(p.codMunicipio)) +
    prest +
    toma +
    tag("indDest", "0") +     // destinatário = o próprio tomador
    serv +
    valores +
    `</infDPS>`;

  return { id, xml: `<DPS xmlns="${NS_NFSE}" versao="${VERSAO_LEIAUTE}">${inf}</DPS>` };
}

// ------------------------------------------------------------ cancelamento

const PADRAO_CHAVE = /^[0-9]{9}[0-9A-Z]{14}[0-9]{22}[0-9A-Z]{4}[0-9]$/;

export function validarChave(chave: string): string {
  let c = String(chave ?? "").trim().toUpperCase();
  if (c.startsWith("NFS") && c.length === 53) c = c.slice(3);
  if (!PADRAO_CHAVE.test(c)) throw new Error("Chave de acesso da NFS-e inválida (são 50 posições).");
  return c;
}

/**
 * Pedido de cancelamento (evento 101101).
 * motivo: 1 erro na emissão, 2 serviço não prestado, 9 outros.
 * texto: 15 a 255 caracteres.
 */
export function montarCancelamento(o: {
  ambiente: "1" | "2"; cnpjAutor: string; chave: string; motivo: "1" | "2" | "9"; texto: string; quando?: Date;
}): { id: string; xml: string } {
  const chave = validarChave(o.chave);
  if (!["1", "2", "9"].includes(o.motivo)) throw new Error("Motivo do cancelamento precisa ser 1, 2 ou 9.");
  const texto = limparTexto(o.texto);
  if (texto.length < 15 || texto.length > 255) throw new Error("A justificativa do cancelamento precisa ter de 15 a 255 caracteres.");
  if (digitos(o.cnpjAutor).length !== 14) throw new Error("CNPJ da empresa inválido.");
  const id = `PRE${chave}${CODIGO_CANCELAMENTO}`;
  const inf =
    `<infPedReg Id="${id}">` +
    tag("tpAmb", o.ambiente) +
    tag("verAplic", VERSAO_APLICATIVO) +
    tag("dhEvento", dataHoraBrasilia(new Date((o.quando ?? new Date()).getTime() - 60_000))) +
    tag("CNPJAutor", digitos(o.cnpjAutor)) +
    tag("chNFSe", chave) +
    grupo(`e${CODIGO_CANCELAMENTO}`, tag("xDesc", "Cancelamento de NFS-e"), tag("cMotivo", o.motivo), tag("xMotivo", texto)) +
    `</infPedReg>`;
  return { id, xml: `<pedRegEvento xmlns="${NS_NFSE}" versao="${VERSAO_LEIAUTE}">${inf}</pedRegEvento>` };
}

// ------------------------------------------------------------ assinatura

export interface Assinador {
  /** digest (base64) do texto em UTF-8 */
  digest(texto: string, alg: Algoritmo): string;
  /** assinatura RSA PKCS#1 v1.5 (base64) do texto em UTF-8 */
  assinar(texto: string, alg: Algoritmo): string;
  /** certificado do titular em base64 (DER), sem cabeçalhos PEM */
  certificadoB64: string;
}

/**
 * Assina o primeiro filho do elemento raiz (infDPS ou infPedReg).
 * xml: saída de montarDps/montarCancelamento (compacto, sem declaração).
 * Devolve o XML com a declaração <?xml ...?> e a <Signature> no lugar.
 */
export function assinarXml(xml: string, id: string, assinador: Assinador, alg: Algoritmo = "sha1"): string {
  const m = xml.match(/^<(\w+) xmlns="([^"]+)"([^>]*)>(<(\w+) Id="[^"]+">[\s\S]*<\/\5>)<\/\1>$/);
  if (!m) throw new Error("XML fora do formato esperado para assinar.");
  const [, raiz, ns, atributosRaiz, elemento, nomeElemento] = m;
  // Forma canônica do elemento: herda a declaração de namespace da raiz
  // (namespaces vêm antes dos atributos).
  const canonico = elemento.replace(`<${nomeElemento} Id=`, `<${nomeElemento} xmlns="${ns}" Id=`);
  const a = ALGORITMOS[alg];
  const digest = assinador.digest(canonico, alg);
  const signedInfo =
    `<SignedInfo>` +
    `<CanonicalizationMethod Algorithm="${C14N}"></CanonicalizationMethod>` +
    `<SignatureMethod Algorithm="${a.assinatura}"></SignatureMethod>` +
    `<Reference URI="#${id}">` +
    `<Transforms><Transform Algorithm="${ENVELOPED}"></Transform><Transform Algorithm="${C14N}"></Transform></Transforms>` +
    `<DigestMethod Algorithm="${a.digest}"></DigestMethod>` +
    `<DigestValue>${digest}</DigestValue>` +
    `</Reference>` +
    `</SignedInfo>`;
  const signedInfoCanonico = signedInfo.replace("<SignedInfo>", `<SignedInfo xmlns="${NS_DS}">`);
  const valor = assinador.assinar(signedInfoCanonico, alg);
  const assinatura =
    `<Signature xmlns="${NS_DS}">` + signedInfo +
    `<SignatureValue>${valor}</SignatureValue>` +
    `<KeyInfo><X509Data><X509Certificate>${assinador.certificadoB64}</X509Certificate></X509Data></KeyInfo>` +
    `</Signature>`;
  return `<?xml version="1.0" encoding="UTF-8"?><${raiz} xmlns="${ns}"${atributosRaiz}>${elemento}${assinatura}</${raiz}>`;
}

// ------------------------------------------------------------ leitura da resposta

/** Lê o texto de uma tag simples no XML devolvido pela Sefin (ex.: nNFSe). */
export function lerTag(xml: string, nome: string): string | null {
  const m = xml.match(new RegExp(`<(?:\\w+:)?${nome}(?:\\s[^>]*)?>([^<]*)</(?:\\w+:)?${nome}>`));
  return m ? m[1] : null;
}
