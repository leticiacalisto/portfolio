// =====================================================================
// pub-upload: o painel pede aqui um link assinado e manda o vídeo direto
// pro Cloudflare R2 (sem passar pelo limite de 50 MB do Supabase).
//
//   POST { acao: "url", nome, tipo, tamanho } -> { envio, chave, publica }
//        (recusa se o arquivo fizer o bucket passar de 9 GB)
//   POST { acao: "uso" }                -> { bytes, arquivos, limite, gratis }
//   POST { acao: "apagar", chaves: [] } -> { ok }
//   POST { acao: "status" }             -> { configurado }
// =====================================================================
import { json, podeVerPainel } from "../_shared/ig.ts";
import { apagarR2, GRATIS_BYTES, LIMITE_BYTES, linkDeEnvio, r2Configurado, urlPublica, usoR2 } from "../_shared/r2.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  if (!(await podeVerPainel(req, "escrever"))) return json({ erro: "sem permissão de edição" }, 403);
  const corpo = await req.json().catch(() => ({}));

  if (corpo.acao === "status") return json({ configurado: r2Configurado() });
  if (!r2Configurado()) return json({ erro: "Faltam os segredos R2_ACCESS_KEY_ID e R2_SECRET_ACCESS_KEY no Supabase.", configurado: false }, 400);

  if (corpo.acao === "uso") return json({ ...(await usoR2()), limite: LIMITE_BYTES, gratis: GRATIS_BYTES });

  if (corpo.acao === "url") {
    const tamanho = Number(corpo.tamanho);
    if (!(tamanho > 0)) return json({ erro: "Falta o tamanho do arquivo." }, 400);
    const uso = await usoR2();
    if (uso.bytes + tamanho > LIMITE_BYTES) {
      const gb = (n: number) => (n / 1024 ** 3).toFixed(2).replace(".", ",");
      return json({ erro: `O espaço do Cloudflare está em ${gb(uso.bytes)} GB e este arquivo tem ${gb(tamanho)} GB. A trava é 9 GB, pra nunca chegar nos 10 GB do grátis. Apague posts antigos da fila ou publicados pra liberar espaço.`, cheio: true }, 409);
    }
    const limpo = String(corpo.nome || "arquivo").normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-zA-Z0-9.]+/g, "-").toLowerCase().slice(-80) || "arquivo";
    const chave = crypto.randomUUID() + "/" + limpo;
    return json({ envio: await linkDeEnvio(chave), chave, publica: urlPublica(chave) });
  }

  if (corpo.acao === "apagar") {
    const chaves = (Array.isArray(corpo.chaves) ? corpo.chaves : [])
      .filter((c: unknown) => typeof c === "string" && /^[0-9a-f-]{36}\/[a-z0-9.-]+$/.test(c));
    await apagarR2(chaves);
    return json({ ok: true, apagados: chaves.length });
  }

  return json({ erro: "ação inválida" }, 400);
});
