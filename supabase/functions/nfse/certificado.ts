// Abre o certificado A1 (.pfx/.p12) com o node-forge e monta o assinador.
// A chave privada fica só em memória, dentro da função; nunca vai pro banco
// nem pro navegador.
import type { Algoritmo, Assinador } from "./nfse-xml.ts";

// deno-lint-ignore no-explicit-any
type Forge = any;

export interface CertificadoA1 {
  assinador: Assinador;
  chavePem: string;
  certPem: string;     // titular + cadeia (para o mTLS)
  titular: string;
  cnpj: string | null;
  validoDe: Date;
  validoAte: Date;
}

export function abrirPfx(forge: Forge, pfxBase64: string, senha: string): CertificadoA1 {
  let p12;
  try {
    const der = forge.util.decode64(pfxBase64.replace(/\s+/g, ""));
    p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(der), senha);
  } catch {
    // mensagem genérica de propósito: não repete a senha
    throw new Error("Não consegui abrir o certificado: senha incorreta ou arquivo .pfx inválido.");
  }
  const o = forge.pki.oids;
  const bolsasChave = [
    ...(p12.getBags({ bagType: o.pkcs8ShroudedKeyBag })[o.pkcs8ShroudedKeyBag] ?? []),
    ...(p12.getBags({ bagType: o.keyBag })[o.keyBag] ?? []),
  ];
  const chave = bolsasChave.find((b: Forge) => b.key)?.key;
  if (!chave) throw new Error("O .pfx não tem chave privada.");
  const certs = (p12.getBags({ bagType: o.certBag })[o.certBag] ?? []).map((b: Forge) => b.cert).filter(Boolean);
  const modulo = chave.n.toString(16);
  const cert = certs.find((c: Forge) => c.publicKey.n.toString(16) === modulo);
  if (!cert) throw new Error("Nenhum certificado do .pfx corresponde à chave privada.");

  const cn = String(cert.subject.getField("CN")?.value ?? "");
  // e-CNPJ ICP-Brasil: "RAZAO SOCIAL:12345678000199"
  const cnpj = cn.match(/:(\d{14})$/)?.[1] ?? null;
  const derCert = forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes();

  const md = (alg: Algoritmo) => (alg === "sha256" ? forge.md.sha256.create() : forge.md.sha1.create());
  const assinador: Assinador = {
    certificadoB64: forge.util.encode64(derCert),
    digest(texto, alg) {
      const m = md(alg);
      m.update(texto, "utf8");
      return forge.util.encode64(m.digest().getBytes());
    },
    assinar(texto, alg) {
      const m = md(alg);
      m.update(texto, "utf8");
      return forge.util.encode64(chave.sign(m));
    },
  };

  return {
    assinador,
    chavePem: forge.pki.privateKeyToPem(chave),
    certPem: [cert, ...certs.filter((c: Forge) => c !== cert)].map((c: Forge) => forge.pki.certificateToPem(c)).join(""),
    titular: cn,
    cnpj,
    validoDe: cert.validity.notBefore,
    validoAte: cert.validity.notAfter,
  };
}
