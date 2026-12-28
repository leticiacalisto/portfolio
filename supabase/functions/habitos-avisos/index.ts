// Notificações do Meus hábitos. Quem chama é o banco, com a chave secreta no cabeçalho.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { texto } from "./texto.ts";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") ?? "https://www.leticiacalisto.com", Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);
const igual = (a: string, b: string) => { const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b); if (x.length !== y.length) return false; let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0; };
Deno.serve(async (req) => {
  const k = Deno.env.get("PUSH_KEY") ?? "", r = (j: unknown, s = 200) => new Response(JSON.stringify(j), { status: s, headers: { "content-type": "application/json" } });
  if (req.method !== "POST" || k.length < 32 || !igual(req.headers.get("x-push-key") ?? "", k)) return r({ erro: "nao_autorizado" }, 401);
  const l = (await req.json().catch(() => null))?.l; if (!Array.isArray(l)) return r({ erro: "formato" }, 400);
  const por = new Map<string, any[]>(); for (const x of l) por.set(x.uid, [...(por.get(x.uid) ?? []), x]);
  let enviados = 0, calados = 0; const erros: string[] = [], mortos = new Set<string>();
  for (const [uid, xs] of por) {
    try {
      const { data, error } = await db.rpc("hab_aviso_dados", { q: uid }); if (error) throw error;
      for (const x of xs) {
        const t = texto(x, data); if (!t) { calados++; continue; }
        await Promise.all(data.ap.map(async (a: any) => {
          try { await webpush.sendNotification({ endpoint: a.e, keys: { p256dh: a.p, auth: a.a } }, JSON.stringify(t), { TTL: 6 * 3600, urgency: "high" }); enviados++; }
          catch (e) { const s = (e as any).statusCode; if (s === 404 || s === 410) mortos.add(a.id); else erros.push(String(s ?? "rede")); }
        }));
      }
    } catch (e) { console.error("avisos", (e as Error).message); erros.push("dados"); }
  }
  if (mortos.size) await db.rpc("hab_aviso_morto", { ids: [...mortos] });
  return r({ enviados, calados, erros, removidos: mortos.size });
});
