// =====================================================================
// ig-insights: métricas pro dashboard (seguidores, novos por dia, alcance).
// Chamada pelo painel com o login da pessoa (verify JWT ligado, padrão).
// Publicar:  supabase functions deploy ig-insights
// =====================================================================
import { ENV, graph, json, podeVerPainel } from "../_shared/ig.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  if (!(await podeVerPainel(req))) return json({ erro: "não autorizado" }, 401);
  if (!ENV.IG_TOKEN) return json({ conectado: false, erro: "Instagram não conectado" });

  // Seguidores atuais
  const perfil = await graph(`/${ENV.IG_ACCOUNT_ID || "me"}?fields=username,followers_count,media_count`);
  if (!perfil.ok) return json({ conectado: false, erro: perfil.error?.message });

  // Últimos 15 dias (a API aceita no máximo ~30 por chamada)
  const ate = Math.floor(Date.now() / 1000);
  const desde = ate - 15 * 24 * 3600;
  const id = ENV.IG_ACCOUNT_ID || "me";

  const [seg, alc] = await Promise.all([
    graph(`/${id}/insights?metric=follower_count&period=day&since=${desde}&until=${ate}`),
    graph(`/${id}/insights?metric=reach&period=day&since=${desde}&until=${ate}`),
  ]);

  const serie = (r: any) =>
    (r.ok ? r.data?.data?.[0]?.values ?? [] : []).map((v: any) => ({
      dia: String(v.end_time ?? "").slice(0, 10),
      valor: Number(v.value ?? 0),
    }));

  return json({
    conectado: true,
    username: perfil.data.username,
    seguidores: perfil.data.followers_count ?? 0,
    posts: perfil.data.media_count ?? 0,
    novos_por_dia: serie(seg),
    alcance_por_dia: serie(alc),
    // motivo, quando a Meta recusa os gráficos (ex.: falta a permissão de insights)
    erro_graficos: (!seg.ok ? seg.error?.message : null) || (!alc.ok ? alc.error?.message : null) || null,
  });
});
