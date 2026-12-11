// =====================================================================
// _shared/r2.ts: arquivos da aba Publicação no Cloudflare R2 (sem o
// limite de 50 MB do Supabase Storage).
//
// Segredos (Edge Functions > Secrets): R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY
// Opcionais: R2_ACCOUNT_ID, R2_BUCKET, R2_PUBLIC_URL (padrões abaixo)
// =====================================================================
import { AwsClient } from "https://esm.sh/aws4fetch@1.0.20";

const env = (k: string, padrao = "") => (Deno.env.get(k) ?? padrao).trim();

export const R2 = {
  CONTA: env("R2_ACCOUNT_ID", "fc323df91e29511dcd3b80065c7bc641"),
  BUCKET: env("R2_BUCKET", "painel-publicacoes"),
  PUBLICO: env("R2_PUBLIC_URL", "https://pub-66ede4036ed5425fbe75cec1733a7d66.r2.dev").replace(/\/$/, ""),
  ID: env("R2_ACCESS_KEY_ID"),
  SEGREDO: env("R2_SECRET_ACCESS_KEY"),
};

export const r2Configurado = () => !!(R2.ID && R2.SEGREDO);

let cliente: AwsClient | null = null;
function aws() {
  if (!cliente) cliente = new AwsClient({ accessKeyId: R2.ID, secretAccessKey: R2.SEGREDO, service: "s3", region: "auto" });
  return cliente;
}

const enderecoS3 = (chave: string) =>
  `https://${R2.CONTA}.r2.cloudflarestorage.com/${R2.BUCKET}/${chave.split("/").map(encodeURIComponent).join("/")}`;

export const urlPublica = (chave: string) => `${R2.PUBLICO}/${chave.split("/").map(encodeURIComponent).join("/")}`;

// Link assinado pro navegador mandar o arquivo direto pro R2 (vale 1 hora)
export async function linkDeEnvio(chave: string): Promise<string> {
  const req = await aws().sign(new Request(enderecoS3(chave) + "?X-Amz-Expires=3600", { method: "PUT" }), { aws: { signQuery: true } });
  return req.url;
}

export async function apagarR2(chaves: string[]) {
  if (!r2Configurado()) return;
  for (const c of chaves) {
    const r = await aws().fetch(enderecoS3(c), { method: "DELETE" });
    await r.body?.cancel();
  }
}
