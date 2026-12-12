// =====================================================================
// _shared/ig.ts
// Peças usadas por todas as funções: conexão com o banco, chamadas à API
// do Instagram, o envio de um passo da conversa (sendStep) e a entrega
// de uma automação com o FREIO (deliverAutomation).
// =====================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ---------- Variáveis de ambiente (segredos) ----------
export const ENV = {
  SUPABASE_URL: Deno.env.get("SUPABASE_URL") ?? "",
  SERVICE_ROLE: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  IG_TOKEN: Deno.env.get("IG_ACCESS_TOKEN") ?? "",
  IG_ACCOUNT_ID: Deno.env.get("IG_ACCOUNT_ID") ?? "",
  APP_SECRET: Deno.env.get("APP_SECRET") ?? "",
  APP_SECRET_ENFORCE: (Deno.env.get("APP_SECRET_ENFORCE") ?? "false").toLowerCase() === "true",
  VERIFY_TOKEN: Deno.env.get("VERIFY_TOKEN") ?? "",
  GRAPH_VERSION: Deno.env.get("GRAPH_API_VERSION") ?? "v21.0",
  SCHED_SECRET: Deno.env.get("SCHED_SECRET") ?? "",
  TEST_ACCOUNTS: (Deno.env.get("TEST_IG_ACCOUNTS") ?? "")
    .split(",").map((s) => s.trim()).filter(Boolean),
};

// Token "EAA..." = login unificado da Meta (token de usuário do sistema, não vence):
// fala com graph.facebook.com. Token "IG..." = login do Instagram: graph.instagram.com.
export const TOKEN_FACEBOOK = ENV.IG_TOKEN.startsWith("EAA");
export const GRAPH = `https://${TOKEN_FACEBOOK ? "graph.facebook.com" : "graph.instagram.com"}/${ENV.GRAPH_VERSION}`;
export const CONTA = ENV.IG_ACCOUNT_ID || "me";

// Cliente do banco com a service_role (ignora o RLS, só roda no servidor)
export const db = createClient(ENV.SUPABASE_URL, ENV.SERVICE_ROLE, {
  auth: { persistSession: false },
});

// Chave do freio (uma linha em ig_send_budget)
export const BUDGET_KEY = "private_reply";

// Limites do Instagram
export const MAX_BUTTON_TITLE = 20;   // o Instagram corta o título do botão em 20
export const MAX_ATTACHED_BUTTONS = 3; // botões anexados (button template)
export const MAX_QUICK_REPLIES = 13;   // pílulas (quick_reply)

// ---------- Tipos do fluxo ----------
// check_follow: botão "Já segui". yes = passo se segue, no = passo se não segue,
// ja_segue = passo opcional pra quem JÁ seguia quando comentou.
export type CheckFollow = { yes: number | string; no: number | string; ja_segue?: number | string | null };
export type Button = { title: string; next?: number | string; url?: string; tipo?: string; check_follow?: CheckFollow };
export type Step = {
  id: number | string;
  message: string;
  message_variants?: string[];   // versões da mesma mensagem, sorteadas a cada envio
  buttons?: Button[];
  assets?: string[];
  collect?: { field: string; next?: number | string };
  delay?: { seconds: number; next: number | string };
};
export type Flow = {
  steps: Step[];
  repeat_message?: string;                     // recado curto pra quem pede de novo
  repeat_button?: { title: string; url: string };
};
export type Automation = {
  id: string;
  nome: string;
  gatilho?: "comentario" | "direct";
  keyword: string;
  match_any: boolean;
  active: boolean;
  media_ids: string[];
  public_reply: string;
  public_reply_variants: string[];
  flow: Flow;
  asset_ids: string[];
};

// Destino de um envio: resposta privada a um comentário OU DM pra um id
export type Recipient = { comment_id: string } | { id: string };

// ---------- Chamada genérica à API do Instagram ----------
export type GraphResult = { ok: boolean; data?: any; error?: any; hard?: boolean };

export async function graph(path: string, method = "GET", body?: unknown): Promise<GraphResult> {
  const url = path.startsWith("http") ? path : `${GRAPH}${path}`;
  try {
    const res = await fetch(url, {
      method,
      headers: {
        "Authorization": `Bearer ${ENV.IG_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.error) {
      return { ok: false, error: data?.error ?? { message: `HTTP ${res.status}` }, hard: isHardError(data?.error) };
    }
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: { message: String(e) }, hard: false };
  }
}

// Falha "dura" = bloqueio ou limite do Instagram. Alimenta o disjuntor.
export function isHardError(err: any): boolean {
  if (!err) return false;
  const code = Number(err.code);
  const msg = String(err.message ?? "").toLowerCase();
  return [4, 17, 32, 368, 613].includes(code) ||
    msg.includes("limit") || msg.includes("block") || msg.includes("spam");
}

// ---------- Utilidades do fluxo ----------
export function firstStep(auto: Automation): Step | null {
  // A Mensagem 1 é sempre o PRIMEIRO item do array (não procura id === 0)
  return auto.flow?.steps?.[0] ?? null;
}

export function findStep(auto: Automation, stepId: string | number): Step | null {
  return auto.flow?.steps?.find((s) => String(s.id) === String(stepId)) ?? null;
}

export async function loadAutomation(id: string): Promise<Automation | null> {
  const { data } = await db.from("ig_automations").select("*").eq("id", id).maybeSingle();
  return (data as Automation) ?? null;
}

// Guarda o mid de cada mensagem que o sistema enviou (pra ignorar o echo)
async function rememberMid(data: any) {
  const mid = data?.message_id ?? data?.mid;
  if (mid) await db.from("ig_bot_sends").upsert({ mid: String(mid) });
}

async function sendMessage(recipient: Recipient, message: unknown): Promise<GraphResult> {
  const r = await graph(`/${ENV.IG_ACCOUNT_ID || "me"}/messages`, "POST", { recipient, message });
  if (r.ok) await rememberMid(r.data);
  return r;
}

// ---------- Melhoria 6: variar a DM ----------
// Sorteia entre a mensagem e as versões dela (sem versões, usa a única).
export function pickText(step: Step): string {
  const ops = [step.message, ...(step.message_variants ?? [])].map((s) => (s ?? "").trim()).filter(Boolean);
  return ops.length ? ops[Math.floor(Math.random() * ops.length)] : "";
}

// ---------- Melhoria 4: link SEMPRE em botão ----------
// Link sem https:// derruba o botão sem dar erro: completa antes de mandar.
export function fixUrl(u: string): string {
  const s = (u ?? "").trim();
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : "https://" + s.replace(/^\/+/, "");
}

// Acha links colados no texto (com ou sem https://). E-mail não conta.
const RE_LINK = /(?<![@\w.])((?:https?:\/\/|www\.)[^\s<>()]+|(?:[a-z0-9-]+\.)+(?:com\.br|com|net\.br|org\.br|br|net|org|io|app|me|co|link|site|store|shop|bio|info|online|ly|gl|to|tv|page)(?:\/[^\s<>()]*)?)/gi;

export function extractLinks(text: string): { text: string; links: string[] } {
  const links: string[] = [];
  const limpo = (text ?? "").replace(RE_LINK, (m) => {
    const url = m.replace(/[.,;:!?…)\]]+$/, "");
    links.push(fixUrl(url));
    return m.slice(url.length); // devolve a pontuação que estava colada no fim
  });
  return {
    text: limpo.split("\n").map((l) => l.replace(/[ \t]{2,}/g, " ").replace(/[ \t]+([.,;:!?])/g, "$1").trim())
      .join("\n").replace(/\n{3,}/g, "\n\n").trim(),
    links,
  };
}

export const TITULO_LINK_AUTO = "Acessar agora 👉";
export const TITULO_JA_SEGUI = "Já segui ✅";
const MAX_TEXTO_TEMPLATE = 640; // o button template corta o texto em 640

type BotaoIG = { type: "web_url"; url: string; title: string } | { type: "postback"; title: string; payload: string };

// Passa por TODA mensagem antes de sair: link no texto vira botão de link,
// botão de "ir pra mensagem" e "Já segui" viram botão no balão, no máximo 3.
export function buildMessage(
  auto: Automation,
  step: Step,
  text: string,
  opts: { checkFrom?: string | number; extra?: BotaoIG[] } = {},
): { text: string; buttons: BotaoIG[]; descartados: number } {
  const { text: semLink, links } = extractLinks(text);
  const bs: BotaoIG[] = [];
  let temCheck = false;
  for (const b of step.buttons ?? []) {
    if (!b) continue;
    if (b.check_follow && b.check_follow.yes !== undefined && b.check_follow.no !== undefined) {
      temCheck = true;
      bs.push({ type: "postback", title: cut(b.title || TITULO_JA_SEGUI), payload: `CF:${auto.id}:${step.id}` });
    } else if (b.url) {
      bs.push({ type: "web_url", url: fixUrl(b.url), title: cut(b.title || "Acessar") });
    } else if (b.next !== undefined && b.next !== null && b.next !== "") {
      bs.push({ type: "postback", title: cut(b.title || "Continuar"), payload: `STEP:${auto.id}:${b.next}` });
    }
    // botão sem destino = "encerra": não vira botão
  }
  // Passo "não segue ainda": volta com o botão de conferir de novo
  if (opts.checkFrom !== undefined && !temCheck) {
    bs.push({ type: "postback", title: TITULO_JA_SEGUI, payload: `CF:${auto.id}:${opts.checkFrom}` });
  }
  for (const e of opts.extra ?? []) bs.push(e);
  for (const l of links) bs.push({ type: "web_url", url: l, title: TITULO_LINK_AUTO });
  // Link repetido (mesmo endereço no botão e no texto) vira um botão só
  const vistos = new Set<string>();
  const unicos = bs.filter((b) => {
    const k = b.type === "web_url" ? "u:" + b.url : "p:" + b.payload;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
  const finais = unicos.slice(0, MAX_ATTACHED_BUTTONS);
  return { text: semLink, buttons: finais, descartados: unicos.length - finais.length };
}

// ---------- sendStep ----------
// Monta a mensagem com botões ANEXADOS (button template). Se o Instagram
// recusar, tenta DE NOVO com botão (texto encurtado). Link nunca vai no texto.
export async function sendStep(
  recipient: Recipient,
  auto: Automation,
  step: Step,
  igUserId?: string,
  opts: { checkFrom?: string | number; textOverride?: string; extra?: BotaoIG[] } = {},
): Promise<GraphResult> {
  const bruto = opts.textOverride ?? pickText(step);
  const m = buildMessage(auto, step, bruto, { checkFrom: opts.checkFrom, extra: opts.extra });
  if (m.descartados > 0) console.warn(`Passo ${step.id}: ${m.descartados} botão(ões) além de ${MAX_ATTACHED_BUTTONS} ficaram de fora`);
  const text = m.text || (m.buttons.length ? "👇" : " ");

  let result: GraphResult;
  if (!m.buttons.length) {
    result = await sendMessage(recipient, { text });
  } else {
    const template = (t: string) => ({
      attachment: { type: "template", payload: { template_type: "button", text: t, buttons: m.buttons } },
    });
    result = await sendMessage(recipient, template(text.slice(0, MAX_TEXTO_TEMPLATE)));
    // Plano B: outra tentativa COM botão, texto mais curto e sem quebras extras
    if (!result.ok && !result.hard) {
      console.warn("Button template recusado, tentando de novo com botão:", result.error);
      await new Promise((r) => setTimeout(r, 800));
      const curto = text.replace(/\n{2,}/g, "\n").slice(0, 600) || "👇";
      result = await sendMessage(recipient, template(curto));
    }
  }

  if (!result.ok) return result;

  // Depois da 1ª mensagem (resposta privada), a conversa segue pela DM normal
  const dmTarget: Recipient | null = igUserId ? { id: igUserId } : ("id" in recipient ? recipient : null);

  // Arquivos do passo (PDF, áudio, foto, vídeo)
  if (step.assets?.length && dmTarget) await sendAssets(dmTarget, step.assets);

  if (igUserId) {
    const patch: Record<string, unknown> = {
      ig_user_id: igUserId,
      automation_id: auto.id,
      flow_step: String(step.id),
      expecting: null,
    };
    if (m.buttons.some((b) => b.type === "web_url")) patch.link_sent = true;
    // Passo que pede um dado: a próxima mensagem de texto vira o dado
    if (step.collect?.field) {
      patch.expecting = { field: step.collect.field, next: step.collect.next ?? null, automation_id: auto.id, step_id: step.id };
    }
    await db.from("ig_leads").upsert(patch);

    // Passo com atraso: agenda o próximo
    if (step.delay?.seconds && step.delay.next !== undefined) {
      await db.from("ig_scheduled").insert({
        ig_user_id: igUserId,
        automation_id: auto.id,
        step_id: String(step.delay.next),
        send_at: new Date(Date.now() + step.delay.seconds * 1000).toISOString(),
      });
    }
  }
  return result;
}

function cut(s: string) {
  return (s ?? "").slice(0, MAX_BUTTON_TITLE);
}

// Manda os arquivos da biblioteca (usa o attachment_id em cache quando tem)
export async function sendAssets(recipient: Recipient, assetIds: string[]) {
  const { data: assets } = await db.from("ig_assets").select("*").in("id", assetIds);
  for (const a of assets ?? []) {
    const payload = a.attachment_id ? { attachment_id: a.attachment_id } : { url: a.public_url, is_reusable: true };
    const r = await sendMessage(recipient, { attachment: { type: a.tipo, payload } });
    if (r.ok && !a.attachment_id && r.data?.attachment_id) {
      await db.from("ig_assets").update({ attachment_id: r.data.attachment_id }).eq("id", a.id);
    }
    if (!r.ok) console.warn("Falha ao mandar arquivo", a.nome, r.error);
  }
}

// ---------- Log de envio ----------
export async function logDelivery(row: {
  ig_user_id?: string; automation_id?: string; canal: string; tipo: string; status: string; motivo?: string;
}) {
  await db.from("ig_deliveries").insert(row);
}

export const isTestAccount = (id: string) => ENV.TEST_ACCOUNTS.includes(String(id));

// ---------- Melhoria 5: "me segue antes de receber" ----------
// Endereço testado com o token EAA (login unificado): graph.facebook.com/{IGSID}.
// Só responde pra quem já interagiu no direct; senão devolve null (não sabe).
export async function isFollower(igUserId: string): Promise<boolean | null> {
  const r = await graph(`/${igUserId}?fields=is_user_follow_business`);
  if (!r.ok) return null;
  return r.data?.is_user_follow_business === true;
}

export function checkButton(step: Step | null): CheckFollow | null {
  const b = (step?.buttons ?? []).find((x) => x?.check_follow && x.check_follow.yes !== undefined && x.check_follow.no !== undefined);
  return b?.check_follow ?? null;
}

// Primeiro envio de uma automação: se a Mensagem 1 tem "Já segui" e a pessoa
// JÁ segue, pula direto pro passo ja_segue (ou yes). Usado pelo webhook e pela fila.
export async function sendEntry(auto: Automation, recipient: Recipient, igUserId: string): Promise<{ r: GraphResult; step: Step | null; pulou: boolean }> {
  const first = firstStep(auto);
  if (!first) return { r: { ok: false, error: { message: "automação sem mensagem" } }, step: null, pulou: false };
  const cf = checkButton(first);
  if (cf) {
    const segue = await isFollower(igUserId);
    if (segue === true) {
      const alvo = (cf.ja_segue !== undefined && cf.ja_segue !== null && cf.ja_segue !== "" ? findStep(auto, cf.ja_segue) : null) ?? findStep(auto, cf.yes);
      if (alvo) {
        await logDelivery({ ig_user_id: igUserId, automation_id: auto.id, canal: "check", tipo: "check_follow", status: "segue", motivo: "já seguia ao pedir" });
        return { r: await sendStep(recipient, auto, alvo, igUserId), step: alvo, pulou: true };
      }
    }
  }
  return { r: await sendStep(recipient, auto, first, igUserId), step: first, pulou: false };
}

// ---------- Melhoria 3: não repetir a mesma automação ----------
// Já recebeu essa automação (nos últimos 7 dias; conta de teste: 10 minutos)?
export async function jaRecebeu(igUserId: string, autoId: string): Promise<boolean> {
  const janela = isTestAccount(igUserId) ? 10 * 60 * 1000 : 7 * 24 * 3600 * 1000;
  const { count } = await db.from("ig_deliveries").select("id", { count: "exact", head: true })
    .eq("ig_user_id", igUserId).eq("automation_id", autoId).eq("status", "ok")
    .in("tipo", ["flow", "link"]).gte("ts", new Date(Date.now() - janela).toISOString());
  return (count ?? 0) > 0;
}

// Recado curto com o link num botão (no máximo 1 por dia; conta de teste: 2 minutos).
// Retorna true se mandou.
export async function sendRepeat(auto: Automation, recipient: Recipient, igUserId: string, canal: string): Promise<boolean> {
  const msg = (auto.flow?.repeat_message ?? "").trim();
  if (!msg) return false;
  const janela = isTestAccount(igUserId) ? 2 * 60 * 1000 : 24 * 3600 * 1000;
  const { count } = await db.from("ig_deliveries").select("id", { count: "exact", head: true })
    .eq("ig_user_id", igUserId).eq("automation_id", auto.id).eq("tipo", "repeat").eq("status", "ok")
    .gte("ts", new Date(Date.now() - janela).toISOString());
  if ((count ?? 0) > 0) return false;

  const slot = await takeSlot(igUserId, auto.id);
  if (slot !== "ok") {
    await logDelivery({ ig_user_id: igUserId, automation_id: auto.id, canal, tipo: "repeat", status: "pulado", motivo: "freio: " + slot });
    return false;
  }
  const rb = auto.flow?.repeat_button;
  const extra: BotaoIG[] = rb?.url ? [{ type: "web_url", url: fixUrl(rb.url), title: cut(rb.title || TITULO_LINK_AUTO) }] : [];
  const passo: Step = { id: "repeat", message: msg, buttons: [] };
  const r = await sendStep(recipient, auto, passo, undefined, { extra });
  await db.rpc("record_send_result", { p_key: BUDGET_KEY, p_ok: r.ok, p_hard: !!r.hard });
  await logDelivery({
    ig_user_id: igUserId, automation_id: auto.id, canal, tipo: "repeat",
    status: r.ok ? "ok" : "erro", motivo: r.ok ? undefined : JSON.stringify(r.error).slice(0, 500),
  });
  return r.ok;
}

// ---------- Melhoria 7: o freio ----------
// 'ok' | 'teto' | 'pausado' | 'pessoa' | 'indisponivel'
export async function takeSlot(igUserId: string | null, autoId: string | null): Promise<string> {
  const { data, error } = await db.rpc("take_send_slot", {
    p_key: BUDGET_KEY,
    p_user: igUserId && !isTestAccount(igUserId) ? igUserId : null, // conta de teste não tem trava por pessoa
    p_automation: autoId,
  });
  if (error) {
    console.error("Freio indisponível:", error.message);
    return "indisponivel";
  }
  return String(data);
}

// ---------- deliverAutomation: entrega o 1º passo, passando pelo FREIO ----------
// Retorna "sent" | "throttled" | "skipped" | "error"
export async function deliverAutomation(
  auto: Automation,
  ctx: { commentId?: string; mid?: string; igUserId: string; username?: string },
): Promise<"sent" | "throttled" | "skipped" | "error"> {
  const canal = ctx.commentId ? "private_reply" : "dm";
  const first = firstStep(auto);
  if (!first) {
    await logDelivery({ ig_user_id: ctx.igUserId, automation_id: auto.id, canal, tipo: "flow", status: "erro", motivo: "automação sem mensagem" });
    return "error";
  }
  const tipo = first.buttons?.some((b) => b.url) && auto.flow.steps.length === 1 ? "link" : "flow";

  const slot = await takeSlot(ctx.igUserId, auto.id);
  if (slot === "pessoa") {
    await logDelivery({ ig_user_id: ctx.igUserId, automation_id: auto.id, canal, tipo, status: "pulado", motivo: "já recebeu 2 automações diferentes hoje" });
    return "skipped";
  }
  if (slot !== "ok") {
    // Sem vaga: vai pra fila (o ig-scheduler manda depois)
    const chave = ctx.commentId ?? `dm:${ctx.mid ?? ctx.igUserId + ":" + Date.now()}`;
    const { error: qErr } = await db.from("ig_send_queue").upsert({
      comment_id: chave,
      automation_id: auto.id,
      ig_user_id: ctx.igUserId,
      username: ctx.username,
      status: "pendente",
    }, { onConflict: "comment_id", ignoreDuplicates: true });
    if (qErr) {
      await logDelivery({ ig_user_id: ctx.igUserId, automation_id: auto.id, canal, tipo, status: "erro", motivo: "fila: " + qErr.message });
      return "error";
    }
    await logDelivery({ ig_user_id: ctx.igUserId, automation_id: auto.id, canal, tipo, status: "na_fila", motivo: "freio: " + slot });
    return "throttled";
  }

  const recipient: Recipient = ctx.commentId ? { comment_id: ctx.commentId } : { id: ctx.igUserId };
  const { r } = await sendEntry(auto, recipient, ctx.igUserId);
  await db.rpc("record_send_result", { p_key: BUDGET_KEY, p_ok: r.ok, p_hard: !!r.hard });
  await logDelivery({
    ig_user_id: ctx.igUserId, automation_id: auto.id, canal, tipo,
    status: r.ok ? "ok" : "erro", motivo: r.ok ? undefined : JSON.stringify(r.error).slice(0, 500),
  });
  return r.ok ? "sent" : "error";
}

// Responde publicamente no comentário (alterna entre as variações A/B)
export async function replyToComment(auto: Automation, commentId: string) {
  const options = [auto.public_reply, ...(auto.public_reply_variants ?? [])]
    .map((s) => (s ?? "").trim()).filter(Boolean);
  if (!options.length) return;
  const text = options[Math.floor(Math.random() * options.length)];
  const r = await graph(`/${commentId}/replies`, "POST", { message: text });
  if (!r.ok) console.warn("Falha ao responder o comentário:", r.error);
}

// Confere o segredo dos robôs agendados (header x-sched-key)
export function checkSchedSecret(req: Request): boolean {
  return !!ENV.SCHED_SECRET && req.headers.get("x-sched-key") === ENV.SCHED_SECRET;
}

// Só quem pode ver a operação no painel (recurso 'ugc_operacao') chama as
// funções de leitura (métricas e posts). Mesma regra das tabelas do painel.
export async function podeVerPainel(req: Request, acao: "ler" | "escrever" = "ler"): Promise<boolean> {
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return false;
  const { data: quem, error } = await db.auth.getUser(jwt);
  if (error || !quem?.user) return false;
  const comoEla = createClient(ENV.SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${jwt}` } },
  });
  const { data: pode, error: e2 } = await comoEla.rpc("pode", { p_recurso: "ugc_operacao", p_acao: acao });
  if (e2) {
    console.warn("Função pode() indisponível:", e2.message);
    return false;
  }
  return pode === true;
}

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    },
  });
}
