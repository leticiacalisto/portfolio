// =====================================================================
// ig-scheduler: o CARTEIRO. Chamado pelo pg_cron a cada 1 minuto.
// Protegido pelo header x-sched-key = SCHED_SECRET.
// Publicar:  supabase functions deploy ig-scheduler --no-verify-jwt
// =====================================================================
import {
  BUDGET_KEY, checkSchedSecret, db, findStep, firstStep, json, loadAutomation, logDelivery, type Recipient,
  sendEntry, sendStep, takeSlot,
} from "../_shared/ig.ts";

const SETE_DIAS_MS = 7 * 24 * 3600 * 1000; // resposta a comentário só vale ~7 dias

Deno.serve(async (req) => {
  if (!checkSchedSecret(req)) return json({ erro: "não autorizado" }, 401);

  const resumo = { fila_enviados: 0, fila_erros: 0, fila_expirados: 0, atrasados_enviados: 0 };

  // ---------- 1) Esvazia a fila do freio ----------
  const { data: fila } = await db.from("ig_send_queue").select("*")
    .eq("status", "pendente").order("created_at", { ascending: true }).limit(50);

  for (const item of fila ?? []) {
    // Comentário velho demais: desiste
    if (Date.now() - new Date(item.created_at).getTime() > SETE_DIAS_MS) {
      await db.from("ig_send_queue").update({ status: "expirado" }).eq("id", item.id);
      resumo.fila_expirados++;
      continue;
    }

    const auto = await loadAutomation(item.automation_id);
    const step = auto ? firstStep(auto) : null;
    if (!auto || !step) {
      await db.from("ig_send_queue").update({ status: "erro", last_error: "automação ou passo não encontrado" }).eq("id", item.id);
      continue;
    }

    // Pede uma vaga. Sem vaga, para por aqui e tenta no próximo minuto.
    const slot = await takeSlot(item.ig_user_id, auto.id);
    if (slot === "pessoa") {
      await db.from("ig_send_queue").update({ status: "pulado", last_error: "já recebeu 2 automações diferentes hoje" }).eq("id", item.id);
      continue;
    }
    if (slot !== "ok") break;

    // Item de direct entra na fila com a chave "dm:...": manda pela DM, não como resposta a comentário
    const viaDm = String(item.comment_id).startsWith("dm:");
    const recipient: Recipient = viaDm ? { id: item.ig_user_id } : { comment_id: item.comment_id };
    const { r } = await sendEntry(auto, recipient, item.ig_user_id);
    await db.rpc("record_send_result", { p_key: BUDGET_KEY, p_ok: r.ok, p_hard: !!r.hard });
    await logDelivery({
      ig_user_id: item.ig_user_id, automation_id: auto.id, canal: viaDm ? "dm" : "private_reply", tipo: "flow",
      status: r.ok ? "ok" : "erro", motivo: r.ok ? "enviado pela fila" : JSON.stringify(r.error).slice(0, 500),
    });

    if (r.ok) {
      await db.from("ig_send_queue").update({ status: "enviado", sent_at: new Date().toISOString() }).eq("id", item.id);
      resumo.fila_enviados++;
    } else {
      const tentativas = (item.tentativas ?? 0) + 1;
      await db.from("ig_send_queue").update({
        tentativas, last_error: JSON.stringify(r.error).slice(0, 500),
        status: tentativas >= 5 ? "erro" : "pendente",
      }).eq("id", item.id);
      resumo.fila_erros++;
      if (r.hard) break; // bloqueio: para tudo e deixa o disjuntor agir
    }
  }

  // ---------- 2) Passos com atraso que já venceram ----------
  const { data: due } = await db.from("ig_scheduled").select("*")
    .eq("sent", false).lte("send_at", new Date().toISOString()).limit(50);

  for (const s of due ?? []) {
    // Marca antes pra não mandar duas vezes se o próximo minuto começar junto
    await db.from("ig_scheduled").update({ sent: true }).eq("id", s.id);
    const auto = await loadAutomation(s.automation_id);
    const step = auto ? findStep(auto, s.step_id) : null;
    if (!auto || !step) continue;
    const r = await sendStep({ id: s.ig_user_id }, auto, step, s.ig_user_id);
    await logDelivery({
      ig_user_id: s.ig_user_id, automation_id: auto.id, canal: "dm", tipo: "flow",
      status: r.ok ? "ok" : "erro", motivo: r.ok ? "passo com atraso" : JSON.stringify(r.error).slice(0, 500),
    });
    if (r.ok) resumo.atrasados_enviados++;
  }

  return json(resumo);
});

