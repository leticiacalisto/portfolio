// O widget lê aqui o resumo da semana. Só responde a quem tem a chave aleatória da pessoa.
import { createClient } from "jsr:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
Deno.serve(async (req) => {
  const k = new URL(req.url).pathname.split("/").pop() ?? "", h = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  if (req.method !== "GET" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(k)) return new Response("{}", { status: 404, headers: h });
  const { data } = await sb.rpc("hab_semana_le", { k });
  return new Response(JSON.stringify(data ?? {}), { status: data ? 200 : 404, headers: h });
});
