// =====================================================================
// ig-coleta: guarda o histórico da conta e dos posts pra aba Instagram.
// Publicar:  supabase functions deploy ig-coleta --no-verify-jwt
// Quem chama:
//   - pg_cron todo dia às 6h (header x-sched-key = SCHED_SECRET)
//   - o botão "Atualizar agora" da aba (login do painel com permissão de edição)
//
// Conta (ig_conta_diaria): na 1ª vez busca os últimos 30 dias; depois só
// os últimos 3 (a Meta ainda ajusta os números dos dias recentes).
// Os seguidores de cada dia saem de trás pra frente: o total de hoje menos
// quem entrou e mais quem saiu em cada dia.
//
// Posts (ig_posts): os 50 mais recentes; números de quem tem até 60 dias
// (ou nunca foi medido). A série é chutada pela legenda, a não ser que você
// tenha escolhido na mão (serie_auto = false) ou que o post tenha saído
// pela aba Publicação com série.
// =====================================================================
import { checkSchedSecret, CONTA, db, ENV, graph, json, podeVerPainel } from "../_shared/ig.ts";

const DIA = 86400;
const FUSO = 3 * 3600; // dia do Brasil (UTC-3)

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  const autorizado = checkSchedSecret(req) || (await podeVerPainel(req, "escrever"));
  if (!autorizado) return json({ erro: "não autorizado" }, 401);
  if (!ENV.IG_TOKEN) return json({ erro: "Instagram não conectado" }, 400);

  try {
    const conta = await coletarConta();
    const posts = await coletarPosts();
    return json({ ok: true, ...conta, ...posts });
  } catch (e) {
    console.error("ig-coleta", e);
    return json({ ok: false, erro: String((e as Error)?.message ?? e) }, 500);
  }
});

// ---------------------------------------------------------------------
// CONTA
// ---------------------------------------------------------------------
function inicioDoDia(iso: string) { // "2026-12-11" -> unix da meia-noite no Brasil
  const [a, m, d] = iso.split("-").map(Number);
  return Date.UTC(a, m - 1, d) / 1000 + FUSO;
}
function hojeBR() {
  const d = new Date(Date.now() - FUSO * 1000);
  return d.toISOString().slice(0, 10);
}
function menosDias(iso: string, n: number) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d) - n * DIA * 1000).toISOString().slice(0, 10);
}
const total = (r: any, nome: string) =>
  (r.data?.data ?? []).find((x: any) => x.name === nome)?.total_value?.value ?? null;
const quebra = (r: any, chave: string) => {
  const res = r.data?.data?.[0]?.total_value?.breakdowns?.[0]?.results ?? [];
  return res.find((x: any) => x.dimension_values?.[0] === chave)?.value ?? 0;
};

async function umDia(dia: string) {
  const desde = inicioDoDia(dia);
  const ate = Math.min(desde + DIA, Math.floor(Date.now() / 1000));
  const q = `period=day&metric_type=total_value&since=${desde}&until=${ate}`;
  const [alc, seg, outros] = await Promise.all([
    graph(`/${CONTA}/insights?metric=reach&breakdown=follow_type&${q}`),
    graph(`/${CONTA}/insights?metric=follows_and_unfollows&breakdown=follow_type&${q}`),
    graph(`/${CONTA}/insights?metric=views,accounts_engaged,total_interactions,profile_views,profile_links_taps&${q}`),
  ]);
  if (!alc.ok && !seg.ok) throw new Error("Meta recusou as métricas da conta: " + (alc.error?.message || seg.error?.message));
  const alcSeg = alc.ok ? quebra(alc, "FOLLOWER") : null;
  const alcNao = alc.ok ? quebra(alc, "NON_FOLLOWER") : null;
  return {
    dia,
    entraram: seg.ok ? quebra(seg, "FOLLOWER") : null,       // FOLLOWER = começou a seguir
    sairam: seg.ok ? quebra(seg, "NON_FOLLOWER") : null,     // NON_FOLLOWER = deixou de seguir
    alcance: alc.ok ? (alc.data?.data?.[0]?.total_value?.value ?? (alcSeg ?? 0) + (alcNao ?? 0)) : null,
    alcance_seg: alcSeg,
    alcance_nao_seg: alcNao,
    views: outros.ok ? total(outros, "views") : null,
    contas_engajadas: outros.ok ? total(outros, "accounts_engaged") : null,
    interacoes: outros.ok ? total(outros, "total_interactions") : null,
    visitas_perfil: outros.ok ? total(outros, "profile_views") : null,
    toques_link: outros.ok ? total(outros, "profile_links_taps") : null,
  };
}

async function coletarConta() {
  const perfil = await graph(`/${CONTA}?fields=followers_count`);
  if (!perfil.ok) throw new Error("Meta recusou o perfil: " + perfil.error?.message);
  const seguidoresAgora = Number(perfil.data.followers_count ?? 0);

  const { count } = await db.from("ig_conta_diaria").select("dia", { count: "exact", head: true });
  const quantos = (count ?? 0) < 20 ? 30 : 3;
  const hoje = hojeBR();
  const dias = Array.from({ length: quantos }, (_, i) => menosDias(hoje, i)); // hoje, ontem, ...

  const linhas: any[] = [];
  for (let i = 0; i < dias.length; i += 6) {
    linhas.push(...await Promise.all(dias.slice(i, i + 6).map(umDia)));
  }
  // seguidores no fim de cada dia, de hoje pra trás
  let seg = seguidoresAgora;
  for (const l of linhas) { // já em ordem: hoje primeiro
    l.seguidores = seg;
    seg = seg - (l.entraram ?? 0) + (l.sairam ?? 0);
    l.atualizado = new Date().toISOString();
  }
  // Dias já gravados fora da janela coletada mantêm o seguidores que tinham.
  const { error } = await db.from("ig_conta_diaria").upsert(linhas);
  if (error) throw new Error("Não consegui gravar ig_conta_diaria: " + error.message);
  return { seguidores: seguidoresAgora, dias: linhas.length };
}

// ---------------------------------------------------------------------
// POSTS
// ---------------------------------------------------------------------
const norm = (s: string) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Chute de série pela legenda (ids das etiquetas da linha editorial)
function chutarSerie(legenda: string): string | null {
  const t = norm(legenda);
  if (/(^|\s|#)publi(\b|$)|#publicidade|parceria paga|#ad\b/.test(t)) return "publi";
  if (/ap da le|#apdale|reforma|\bobra\b|\bape\b|\bapartamento/.test(t)) return "ap-da-le";
  if (/meu sistema|#meusistema|comenta sistema|\bclaude\b|\bpainel\b|\bcrm\b|inteligencia artificial|\bia\b/.test(t)) return "meu-sistema";
  if (/ugc do zero|#ugcdozero/.test(t)) return "ugc-do-zero";
  if (/\bcase\b|briefing|para marcas|pra marcas|portfolio no link|antes e depois/.test(t)) return "vitrine";
  return null;
}

async function coletarPosts() {
  const campos = "id,caption,media_type,media_product_type,timestamp,permalink,thumbnail_url,media_url,like_count,comments_count,children{media_type,media_url,thumbnail_url}";
  const r = await graph(`/${CONTA}/media?fields=${encodeURIComponent(campos)}&limit=50`);
  if (!r.ok) throw new Error("Meta recusou a lista de posts: " + r.error?.message);
  const lista: any[] = r.data?.data ?? [];

  const ids = lista.map((m) => m.id);
  const [{ data: existentes }, { data: daPublicacao }] = await Promise.all([
    db.from("ig_posts").select("media_id, serie, serie_auto, metricas_em").in("media_id", ids),
    db.from("pub_posts").select("serie, resultado").not("serie", "is", null),
  ]);
  const antes = new Map((existentes ?? []).map((x: any) => [x.media_id, x]));
  const seriePub = new Map<string, string>();
  for (const p of daPublicacao ?? []) { const id = p.resultado?.ig?.id; if (id) seriePub.set(String(id), p.serie); }

  const limite = Date.now() - 60 * DIA * 1000;
  const linhas: any[] = [];
  for (let i = 0; i < lista.length; i += 5) {
    linhas.push(...await Promise.all(lista.slice(i, i + 5).map(async (m) => {
      const reel = m.media_product_type === "REELS";
      const formato = reel ? "reel" : m.media_type === "CAROUSEL_ALBUM" ? "carrossel" : m.media_type === "VIDEO" ? "video" : "foto";
      const primeiro = m.children?.data?.[0];
      const linha: any = {
        media_id: m.id,
        publicado_em: m.timestamp,
        formato,
        legenda: m.caption ?? "",
        link: m.permalink,
        miniatura: m.thumbnail_url || m.media_url || primeiro?.thumbnail_url || primeiro?.media_url || null,
        curtidas: m.like_count ?? null,
        comentarios: m.comments_count ?? null,
        atualizado: new Date().toISOString(),
      };
      const velho = antes.get(m.id);
      if (seriePub.has(m.id)) { linha.serie = seriePub.get(m.id); linha.serie_auto = false; }
      else if (!velho || velho.serie_auto) { linha.serie = chutarSerie(linha.legenda); linha.serie_auto = true; }

      const recente = new Date(m.timestamp).getTime() > limite;
      if (recente || !velho?.metricas_em) {
        const metr = reel
          ? "reach,views,saved,shares,total_interactions,ig_reels_avg_watch_time"
          : "reach,views,saved,shares,total_interactions,follows,profile_visits";
        let ins = await graph(`/${m.id}/insights?metric=${metr}`);
        if (!ins.ok) ins = await graph(`/${m.id}/insights?metric=reach,views,saved,shares,total_interactions`);
        if (ins.ok) {
          const v = (n: string) => (ins.data?.data ?? []).find((x: any) => x.name === n)?.values?.[0]?.value ?? null;
          Object.assign(linha, {
            alcance: v("reach"), views: v("views"), salvos: v("saved"), compartilhamentos: v("shares"),
            interacoes: v("total_interactions"), seguidores_ganhos: v("follows"), visitas_perfil: v("profile_visits"),
            tempo_medio_ms: v("ig_reels_avg_watch_time"), metricas_em: new Date().toISOString(),
          });
        }
      }
      return linha;
    })));
  }
  // upsert em grupos com as mesmas colunas (o PostgREST exige chaves iguais)
  const grupos = new Map<string, any[]>();
  for (const l of linhas) { const k = Object.keys(l).sort().join(","); (grupos.get(k) ?? grupos.set(k, []).get(k)!).push(l); }
  for (const g of grupos.values()) {
    const { error } = await db.from("ig_posts").upsert(g);
    if (error) throw new Error("Não consegui gravar ig_posts: " + error.message);
  }
  return { posts: linhas.length };
}
