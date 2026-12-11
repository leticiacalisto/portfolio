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
export type Button = { title: string; next?: number | string; url?: string };
export type Step = {
  id: number | string;
  message: string;
  buttons?: Button[];
  assets?: string[];
  collect?: { field: string; next?: number | string };
  delay?: { seconds: number; next: number | string };
};
export type Automation = {
  id: string;
  nome: string;
  keyword: string;
  match_any: boolean;
  active: boolean;
  media_ids: string[];
  public_reply: string;
  public_reply_variants: string[];
  flow: { steps: Step[] };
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

// ---------- sendStep: o pulo do gato dos botões ----------
// Monta a mensagem com botões ANEXADOS (button template). Se o Instagram
// recusar, tenta como pílula (quick_reply) e por último como texto puro,
// pra a mensagem NUNCA deixar de chegar.
export async function sendStep(
  recipient: Recipient,
  auto: Automation,
  step: Step,
  igUserId?: string,
): Promise<GraphResult> {
  const text = (step.message ?? "").trim() || " ";

  // Botão sem destino (nem url nem next) = "encerra": é DESCARTADO
  const buttons = (step.buttons ?? []).filter((b) => b && (b.url || (b.next !== undefined && b.next !== null && b.next !== "")));

  let result: GraphResult;

  if (buttons.length === 0) {
    result = await sendMessage(recipient, { text });
  } else {
    // 1) Button template (botões colados no balão), no máximo 3
    const attached = buttons.slice(0, MAX_ATTACHED_BUTTONS).map((b) =>
      b.url
        ? { type: "web_url", url: b.url, title: cut(b.title || "Acessar") }
        : { type: "postback", title: cut(b.title || "Continuar"), payload: `STEP:${auto.id}:${b.next}` }
    );
    result = await sendMessage(recipient, {
      attachment: { type: "template", payload: { template_type: "button", text, buttons: attached } },
    });

    // 2) Fallback: pílulas (quick_reply). Links vão no texto, porque pílula não abre site.
    if (!result.ok && !result.hard) {
      console.warn("Button template recusado, tentando quick_reply:", result.error);
      const linkLines = buttons.filter((b) => b.url).map((b) => `${b.title}: ${b.url}`);
      const pills = buttons.filter((b) => !b.url).slice(0, MAX_QUICK_REPLIES).map((b) => ({
        content_type: "text",
        title: cut(b.title || "Continuar"),
        payload: `STEP:${auto.id}:${b.next}`,
      }));
      const fullText = [text, ...linkLines].join("\n\n");
      result = pills.length
        ? await sendMessage(recipient, { text: fullText, quick_replies: pills })
        : await sendMessage(recipient, { text: fullText });

      // 3) Último recurso: texto puro com os links
      if (!result.ok && !result.hard) {
        console.warn("quick_reply recusado, mandando texto puro:", result.error);
        result = await sendMessage(recipient, { text: fullText });
      }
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
    if (buttons.some((b) => b.url)) patch.link_sent = true;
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

// ---------- deliverAutomation: entrega o 1º passo, passando pelo FREIO ----------
// Retorna "sent" | "throttled" | "error"
export async function deliverAutomation(
  auto: Automation,
  ctx: { commentId: string; igUserId: string; username?: string },
): Promise<"sent" | "throttled" | "error"> {
  const step = firstStep(auto);
  if (!step) {
    await logDelivery({ ig_user_id: ctx.igUserId, automation_id: auto.id, canal: "private_reply", tipo: "flow", status: "erro", motivo: "automação sem mensagem" });
    return "error";
  }
  const tipo = step.buttons?.some((b) => b.url) && auto.flow.steps.length === 1 ? "link" : "flow";

  // FREIO: sem ficha, vai pra fila (o ig-scheduler manda depois)
  const { data: slot, error: slotErr } = await db.rpc("take_send_slot", { p_key: BUDGET_KEY });
  if (slotErr) console.error("Freio indisponível (rodou o 02_freio.sql?):", slotErr.message);
  if (!slot) {
    const { error: qErr } = await db.from("ig_send_queue").upsert({
      comment_id: ctx.commentId,
      automation_id: auto.id,
      ig_user_id: ctx.igUserId,
      username: ctx.username,
      status: "pendente",
    }, { onConflict: "comment_id", ignoreDuplicates: true });
    if (qErr) {
      await logDelivery({ ig_user_id: ctx.igUserId, automation_id: auto.id, canal: "private_reply", tipo, status: "erro", motivo: "fila: " + qErr.message });
      return "error";
    }
    await logDelivery({ ig_user_id: ctx.igUserId, automation_id: auto.id, canal: "private_reply", tipo, status: "na_fila", motivo: slotErr ? "freio indisponível" : "teto do freio" });
    return "throttled";
  }

  const r = await sendStep({ comment_id: ctx.commentId }, auto, step, ctx.igUserId);
  await db.rpc("record_send_result", { p_key: BUDGET_KEY, p_ok: r.ok, p_hard: !!r.hard });
  await logDelivery({
    ig_user_id: ctx.igUserId, automation_id: auto.id, canal: "private_reply", tipo,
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
