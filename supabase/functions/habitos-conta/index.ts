// Cria conta com convite e troca senha com código. A chave de serviço fica só aqui, no servidor.
import { createClient } from "jsr:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const OK = ["https://www.leticiacalisto.com", "https://leticiacalisto.com"];
Deno.serve(async (req) => {
  const o = req.headers.get("origin") ?? "";
  const h = { "Access-Control-Allow-Origin": OK.includes(o) ? o : OK[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Vary": "Origin", "Content-Type": "application/json" };
  const r = (j: unknown, s = 200) => new Response(JSON.stringify(j), { status: s, headers: h });
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  if (req.method !== "POST") return r({ erro: "metodo" }, 405);
  try {
    const b = await req.json(), s = (x: unknown, n: number) => typeof x === "string" ? x.trim().slice(0, n) : "";
    const email = s(b.email, 160).toLowerCase(), senha = typeof b.senha === "string" ? b.senha : "";
    if (!/^\S+@\S+\.\S+$/.test(email) || senha.length < 8 || senha.length > 72) return r({ erro: "senha" });
    if (b.acao === "criar") {
      const nome = s(b.nome, 60), cod = s(b.convite, 20);
      if (!nome) return r({ erro: "nome" });
      const v = await sb.rpc("hab_convite_vale", { cod });
      if (v.error) return r({ erro: v.error.message === "muitas_tentativas" ? "tentativas" : "servidor" });
      if (!v.data?.ok) return r({ erro: "convite" });
      const c = await sb.auth.admin.createUser({ email, password: senha, email_confirm: true });
      if (c.error) return r({ erro: c.error.code === "email_exists" ? "existe" : c.error.code === "weak_password" ? "senha" : "servidor" });
      const n = await sb.rpc("hab_conta_nova", { q: c.data.user!.id, n: nome, cod });
      if (n.error) { await sb.auth.admin.deleteUser(c.data.user!.id); return r({ erro: n.error.message === "aluna" ? "existe" : "convite" }); }
      return r({ ok: true });
    }
    if (b.acao === "trocar") {
      const t = await sb.rpc("hab_troca_vale", { mail: email, cod: s(b.codigo, 20) });
      if (t.error) return r({ erro: t.error.message === "muitas_tentativas" ? "tentativas" : "servidor" });
      if (!t.data) return r({ erro: "codigo" });
      const u = await sb.auth.admin.updateUserById(t.data, { password: senha });
      return r(u.error ? { erro: u.error.code === "weak_password" ? "senha" : "servidor" } : { ok: true });
    }
    return r({ erro: "acao" }, 400);
  } catch (_) { return r({ erro: "servidor" }, 500); }
});
