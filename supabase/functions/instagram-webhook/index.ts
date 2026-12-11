// =====================================================================
// instagram-webhook: o CÉREBRO do sistema.
// Publicar como PÚBLICA:  supabase functions deploy instagram-webhook --no-verify-jwt
// (senão o Meta não consegue chamar)
// =====================================================================
import {
  Automation, db, deliverAutomation, ENV, findStep, loadAutomation, replyToComment, sendStep,
} from "../_shared/ig.ts";

Deno.serve(async (req) => {
  const url = new URL(req.url);

  // ---------- a) Verificação (GET): o aperto de mão com o Meta ----------
  if (req.method === "GET") {
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    if (mode === "subscribe" && token && token === ENV.VERIFY_TOKEN) {
      return new Response(challenge ?? "", { status: 200 });
    }
    return new Response("Token de verificação inválido", { status: 403 });
  }

  if (req.method !== "POST") return new Response("ok");

  // ---------- b) Recebimento (POST) ----------
  const raw = await req.text();

  // Confere a assinatura (HMAC SHA-256 com o APP_SECRET).
  // Só BLOQUEIA se APP_SECRET_ENFORCE=true. Senão, só avisa no log (modo teste).
  const valid = await checkSignature(raw, req.headers.get("x-hub-signature-256"));
  if (!valid) {
    if (ENV.APP_SECRET_ENFORCE) return new Response("Assinatura inválida", { status: 401 });
    console.warn("Assinatura inválida ou ausente (modo teste: processando mesmo assim)");
  }

  let body: any;
  try { body = JSON.parse(raw); } catch { return new Response("ok"); }

  // Processa tudo e responde 200 rápido pro Meta não reenviar
  try {
    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        if (change.field === "comments" || change.field === "live_comments") {
          await handleComment(change.value);
        }
      }
      for (const ev of entry.messaging ?? []) {
        await handleMessage(ev);
      }
    }
  } catch (e) {
    console.error("Erro processando evento:", e);
  }
  return new Response("EVENT_RECEIVED", { status: 200 });
});

// ---------------------------------------------------------------------
async function checkSignature(raw: string, header: string | null): Promise<boolean> {
  if (!ENV.APP_SECRET || !header?.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(ENV.APP_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw));
  const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return timingSafeEqual(hex, header.slice(7));
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// "Já processei esse id?" Grava; se já existia, devolve false.
async function firstTime(eventId: string): Promise<boolean> {
  const { error } = await db.from("ig_processed_events").insert({ event_id: eventId });
  return !error; // erro de chave duplicada = já processado
}

// Normaliza texto pra comparar palavra-chave (sem acento, minúsculo)
function norm(s: string) {
  return (s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

// ---------------------------------------------------------------------
// Fluxo de COMENTÁRIO
// ---------------------------------------------------------------------
async function handleComment(v: any) {
  const commentId = v?.id;
  const fromId = v?.from?.id;
  const username = v?.from?.username;
  const text = v?.text ?? "";
  const mediaId = v?.media?.id;
  if (!commentId || !fromId) return;

  // 1. Duplicado? Ignora.
  if (!(await firstTime(`comment:${commentId}`))) return;

  // 2. Comentário da PRÓPRIA conta? Ignora.
  if (String(fromId) === String(ENV.IG_ACCOUNT_ID)) return;

  // 3. Acha a automação: palavra-chave (ou qualquer palavra) + post
  const { data: autos } = await db.from("ig_automations").select("*").eq("active", true)
    .order("updated_at", { ascending: false });
  const t = norm(text);
  const auto = (autos as Automation[] ?? []).find((a) => {
    const postOk = !a.media_ids?.length || (mediaId && a.media_ids.includes(String(mediaId)));
    if (!postOk) return false;
    if (a.match_any) return true;
    const words = (a.keyword ?? "").split(",").map(norm).filter(Boolean);
    return words.some((w) => new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRe(w)}($|[^\\p{L}\\p{N}])`, "u").test(t));
  });
  if (!auto) return;

  // 4. Regra do "1 por dia" (contas de teste ignoram)
  const isTest = ENV.TEST_ACCOUNTS.includes(String(fromId));
  if (!isTest) {
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { count } = await db.from("ig_deliveries").select("id", { count: "exact", head: true })
      .eq("ig_user_id", String(fromId)).eq("status", "ok").gte("ts", since);
    if ((count ?? 0) > 0) {
      console.log(`Pulando ${username}: já recebeu DM nas últimas 24h`);
      return;
    }
  }

  // 5. Entrega (com freio). Responde o comentário se saiu ou foi pra fila.
  const result = await deliverAutomation(auto, { commentId, igUserId: String(fromId), username });
  if (result === "sent" || result === "throttled") {
    await replyToComment(auto, commentId);
    // Só marca o lead se realmente saiu ou está garantido na fila
    await db.from("ig_leads").upsert({
      ig_user_id: String(fromId),
      username,
      last_source: "comment",
      last_keyword: text.slice(0, 100),
      automation_id: auto.id,
    });
  } else {
    // Falhou: libera o id pra o Meta poder reenviar e tentar de novo
    await db.from("ig_processed_events").delete().eq("event_id", `comment:${commentId}`);
  }
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ---------------------------------------------------------------------
// Fluxo de MENSAGEM / POSTBACK / QUICK_REPLY
// ---------------------------------------------------------------------
async function handleMessage(ev: any) {
  const senderId = String(ev?.sender?.id ?? "");
  const msg = ev?.message;

  // Ignora echo: mensagem que a própria conta mandou
  if (msg?.is_echo) return;
  if (msg?.mid) {
    const { data: mine } = await db.from("ig_bot_sends").select("mid").eq("mid", msg.mid).maybeSingle();
    if (mine) return;
  }
  if (!senderId || senderId === String(ENV.IG_ACCOUNT_ID)) return;

  // Duplicado?
  const evId = msg?.mid ?? ev?.postback?.mid ?? `${senderId}:${ev?.timestamp}`;
  if (!(await firstTime(`msg:${evId}`))) return;

  // Toque em botão: postback OU quick_reply (tratar os DOIS)
  const payload: string | undefined = ev?.postback?.payload ?? msg?.quick_reply?.payload;
  if (payload?.startsWith("STEP:")) {
    const [, autoId, stepId] = payload.split(":");
    const auto = await loadAutomation(autoId);
    const step = auto ? findStep(auto, stepId) : null;
    if (!auto || !step) return;
    const r = await sendStep({ id: senderId }, auto, step, senderId);
    await db.from("ig_deliveries").insert({
      ig_user_id: senderId, automation_id: auto.id, canal: "dm", tipo: "flow",
      status: r.ok ? "ok" : "erro", motivo: r.ok ? null : JSON.stringify(r.error).slice(0, 500),
    });
    await db.from("ig_leads").update({ last_source: "dm" }).eq("ig_user_id", senderId);
    return;
  }

  // Texto solto: será que um passo pediu um dado (email, telefone)?
  const text: string = msg?.text ?? "";
  if (!text) return;
  const { data: lead } = await db.from("ig_leads").select("*").eq("ig_user_id", senderId).maybeSingle();
  const exp = lead?.expecting;
  if (exp?.field) {
    const value = text.trim();
    const auto = await loadAutomation(exp.automation_id);
    if (!auto) return;

    if (!validField(exp.field, value)) {
      const pedido = exp.field === "email"
        ? "Hmm, esse e-mail parece estranho. Pode mandar de novo?"
        : "Hmm, não entendi esse dado. Pode mandar de novo?";
      await sendStep({ id: senderId }, auto, { id: exp.step_id, message: pedido, collect: { field: exp.field, next: exp.next } }, senderId);
      return;
    }

    const patch: Record<string, unknown> = { expecting: null, last_source: "dm" };
    if (exp.field === "email") patch.email = value;
    else if (exp.field === "telefone" || exp.field === "phone") patch.telefone = value;
    else patch.dados = { ...(lead?.dados ?? {}), [exp.field]: value };
    await db.from("ig_leads").update(patch).eq("ig_user_id", senderId);

    if (exp.next !== null && exp.next !== undefined) {
      const next = findStep(auto, exp.next);
      if (next) await sendStep({ id: senderId }, auto, next, senderId);
    }
    return;
  }

  // Mensagem solta que não bate nada: silêncio (não responde)
}

function validField(field: string, value: string): boolean {
  if (field === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  if (field === "telefone" || field === "phone") return value.replace(/\D/g, "").length >= 8;
  return value.length > 0;
}
