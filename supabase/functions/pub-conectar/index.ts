// =====================================================================
// pub-conectar: "Conectar conta" do YouTube e do TikTok, e o estado das
// três contas pra aba Publicação.
// Publicar:  supabase functions deploy pub-conectar --no-verify-jwt
// (precisa ser pública porque o Google e o TikTok voltam pra cá depois do
//  login; as ações do painel conferem o login da pessoa aqui dentro)
//
//   GET ?acao=status                -> estado das contas (painel logado)
//   GET ?acao=url&rede=yt|tk        -> link pra autorizar (painel logado)
//   GET ?code=...&state=...         -> volta do Google/TikTok: troca o código
//                                      pelos tokens e devolve pro painel
// =====================================================================
import { db, ENV, graph, json, podeVerPainel } from "../_shared/ig.ts";
import { lerConta, PUB, salvarTokensTikTok } from "../_shared/pub.ts";

const ESCOPO_YT = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly";
const ESCOPO_TK = "user.info.basic,user.info.profile,user.info.stats,video.list,video.upload,video.publish";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  const url = new URL(req.url);

  // ---------- Volta do login no Google / TikTok ----------
  if (url.searchParams.get("state")) return await voltaDoLogin(url);

  // ---------- Daqui pra baixo, só o painel logado ----------
  if (!(await podeVerPainel(req))) return json({ erro: "não autorizado" }, 401);
  const acao = url.searchParams.get("acao");

  if (acao === "status") {
    const [yt, tk] = await Promise.all([lerConta("yt"), lerConta("tk")]);
    let igNome: string | null = null;
    if (ENV.IG_TOKEN) {
      const r = await graph(`/${ENV.IG_ACCOUNT_ID || "me"}?fields=username`);
      if (r.ok) igNome = r.data.username;
    }
    return json({
      ig: { configurado: !!ENV.IG_TOKEN, conectado: !!igNome, nome: igNome },
      yt: { configurado: !!(PUB.YT_CLIENT_ID && PUB.YT_CLIENT_SECRET), conectado: !!yt?.refresh_token, nome: yt?.conta_nome ?? null },
      tk: {
        configurado: !!(PUB.TK_CLIENT_KEY && PUB.TK_CLIENT_SECRET), conectado: !!tk?.refresh_token, nome: tk?.conta_nome ?? null,
        vence: tk?.refresh_expira_em ?? null,
      },
      redirect: PUB.REDIRECT,
    });
  }

  if ((acao === "url" || acao === "desconectar") && !(await podeVerPainel(req, "escrever"))) return json({ erro: "sem permissão de edição" }, 403);

  if (acao === "url") {
    const rede = url.searchParams.get("rede");
    if (rede !== "yt" && rede !== "tk") return json({ erro: "rede inválida" }, 400);
    if (rede === "yt" && !PUB.YT_CLIENT_ID) return json({ erro: "Falta o segredo YT_CLIENT_ID no Supabase." }, 400);
    if (rede === "tk" && !PUB.TK_CLIENT_KEY) return json({ erro: "Falta o segredo TIKTOK_CLIENT_KEY no Supabase." }, 400);
    const estado = crypto.randomUUID().replace(/-/g, "");
    await db.from("pub_oauth").delete().lt("criado_em", new Date(Date.now() - 864e5).toISOString());
    await db.from("pub_oauth").insert({ estado, rede });
    const link = rede === "yt"
      ? "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
          client_id: PUB.YT_CLIENT_ID, redirect_uri: PUB.REDIRECT, response_type: "code",
          scope: ESCOPO_YT, access_type: "offline", prompt: "consent", state: estado,
        })
      : "https://www.tiktok.com/v2/auth/authorize/?" + new URLSearchParams({
          client_key: PUB.TK_CLIENT_KEY, redirect_uri: PUB.REDIRECT, response_type: "code",
          scope: ESCOPO_TK, state: estado,
        });
    return json({ link });
  }

  if (acao === "desconectar") {
    const rede = url.searchParams.get("rede");
    if (rede === "yt" || rede === "tk") await db.from("pub_contas").delete().eq("rede", rede);
    return json({ ok: true });
  }

  return json({ erro: "ação inválida" }, 400);
});

// ---------------------------------------------------------------------
async function voltaDoLogin(url: URL): Promise<Response> {
  const voltar = (q: string) => new Response(null, { status: 302, headers: { Location: `${PUB.PAINEL}?publicacao=${q}` } });
  const estado = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code");

  // Confere se o login começou pelo painel há menos de 15 minutos
  const { data: reg } = await db.from("pub_oauth").select("*").eq("estado", estado).maybeSingle();
  await db.from("pub_oauth").delete().eq("estado", estado);
  if (!reg || Date.now() - new Date(reg.criado_em).getTime() > 15 * 60 * 1000) return voltar("expirou");
  if (!code) return voltar("cancelado");

  try {
    if (reg.rede === "yt") {
      const r = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code, client_id: PUB.YT_CLIENT_ID, client_secret: PUB.YT_CLIENT_SECRET,
          redirect_uri: PUB.REDIRECT, grant_type: "authorization_code",
        }),
      });
      const j = await r.json();
      if (!r.ok || !j.refresh_token) throw new Error(j.error_description || j.error || "sem refresh_token");
      let nome: string | null = null, id: string | null = null;
      const c = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { Authorization: `Bearer ${j.access_token}` } });
      const cj = await c.json().catch(() => ({}));
      if (cj.items?.[0]) { nome = cj.items[0].snippet?.title ?? null; id = cj.items[0].id; }
      await db.from("pub_contas").upsert({
        rede: "yt", conta_nome: nome, conta_id: id, refresh_token: j.refresh_token,
        access_token: null, expira_em: null, atualizado_em: new Date().toISOString(),
      });
      return voltar("yt-ok");
    }

    // TikTok
    const r = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: PUB.TK_CLIENT_KEY, client_secret: PUB.TK_CLIENT_SECRET, code,
        grant_type: "authorization_code", redirect_uri: PUB.REDIRECT,
      }),
    });
    const j = await r.json();
    if (!r.ok || !j.access_token) throw new Error(j.error_description || j.error || "sem token");
    let nome: string | null = null;
    const u = await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name", { headers: { Authorization: `Bearer ${j.access_token}` } });
    const uj = await u.json().catch(() => ({}));
    nome = uj.data?.user?.display_name ?? null;
    await salvarTokensTikTok(j, nome, j.open_id);
    return voltar("tk-ok");
  } catch (e) {
    console.error("Falha ao conectar", reg.rede, e);
    return voltar(reg.rede + "-erro");
  }
}
