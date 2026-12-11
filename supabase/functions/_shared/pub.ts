// =====================================================================
// _shared/pub.ts: peças da publicação automática (YouTube e TikTok).
// O Instagram usa o mesmo token da automação de DM (IG_ACCESS_TOKEN).
//
// Segredos (Edge Functions > Secrets):
//   YT_CLIENT_ID, YT_CLIENT_SECRET            (Google Cloud, OAuth)
//   TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET   (TikTok for Developers)
// Os tokens de cada conta ficam na tabela pub_contas (só a service_role lê).
// =====================================================================
import { db, ENV } from "./ig.ts";

export const PUB = {
  YT_CLIENT_ID: (Deno.env.get("YT_CLIENT_ID") ?? "").trim(),
  YT_CLIENT_SECRET: (Deno.env.get("YT_CLIENT_SECRET") ?? "").trim(),
  TK_CLIENT_KEY: (Deno.env.get("TIKTOK_CLIENT_KEY") ?? "").trim(),
  TK_CLIENT_SECRET: (Deno.env.get("TIKTOK_CLIENT_SECRET") ?? "").trim(),
  // Endereço de volta do "Conectar conta" (cadastre este mesmo link no Google e no TikTok)
  REDIRECT: `${ENV.SUPABASE_URL}/functions/v1/pub-conectar`,
  PAINEL: Deno.env.get("PAINEL_URL") ?? "https://www.leticiacalisto.com/painel.html",
};

export async function lerConta(rede: "yt" | "tk") {
  const { data } = await db.from("pub_contas").select("*").eq("rede", rede).maybeSingle();
  return data;
}

// ---------- YouTube: access token novo a partir do refresh token ----------
export async function tokenYouTube(): Promise<string> {
  const conta = await lerConta("yt");
  if (!conta?.refresh_token) throw new Error("YouTube não conectado (aba Publicação > Contas).");
  if (!PUB.YT_CLIENT_ID || !PUB.YT_CLIENT_SECRET) throw new Error("Faltam os segredos YT_CLIENT_ID e YT_CLIENT_SECRET.");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: PUB.YT_CLIENT_ID,
      client_secret: PUB.YT_CLIENT_SECRET,
      refresh_token: conta.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  const j = await res.json();
  if (!res.ok || !j.access_token) throw new Error("Google recusou o token: " + (j.error_description || j.error || res.status));
  return j.access_token;
}

// ---------- TikTok: usa o token salvo e renova quando vence ----------
export async function tokenTikTok(): Promise<string> {
  const conta = await lerConta("tk");
  if (!conta?.refresh_token) throw new Error("TikTok não conectado (aba Publicação > Contas).");
  const valido = conta.access_token && conta.expira_em && new Date(conta.expira_em).getTime() - Date.now() > 5 * 60 * 1000;
  if (valido) return conta.access_token;
  if (!PUB.TK_CLIENT_KEY || !PUB.TK_CLIENT_SECRET) throw new Error("Faltam os segredos TIKTOK_CLIENT_KEY e TIKTOK_CLIENT_SECRET.");
  const res = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: PUB.TK_CLIENT_KEY,
      client_secret: PUB.TK_CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: conta.refresh_token,
    }),
  });
  const j = await res.json();
  if (!res.ok || !j.access_token) throw new Error("TikTok recusou renovar o token: " + (j.error_description || j.error || res.status));
  await salvarTokensTikTok(j, conta.conta_nome, conta.conta_id);
  return j.access_token;
}

export async function salvarTokensTikTok(j: any, nome?: string | null, id?: string | null) {
  await db.from("pub_contas").upsert({
    rede: "tk",
    conta_nome: nome ?? null,
    conta_id: id ?? j.open_id ?? null,
    access_token: j.access_token,
    refresh_token: j.refresh_token,
    expira_em: new Date(Date.now() + Number(j.expires_in ?? 0) * 1000).toISOString(),
    refresh_expira_em: j.refresh_expires_in ? new Date(Date.now() + Number(j.refresh_expires_in) * 1000).toISOString() : null,
    atualizado_em: new Date().toISOString(),
  });
}

// Tamanho do arquivo pelo link (HEAD); cai pro GET com Range se o HEAD não disser
export async function tamanhoArquivo(url: string): Promise<number> {
  const h = await fetch(url, { method: "HEAD" });
  const n = Number(h.headers.get("content-length") ?? 0);
  if (n > 0) return n;
  const g = await fetch(url, { headers: { Range: "bytes=0-0" } });
  const faixa = g.headers.get("content-range") ?? ""; // bytes 0-0/12345
  await g.body?.cancel();
  return Number(faixa.split("/")[1] ?? 0);
}
