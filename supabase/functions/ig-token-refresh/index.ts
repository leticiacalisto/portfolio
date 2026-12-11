// =====================================================================
// ig-token-refresh: renova o token long-lived (~60 dias).
// Chamado pelo pg_cron 1x por semana. Protegido por x-sched-key.
// Publicar:  supabase functions deploy ig-token-refresh --no-verify-jwt
//
// Atenção: este endpoint NÃO leva a versão no caminho (diferente das outras chamadas).
//
// Renovar estende a validade do MESMO token (o IG_ACCESS_TOKEN continua igual).
// A nova data de validade fica gravada em ig_token_status.
// Regra do Meta: o token precisa ter pelo menos 24h de vida pra poder renovar.
// =====================================================================
import { checkSchedSecret, db, ENV, json } from "../_shared/ig.ts";

Deno.serve(async (req) => {
  if (!checkSchedSecret(req)) return json({ erro: "não autorizado" }, 401);

  // Login unificado (token EAA..., de usuário do sistema): não vence, nada a renovar.
  if (ENV.IG_TOKEN.startsWith("EAA")) {
    await db.from("ig_token_status").upsert({
      id: "main", expires_at: null, last_ok: true, last_error: null,
      last_refreshed_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    });
    return json({ ok: true, aviso: "token de usuário do sistema: não vence" });
  }

  const url = `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(ENV.IG_TOKEN)}`;
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (!res.ok || data?.error) {
      const erro = data?.error?.message ?? `HTTP ${res.status}`;
      await db.from("ig_token_status").upsert({
        id: "main", last_ok: false, last_error: erro, updated_at: new Date().toISOString(),
      });
      return json({ ok: false, erro }, 500);
    }

    const expiresAt = new Date(Date.now() + Number(data.expires_in ?? 0) * 1000).toISOString();
    await db.from("ig_token_status").upsert({
      id: "main",
      expires_at: expiresAt,
      last_ok: true,
      last_error: null,
      last_refreshed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    return json({ ok: true, expires_at: expiresAt });
  } catch (e) {
    await db.from("ig_token_status").upsert({ id: "main", last_ok: false, last_error: String(e) });
    return json({ ok: false, erro: String(e) }, 500);
  }
});
