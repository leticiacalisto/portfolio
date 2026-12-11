// =====================================================================
// ig-media: lista os posts da conta (com miniatura) pro seletor
// "Em quais posts" do editor.
// Publicar:  supabase functions deploy ig-media
// =====================================================================
import { ENV, graph, json, podeVerPainel } from "../_shared/ig.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  if (!(await podeVerPainel(req))) return json({ erro: "não autorizado" }, 401);
  if (!ENV.IG_TOKEN) return json({ conectado: false, posts: [] });

  const id = ENV.IG_ACCOUNT_ID || "me";
  const campos = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp";
  const posts: any[] = [];
  let next: string | null = `/${id}/media?fields=${campos}&limit=50`;

  // Até 100 posts (2 páginas): suficiente pro seletor
  for (let i = 0; i < 2 && next; i++) {
    const r = await graph(next);
    if (!r.ok) return json({ conectado: false, erro: r.error?.message, posts });
    posts.push(...(r.data?.data ?? []));
    next = r.data?.paging?.next ?? null;
  }

  return json({
    conectado: true,
    posts: posts.map((p) => ({
      id: p.id,
      legenda: (p.caption ?? "").slice(0, 80),
      tipo: p.media_type,
      miniatura: p.thumbnail_url ?? p.media_url ?? null,
      link: p.permalink,
      data: p.timestamp,
    })),
  });
});
