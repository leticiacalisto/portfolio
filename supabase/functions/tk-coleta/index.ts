// =====================================================================
// tk-coleta: guarda o histórico do perfil e dos vídeos pra aba TikTok.
// Publicar:  supabase functions deploy tk-coleta --no-verify-jwt
// Quem chama:
//   - pg_cron todo dia cedo (header x-sched-key = SCHED_SECRET)
//   - o botão "Atualizar agora" da aba (login do painel com permissão de edição)
//
// A API do TikTok (Display API) só entrega o total de AGORA: seguidores,
// curtidas, vídeos e, em cada vídeo, views, curtidas, comentários e
// compartilhamentos. O crescimento por dia sai da diferença entre os
// retratos guardados em tk_conta_diaria.
// Usa a conexão da aba Publicação (pub_contas, rede "tk").
// =====================================================================
import { checkSchedSecret, db, json, podeVerPainel } from "../_shared/ig.ts";
import { tokenTikTok } from "../_shared/pub.ts";

const TK = "https://open.tiktokapis.com/v2";
const FUSO = 3 * 3600 * 1000;
const hojeBR = () => new Date(Date.now() - FUSO).toISOString().slice(0, 10);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  const autorizado = checkSchedSecret(req) || (await podeVerPainel(req, "escrever"));
  if (!autorizado) return json({ erro: "não autorizado" }, 401);
  try {
    const token = await tokenTikTok();
    const perfil = await coletarPerfil(token);
    const videos = await coletarVideos(token);
    const { error } = await db.from("tk_conta_diaria").upsert({
      dia: hojeBR(), ...perfil.linha, views_total: videos.viewsTotal, atualizado: new Date().toISOString(),
    });
    if (error) throw new Error("Não consegui gravar tk_conta_diaria: " + error.message);
    return json({ ok: true, nome: perfil.nome, ...perfil.linha, videos_lidos: videos.n, views_total: videos.viewsTotal });
  } catch (e) {
    console.error("tk-coleta", e);
    return json({ ok: false, erro: String((e as Error)?.message ?? e) }, 500);
  }
});

async function tk(caminho: string, token: string, corpo?: unknown) {
  const r = await fetch(TK + caminho, {
    method: corpo ? "POST" : "GET",
    headers: { Authorization: `Bearer ${token}`, ...(corpo ? { "Content-Type": "application/json" } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || (j.error?.code && j.error.code !== "ok")) {
    const cod = j.error?.code ?? r.status;
    const dica = cod === "scope_not_authorized" ? " Reconecte o TikTok na aba Publicação > Contas pra liberar as permissões novas." : "";
    throw new Error(`TikTok recusou (${cod}): ${j.error?.message ?? ""}${dica}`);
  }
  return j.data ?? {};
}

async function coletarPerfil(token: string) {
  const campos = "open_id,display_name,username,follower_count,following_count,likes_count,video_count";
  const d = await tk(`/user/info/?fields=${campos}`, token);
  const u = d.user ?? {};
  return {
    nome: u.display_name ?? u.username ?? null,
    linha: { seguidores: u.follower_count ?? null, seguindo: u.following_count ?? null, curtidas: u.likes_count ?? null, videos: u.video_count ?? null },
  };
}

const norm = (s: string) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// Mesmo chute de série da aba Instagram (ids das etiquetas da linha editorial)
function chutarSerie(legenda: string): string | null {
  const t = norm(legenda);
  if (/(^|\s|#)publi(\b|$)|#publicidade|parceria paga|#ad\b/.test(t)) return "publi";
  if (/ap da le|#apdale|reforma|\bobra\b|\bape\b|\bapartamento/.test(t)) return "ap-da-le";
  if (/meu sistema|#meusistema|comenta sistema|\bclaude\b|\bpainel\b|\bcrm\b|inteligencia artificial|\bia\b/.test(t)) return "meu-sistema";
  if (/ugc do zero|#ugcdozero/.test(t)) return "ugc-do-zero";
  if (/\bcase\b|briefing|para marcas|pra marcas|portfolio no link|antes e depois/.test(t)) return "vitrine";
  return null;
}

async function coletarVideos(token: string) {
  const campos = "id,create_time,cover_image_url,share_url,video_description,title,duration,view_count,like_count,comment_count,share_count";
  const lidos: any[] = [];
  let cursor: number | undefined;
  for (let pagina = 0; pagina < 15; pagina++) { // até 300 vídeos
    const d = await tk(`/video/list/?fields=${campos}`, token, { max_count: 20, ...(cursor ? { cursor } : {}) });
    lidos.push(...(d.videos ?? []));
    if (!d.has_more || !d.cursor) break;
    cursor = d.cursor;
  }
  const ids = lidos.map((v) => String(v.id));
  const { data: antes } = ids.length
    ? await db.from("tk_videos").select("video_id, serie, serie_auto").in("video_id", ids)
    : { data: [] as any[] };
  const mapa = new Map((antes ?? []).map((x: any) => [x.video_id, x]));
  const agora = new Date().toISOString();
  const linhas = lidos.map((v) => {
    const id = String(v.id);
    const velho: any = mapa.get(id);
    const legenda = v.video_description ?? "";
    return {
      video_id: id,
      publicado_em: v.create_time ? new Date(v.create_time * 1000).toISOString() : null,
      legenda, titulo: v.title ?? null, link: v.share_url ?? null, capa: v.cover_image_url ?? null,
      duracao: v.duration ?? null, views: v.view_count ?? null, curtidas: v.like_count ?? null,
      comentarios: v.comment_count ?? null, compartilhamentos: v.share_count ?? null,
      serie: velho && velho.serie_auto === false ? velho.serie : (velho?.serie ?? chutarSerie(legenda)),
      serie_auto: velho ? velho.serie_auto : true,
      metricas_em: agora,
    };
  });
  for (let i = 0; i < linhas.length; i += 100) {
    const { error } = await db.from("tk_videos").upsert(linhas.slice(i, i + 100));
    if (error) throw new Error("Não consegui gravar tk_videos: " + error.message);
  }
  return { n: linhas.length, viewsTotal: linhas.reduce((s, v) => s + Number(v.views ?? 0), 0) };
}
