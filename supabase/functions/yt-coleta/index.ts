// =====================================================================
// yt-coleta: guarda o histórico do canal e dos vídeos pra aba YouTube.
// Publicar:  supabase functions deploy yt-coleta --no-verify-jwt
// Quem chama:
//   - pg_cron todo dia cedo (header x-sched-key = SCHED_SECRET)
//   - o botão "Atualizar agora" da aba (login do painel com permissão de edição)
//
// A YouTube Data API dá o total de AGORA: inscritos, views e vídeos do canal
// e, em cada vídeo, views, curtidas e comentários. O crescimento por dia sai
// da diferença entre os retratos guardados em yt_conta_diaria.
// Usa a conexão da aba Publicação (pub_contas, rede "yt").
// =====================================================================
import { checkSchedSecret, db, json, podeVerPainel } from "../_shared/ig.ts";
import { tokenYouTube } from "../_shared/pub.ts";

const YT = "https://www.googleapis.com/youtube/v3";
const FUSO = 3 * 3600 * 1000;
const hojeBR = () => new Date(Date.now() - FUSO).toISOString().slice(0, 10);
const SHORT_MAX_S = 180; // Shorts vão até 3 minutos

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  const autorizado = checkSchedSecret(req) || (await podeVerPainel(req, "escrever"));
  if (!autorizado) return json({ erro: "não autorizado" }, 401);
  try {
    const token = await tokenYouTube();
    const canal = await coletarCanal(token);
    const videos = await coletarVideos(token, canal.uploads);
    const { error } = await db.from("yt_conta_diaria").upsert({
      dia: hojeBR(), seguidores: canal.inscritos, views_total: canal.views, videos: canal.videos,
      curtidas: videos.curtidas, atualizado: new Date().toISOString(),
    });
    if (error) throw new Error("Não consegui gravar yt_conta_diaria: " + error.message);
    return json({ ok: true, nome: canal.nome, inscritos: canal.inscritos, views: canal.views, videos_lidos: videos.n });
  } catch (e) {
    console.error("yt-coleta", e);
    return json({ ok: false, erro: String((e as Error)?.message ?? e) }, 500);
  }
});

async function yt(caminho: string, token: string) {
  const r = await fetch(YT + caminho, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const motivo = j.error?.errors?.[0]?.reason ?? r.status;
    const dica = motivo === "insufficientPermissions" ? " Reconecte o YouTube na aba Publicação > Contas." : "";
    throw new Error(`YouTube recusou (${motivo}): ${j.error?.message ?? ""}${dica}`);
  }
  return j;
}

async function coletarCanal(token: string) {
  const j = await yt("/channels?part=snippet,statistics,contentDetails&mine=true", token);
  const c = j.items?.[0];
  if (!c) throw new Error("Não achei o canal dessa conta do YouTube.");
  const s = c.statistics ?? {};
  return {
    nome: c.snippet?.title ?? null,
    uploads: c.contentDetails?.relatedPlaylists?.uploads as string,
    inscritos: s.hiddenSubscriberCount ? null : Number(s.subscriberCount ?? 0),
    views: Number(s.viewCount ?? 0),
    videos: Number(s.videoCount ?? 0),
  };
}

// "PT1M5S" -> 65
function segundos(iso: string | undefined): number | null {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso ?? "");
  if (!m) return null;
  return (+(m[1] ?? 0)) * 86400 + (+(m[2] ?? 0)) * 3600 + (+(m[3] ?? 0)) * 60 + (+(m[4] ?? 0));
}

const norm = (s: string) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// Mesmo chute de série das abas Instagram e TikTok (ids das etiquetas da linha editorial)
function chutarSerie(texto: string): string | null {
  const t = norm(texto);
  if (/(^|\s|#)publi(\b|$)|#publicidade|parceria paga|#ad\b/.test(t)) return "publi";
  if (/ap da le|#apdale|reforma|\bobra\b|\bape\b|\bapartamento/.test(t)) return "ap-da-le";
  if (/meu sistema|#meusistema|comenta sistema|\bclaude\b|\bpainel\b|\bcrm\b|inteligencia artificial|\bia\b/.test(t)) return "meu-sistema";
  if (/ugc do zero|#ugcdozero/.test(t)) return "ugc-do-zero";
  if (/\bcase\b|briefing|para marcas|pra marcas|portfolio no link|antes e depois/.test(t)) return "vitrine";
  return null;
}

async function coletarVideos(token: string, uploads: string) {
  // 1. ids dos vídeos do canal (playlist de uploads, 50 por página, até 500)
  const ids: string[] = [];
  let pagina = "";
  for (let i = 0; i < 10 && uploads; i++) {
    const j = await yt(`/playlistItems?part=contentDetails&maxResults=50&playlistId=${uploads}${pagina ? "&pageToken=" + pagina : ""}`, token);
    for (const it of j.items ?? []) if (it.contentDetails?.videoId) ids.push(it.contentDetails.videoId);
    if (!j.nextPageToken) break;
    pagina = j.nextPageToken;
  }
  // 2. números de cada vídeo, 50 por chamada
  const lidos: any[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const j = await yt(`/videos?part=snippet,statistics,contentDetails,status&id=${ids.slice(i, i + 50).join(",")}`, token);
    lidos.push(...(j.items ?? []));
  }
  const { data: antes } = ids.length
    ? await db.from("yt_videos").select("video_id, serie, serie_auto").in("video_id", ids)
    : { data: [] as any[] };
  const mapa = new Map((antes ?? []).map((x: any) => [x.video_id, x]));
  const agora = new Date().toISOString();
  const linhas = lidos.map((v) => {
    const id = String(v.id);
    const velho: any = mapa.get(id);
    const sn = v.snippet ?? {}, st = v.statistics ?? {};
    const dur = segundos(v.contentDetails?.duration);
    const short = dur !== null && dur <= SHORT_MAX_S;
    const th = sn.thumbnails ?? {};
    return {
      video_id: id,
      publicado_em: sn.publishedAt ?? null,
      titulo: sn.title ?? null,
      legenda: sn.description ?? "",
      link: short ? `https://youtube.com/shorts/${id}` : `https://youtu.be/${id}`,
      capa: (th.high ?? th.medium ?? th.default ?? {}).url ?? null,
      duracao: dur,
      formato: short ? "short" : "video",
      privacidade: v.status?.privacyStatus ?? null,
      views: st.viewCount != null ? Number(st.viewCount) : null,
      curtidas: st.likeCount != null ? Number(st.likeCount) : null,
      comentarios: st.commentCount != null ? Number(st.commentCount) : null,
      serie: velho && velho.serie_auto === false ? velho.serie : (velho?.serie ?? chutarSerie((sn.title ?? "") + " " + (sn.description ?? ""))),
      serie_auto: velho ? velho.serie_auto : true,
      metricas_em: agora,
    };
  });
  for (let i = 0; i < linhas.length; i += 100) {
    const { error } = await db.from("yt_videos").upsert(linhas.slice(i, i + 100));
    if (error) throw new Error("Não consegui gravar yt_videos: " + error.message);
  }
  return { n: linhas.length, curtidas: linhas.reduce((s, v) => s + Number(v.curtidas ?? 0), 0) };
}
