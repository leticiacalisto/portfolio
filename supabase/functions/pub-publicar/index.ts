// =====================================================================
// pub-publicar: o robô que PUBLICA. Chamado pelo pg_cron a cada minuto.
// Protegido pelo header x-sched-key = SCHED_SECRET.
// Publicar:  supabase functions deploy pub-publicar --no-verify-jwt
//
// Pega os posts "agendado" cuja hora chegou (e os "publicando" que ainda
// estão no meio do caminho) e anda um passo em cada rede:
//   Instagram: cria o container -> espera a Meta processar -> publica.
//   YouTube:   envia o vídeo (upload retomável) numa tacada só.
//   TikTok:    envia o vídeo (FILE_UPLOAD) -> acompanha o status.
// Cada rede guarda o próprio andamento em resultado.<rede>, então se uma
// falhar as outras seguem, e nada é publicado duas vezes.
// =====================================================================
import { checkSchedSecret, db, ENV, graph, json, TOKEN_FACEBOOK } from "../_shared/ig.ts";
import { tamanhoArquivo, tokenTikTok, tokenYouTube } from "../_shared/pub.ts";
import { apagarR2 } from "../_shared/r2.ts";

type Midia = { path?: string; url: string; tipo: "video" | "image"; tamanho?: number };
type Post = {
  id: string; redes: string[]; formato: string; legenda: string; yt_titulo: string | null;
  opcoes: Record<string, any>; midias: Midia[]; capa_url: string | null;
  status: string; resultado: Record<string, any>; agendado_para: string; updated_at: string;
};
type Estado = Record<string, any> & { status: "pendente" | "processando" | "enviando" | "ok" | "erro" };

const LIMITE_PUBLICANDO_MS = 3 * 3600 * 1000; // desiste depois de 3h no meio do caminho

Deno.serve(async (req) => {
  if (!checkSchedSecret(req)) return json({ erro: "não autorizado" }, 401);

  const agora = new Date().toISOString();
  const { data: posts } = await db.from("pub_posts").select("*")
    .or(`and(status.eq.agendado,agendado_para.lte.${agora}),status.eq.publicando`)
    .order("agendado_para", { ascending: true }).limit(5);

  const resumo: Record<string, string> = {};
  for (const p of (posts ?? []) as Post[]) {
    // Trava: só um robô mexe neste post por vez
    if (p.status === "agendado") {
      const { data: peguei } = await db.from("pub_posts").update({ status: "publicando" })
        .eq("id", p.id).eq("status", "agendado").select("id");
      if (!peguei?.length) continue;
    }
    resumo[p.id] = await andar(p);
  }

  await limparArquivosAntigos();
  return json({ processados: resumo });
});

// ---------------------------------------------------------------------
async function andar(p: Post): Promise<string> {
  const res: Record<string, Estado> = { ...(p.resultado ?? {}) };
  const velho = Date.now() - new Date(p.agendado_para).getTime() > LIMITE_PUBLICANDO_MS;

  for (const rede of p.redes) {
    const atual: Estado = res[rede] ?? { status: "pendente" };
    if (atual.status === "ok" || atual.status === "erro") continue;
    if (velho) { res[rede] = { ...atual, status: "erro", erro: "Passou de 3 horas sem terminar. Confira na rede antes de tentar de novo." }; continue; }
    try {
      if (rede === "ig") res[rede] = await passoInstagram(p, atual);
      else if (rede === "yt") res[rede] = await passoYouTube(p, atual, async (e) => salvar(p.id, { ...res, yt: e }));
      else if (rede === "tk") res[rede] = await passoTikTok(p, atual);
      else res[rede] = { status: "erro", erro: "Rede desconhecida: " + rede };
    } catch (e) {
      res[rede] = { ...atual, status: "erro", erro: String((e as Error)?.message ?? e).slice(0, 500) };
    }
    await salvar(p.id, res); // guarda o andamento a cada rede
  }

  const estados = p.redes.map((r) => res[r]?.status);
  const terminou = estados.every((s) => s === "ok" || s === "erro");
  let status = "publicando";
  if (terminou) {
    const oks = estados.filter((s) => s === "ok").length;
    status = oks === estados.length ? "publicado" : oks === 0 ? "erro" : "parcial";
  }
  await db.from("pub_posts").update({
    status, resultado: res,
    ...(terminou && status !== "erro" ? { publicado_em: new Date().toISOString() } : {}),
  }).eq("id", p.id);
  return status;
}

async function salvar(id: string, res: Record<string, Estado>) {
  await db.from("pub_posts").update({ resultado: res }).eq("id", id);
}

// =====================================================================
// INSTAGRAM (Content Publishing API, mesmo token da DM)
// =====================================================================
// Reel de teste (opcoes.ig_teste): só quem NÃO segue vê.
//   MANUAL          ela decide no app se vai pro perfil
//   SS_PERFORMANCE  o Instagram leva pro perfil se for bem
// Vai sempre pela v27.0 (a versão documentada): uma versão antiga poderia
// ignorar o trial_params e o Reel sairia público.
const BASE_TESTE = `https://${TOKEN_FACEBOOK ? "graph.facebook.com" : "graph.instagram.com"}/v27.0`;
function testeReel(p: Post): string | null {
  const v = p.opcoes?.ig_teste;
  if (!v || p.formato !== "reel") return null;
  if (v !== "MANUAL" && v !== "SS_PERFORMANCE") throw new Error("Opção de Reel de teste desconhecida: não publiquei pra não sair público.");
  return v;
}

async function passoInstagram(p: Post, e: Estado): Promise<Estado> {
  if (!ENV.IG_TOKEN || !ENV.IG_ACCOUNT_ID) throw new Error("Instagram não conectado: faltam IG_ACCESS_TOKEN e IG_ACCOUNT_ID.");
  const conta = ENV.IG_ACCOUNT_ID;
  const midias = p.midias ?? [];
  const collab = String(p.opcoes?.ig_collab ?? "").split(",").map((s) => s.replace("@", "").trim()).filter(Boolean).slice(0, 3);

  // Fase 1: criar os containers
  if (e.status === "pendente") {
    const teste = testeReel(p);
    const criar = async (corpo: Record<string, unknown>) => {
      const r = await graph(`${teste ? BASE_TESTE : ""}/${conta}/media`, "POST", corpo);
      if (!r.ok) throw new Error("Meta recusou: " + (r.error?.error_user_msg || r.error?.message || "erro"));
      return String(r.data.id);
    };
    if (p.formato === "carrossel") {
      const filhos: string[] = [];
      for (const m of midias.slice(0, 10)) {
        filhos.push(await criar(m.tipo === "video"
          ? { media_type: "VIDEO", video_url: m.url, is_carousel_item: true }
          : { image_url: m.url, is_carousel_item: true }));
      }
      return { status: "processando", fase: "filhos", filhos };
    }
    const m = midias[0];
    if (!m) throw new Error("Post sem arquivo.");
    let corpo: Record<string, unknown>;
    if (p.formato === "story") {
      corpo = m.tipo === "video" ? { media_type: "STORIES", video_url: m.url } : { media_type: "STORIES", image_url: m.url };
    } else if (p.formato === "feed") {
      corpo = { image_url: m.url, caption: p.legenda };
      if (collab.length) corpo.collaborators = collab;
    } else {
      corpo = { media_type: "REELS", video_url: m.url, caption: p.legenda };
      if (teste) corpo.trial_params = { graduation_strategy: teste };
      else corpo.share_to_feed = p.opcoes?.ig_feed !== false;
      if (p.capa_url) corpo.cover_url = p.capa_url;                      // capa: imagem dela
      else if (capaMs(p) !== null) corpo.thumb_offset = capaMs(p);      // capa: um momento do vídeo
      if (collab.length && !teste) corpo.collaborators = collab;
    }
    return { status: "processando", fase: "container", container: await criar(corpo), ...(teste ? { teste } : {}) };
  }

  // Fase 2: esperar a Meta processar
  const pronto = async (id: string) => {
    const r = await graph(`/${id}?fields=status_code,status`);
    if (!r.ok) throw new Error("Não consegui ver o processamento: " + r.error?.message);
    if (r.data.status_code === "ERROR" || r.data.status_code === "EXPIRED") throw new Error("A Meta não aceitou o arquivo: " + (r.data.status || r.data.status_code));
    return r.data.status_code === "FINISHED" || r.data.status_code === "PUBLISHED";
  };

  if (e.fase === "filhos") {
    for (const f of e.filhos as string[]) if (!(await pronto(f))) return e;
    const r = await graph(`/${conta}/media`, "POST", {
      media_type: "CAROUSEL", children: (e.filhos as string[]).join(","), caption: p.legenda,
      ...(collab.length ? { collaborators: collab } : {}),
    });
    if (!r.ok) throw new Error("Meta recusou o carrossel: " + (r.error?.error_user_msg || r.error?.message));
    return { ...e, fase: "container", container: String(r.data.id) };
  }

  if (e.fase === "container") {
    if (!(await pronto(e.container))) return e;
    const r = await graph(`${e.teste ? BASE_TESTE : ""}/${conta}/media_publish`, "POST", { creation_id: e.container });
    if (!r.ok) throw new Error("Meta recusou publicar: " + (r.error?.error_user_msg || r.error?.message));
    const midiaId = String(r.data.id);
    const l = await graph(`/${midiaId}?fields=permalink`);
    return {
      status: "ok", id: midiaId, link: l.ok ? l.data.permalink : null,
      ...(e.teste ? {
        teste: e.teste,
        aviso: e.teste === "MANUAL" ? "Saiu como Reel de teste. Se gostar do resultado, leve pro perfil pelo app do Instagram."
          : "Saiu como Reel de teste. Se for bem, o Instagram leva pro perfil sozinho.",
      } : {}),
    };
  }
  return e;
}

// =====================================================================
// YOUTUBE (Data API v3, upload retomável). Shorts = vídeo vertical de até
// 3 minutos; o #Shorts no título/descrição ajuda o YouTube a classificar.
// =====================================================================
async function passoYouTube(p: Post, e: Estado, marcar: (e: Estado) => Promise<void>): Promise<Estado> {
  // "enviando" que sobrou de uma tentativa que caiu: não reenvia pra não duplicar
  if (e.status === "enviando") throw new Error("O envio anterior caiu no meio. Confira no YouTube Studio se o vídeo subiu antes de tentar de novo.");
  const m = (p.midias ?? []).find((x) => x.tipo === "video");
  if (!m) throw new Error("O YouTube precisa de um vídeo.");
  const token = await tokenYouTube();
  await marcar({ status: "enviando" });

  const tamanho = m.tamanho || await tamanhoArquivo(m.url);
  const titulo = (p.yt_titulo || p.legenda.split("\n")[0] || "Shorts").slice(0, 100);
  const inicio = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": "video/mp4",
      "X-Upload-Content-Length": String(tamanho),
    },
    body: JSON.stringify({
      snippet: { title: titulo, description: p.legenda.slice(0, 5000), categoryId: "22" },
      status: { privacyStatus: p.opcoes?.yt_privacidade || "public", selfDeclaredMadeForKids: false },
    }),
  });
  const destino = inicio.headers.get("location");
  if (!inicio.ok || !destino) throw new Error("YouTube recusou começar o envio: " + (await inicio.text()).slice(0, 300));

  const arquivo = await fetch(m.url);
  if (!arquivo.ok || !arquivo.body) throw new Error("Não consegui ler o vídeo no Storage.");
  const envio = await fetch(destino, {
    method: "PUT",
    headers: { "Content-Type": "video/mp4", "Content-Length": String(tamanho) },
    body: arquivo.body,
  } as RequestInit);
  const j = await envio.json().catch(() => ({}));
  if (!envio.ok || !j.id) throw new Error("YouTube recusou o vídeo: " + JSON.stringify(j).slice(0, 300));
  const aviso = p.capa_url ? await capaYouTube(j.id, p.capa_url, token) : undefined;
  return { status: "ok", id: j.id, link: `https://youtube.com/shorts/${j.id}`, privacidade: j.status?.privacyStatus, aviso };
}

// Miniatura personalizada. O YouTube só aceita em canal verificado; se recusar,
// o vídeo já saiu e só fica o aviso.
async function capaYouTube(videoId: string, url: string, token: string): Promise<string | undefined> {
  try {
    const img = await fetch(url);
    if (!img.ok) return "Não consegui ler a capa pra mandar pro YouTube.";
    const bytes = await img.arrayBuffer();
    const r = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${videoId}&uploadType=media`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": img.headers.get("content-type") || "image/jpeg" },
      body: bytes,
    });
    if (r.ok) return undefined;
    const t = await r.text();
    return /verif|forbidden|permission/i.test(t)
      ? "O vídeo saiu, mas o YouTube não aceitou a capa: o canal precisa estar verificado (youtube.com/verify)."
      : "O vídeo saiu, mas o YouTube não aceitou a capa.";
  } catch {
    return "O vídeo saiu, mas a capa não foi pro YouTube.";
  }
}

// =====================================================================
// TIKTOK (Content Posting API)
//   modo "rascunho" (padrão): o vídeo cai na caixa de entrada do app do
//     TikTok e você termina lá (põe música, capa e publica).
//   modo "direto": publica sozinho. Enquanto o app não passar na auditoria
//     do TikTok, só dá pra publicar como privado (SELF_ONLY).
// =====================================================================
const TK = "https://open.tiktokapis.com/v2";
const MB = 1024 * 1024;

async function tkPost(caminho: string, token: string, corpo: unknown) {
  const r = await fetch(TK + caminho, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || (j.error && j.error.code && j.error.code !== "ok")) {
    throw new Error("TikTok: " + (j.error?.message || j.error?.code || r.status));
  }
  return j.data ?? {};
}

async function passoTikTok(p: Post, e: Estado): Promise<Estado> {
  const token = await tokenTikTok();

  if (e.status === "pendente") {
    const m = (p.midias ?? []).find((x) => x.tipo === "video");
    if (!m) throw new Error("O TikTok precisa de um vídeo.");
    const tamanho = m.tamanho || await tamanhoArquivo(m.url);
    // Regras de pedaço do TikTok: até 64 MB vai inteiro; acima, pedaços de 20 MB
    // (o último pedaço leva a sobra).
    const pedaco = tamanho <= 64 * MB ? tamanho : 20 * MB;
    const total = tamanho <= 64 * MB ? 1 : Math.floor(tamanho / pedaco);
    const source_info = { source: "FILE_UPLOAD", video_size: tamanho, chunk_size: pedaco, total_chunk_count: total };

    let dados: any;
    const modo = p.opcoes?.tk_modo === "direto" ? "direto" : "rascunho";
    if (modo === "direto") {
      const criador = await tkPost("/post/publish/creator_info/query/", token, {});
      const opcoesPriv: string[] = criador.privacy_level_options ?? ["SELF_ONLY"];
      const priv = opcoesPriv.includes(p.opcoes?.tk_privacidade) ? p.opcoes.tk_privacidade : opcoesPriv.includes("SELF_ONLY") ? "SELF_ONLY" : opcoesPriv[0];
      dados = await tkPost("/post/publish/video/init/", token, {
        post_info: {
          title: p.legenda.slice(0, 2200), privacy_level: priv, disable_comment: false, disable_duet: false, disable_stitch: false,
          ...(capaMs(p) !== null ? { video_cover_timestamp_ms: capaMs(p) } : {}),
        },
        source_info,
      });
    } else {
      dados = await tkPost("/post/publish/inbox/video/init/", token, { source_info });
    }

    // Envia os pedaços lendo do Storage por faixa (Range)
    for (let i = 0; i < total; i++) {
      const ini = i * pedaco;
      const fim = i === total - 1 ? tamanho - 1 : ini + pedaco - 1;
      const parte = await fetch(m.url, { headers: { Range: `bytes=${ini}-${fim}` } });
      if (!parte.ok || !parte.body) throw new Error("Não consegui ler o vídeo no Storage.");
      const up = await fetch(dados.upload_url, {
        method: "PUT",
        headers: { "Content-Type": "video/mp4", "Content-Length": String(fim - ini + 1), "Content-Range": `bytes ${ini}-${fim}/${tamanho}` },
        body: parte.body,
      } as RequestInit);
      if (!up.ok && up.status !== 206) throw new Error("TikTok recusou o envio do vídeo (" + up.status + ").");
    }
    return { status: "processando", publish_id: dados.publish_id, modo };
  }

  // Acompanha o processamento
  const st = await tkPost("/post/publish/status/fetch/", token, { publish_id: e.publish_id });
  if (st.status === "FAILED") throw new Error("TikTok não aceitou: " + (st.fail_reason || "motivo não informado"));
  if (st.status === "SEND_TO_USER_INBOX") return { ...e, status: "ok", aviso: "Está na caixa de entrada do app do TikTok: abra lá pra pôr música e publicar." };
  if (st.status === "PUBLISH_COMPLETE") {
    const idPost = (st.publicaly_available_post_id ?? [])[0];
    return { ...e, status: "ok", id: idPost ?? null, aviso: idPost ? undefined : "Publicado (privado enquanto o app não for auditado pelo TikTok)." };
  }
  return e; // ainda processando
}

// =====================================================================
// Limpeza: apaga do Storage os arquivos de posts publicados há mais de 7 dias
// =====================================================================
// Capa escolhida como um momento do vídeo (milissegundos), ou null
function capaMs(p: Post): number | null {
  const v = Number(p.opcoes?.capa_ms);
  return p.opcoes?.capa_ms === undefined || p.opcoes?.capa_ms === null || !Number.isFinite(v) || v < 0 ? null : Math.round(v);
}

async function limparArquivosAntigos() {
  const antes = new Date(Date.now() - 7 * 864e5).toISOString();
  const { data } = await db.from("pub_posts").select("id, midias, capa_url, opcoes")
    .in("status", ["publicado", "parcial", "erro"]).eq("midias_limpas", false).lt("updated_at", antes).limit(10);
  for (const p of data ?? []) {
    const midias = ((p.midias ?? []) as (Midia & { r2?: boolean })[]).concat(p.opcoes?.capa_arq ? [p.opcoes.capa_arq] : []);
    const doR2 = midias.filter((m) => m.r2 && m.path).map((m) => m.path) as string[];
    const caminhos = midias.filter((m) => !m.r2 && m.path).map((m) => m.path) as string[];
    if (doR2.length) await apagarR2(doR2);
    if (caminhos.length) await db.storage.from("publicacoes").remove(caminhos);
    await db.from("pub_posts").update({ midias_limpas: true }).eq("id", p.id);
  }
}
