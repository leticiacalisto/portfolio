// =====================================================================
// ABA PUBLICAÇÃO (Criação de Conteúdo)
// Fila de posts que o robô pub-publicar (pg_cron, a cada minuto) publica
// no Instagram (Meta), no YouTube Shorts e no TikTok, pelas APIs oficiais.
//   Fila       rascunhos, agendados, publicando, com erro
//   Publicados o que já saiu, com o link de cada rede
//   Contas     Instagram (token da Meta), YouTube e TikTok ("Conectar conta")
// Os arquivos sobem pro bucket "publicacoes" do Supabase Storage.
// Tabelas: js/publicacao-setup.sql.
// =====================================================================
(function () {
  const botaoNav = document.querySelector('.item-nav[data-tab="cc-publicacao"]');
  const aba = document.getElementById("painel-cc-publicacao");
  if (!botaoNav || !aba) return;

  const REDES = { ig: "Instagram", yt: "YouTube Shorts", tk: "TikTok" };
  const FORMATOS = { reel: "Reel", feed: "Foto no feed", carrossel: "Carrossel", story: "Story" };
  const STATUS = { rascunho: "Rascunho", agendado: "Agendado", publicando: "Publicando", publicado: "Publicado", parcial: "Saiu em parte", erro: "Deu erro" };
  const EST_REDE = { pendente: "na fila", processando: "processando", enviando: "enviando", ok: "ok", erro: "erro" };
  const LIMITE_LEGENDA = 2200;
  // Reel de teste (opcoes.ig_teste: "" | MANUAL | SS_PERFORMANCE): só quem não segue vê
  const ehTeste = (p) => !!(p.opcoes && p.opcoes.ig_teste) && p.formato === "reel" && (p.redes || []).includes("ig");
  const AVISO_MB = 50;

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (id) => document.getElementById(id);
  const aviso = (txt, tipo) => { const a = $("pubAviso"); a.textContent = txt || ""; a.className = "rot-aviso " + (tipo || "alerta"); a.hidden = !txt; };
  const dataHora = (iso) => {
    if (!iso) return "sem data";
    const d = new Date(iso);
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) + " às " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  };
  const doisDig = (n) => String(n).padStart(2, "0");

  let vista = "fila";
  let posts = [];
  let contas = null;

  // ===================================================================
  // VISTAS
  // ===================================================================
  aba.querySelectorAll("[data-pub-vista]").forEach((b) => b.addEventListener("click", () => { if (sairDoEditor()) mostrar(b.dataset.pubVista); }));

  function mostrar(v) {
    vista = v;
    aba.querySelectorAll("[data-pub-vista]").forEach((b) => b.classList.toggle("ativo", b.dataset.pubVista === v));
    $("pubLista").hidden = false;
    $("pubEditor").hidden = true;
    $("pubNovo").hidden = false;
    aviso("");
    carregarPosts();
    carregarEspaco();
  }

  // ===================================================================
  // ESPAÇO NO CLOUDFLARE R2 (grátis até 10 GB; o painel trava em 9 GB)
  // ===================================================================
  let espaco = null;
  const gb = (n) => (n / 1073741824).toFixed(2).replace(".", ",");
  async function carregarEspaco() {
    const box = $("pubEspaco");
    const { data, error } = await sb.functions.invoke("pub-upload", { body: { acao: "uso" } });
    if (error || !data || data.bytes == null) { box.hidden = true; espaco = null; return; }
    espaco = data;
    const pct = Math.min(100, (data.bytes / data.gratis) * 100);
    const pctTrava = (data.limite / data.gratis) * 100;
    const nivel = data.bytes >= data.limite * 0.9 ? "perigo" : data.bytes >= data.limite * 0.6 ? "atencao" : "ok";
    const livre = Math.max(0, data.limite - data.bytes);
    box.hidden = false;
    box.className = "pub-espaco " + nivel;
    box.innerHTML = '<div class="pub-espaco-topo"><b>Espaço no Cloudflare</b><span>' + gb(data.bytes) + " GB de 10 GB grátis · " +
      data.arquivos + " arquivo(s) · cabem mais " + gb(livre) + " GB</span></div>" +
      '<div class="pub-espaco-barra" title="O painel trava em 9 GB pra nunca chegar na cobrança. Os arquivos somem 7 dias depois de publicados."><i style="width:' + pct.toFixed(1) + '%"></i><em style="left:' + pctTrava + '%"></em></div>';
  }

  // ===================================================================
  // LISTA
  // ===================================================================
  async function carregarPosts() {
    const box = $("pubLista");
    box.innerHTML = '<div class="lb-vazio">Carregando...</div>';
    try {
      let q = sb.from("pub_posts").select("*");
      q = vista === "publicados"
        ? q.in("status", ["publicado"]).order("publicado_em", { ascending: false }).limit(60)
        : q.in("status", ["rascunho", "agendado", "publicando", "parcial", "erro"]).order("agendado_para", { ascending: true, nullsFirst: true });
      const { data, error } = await q;
      if (error) throw error;
      posts = data || [];
      await buscarMiniaturasIG(posts);
    } catch (e) {
      console.warn("pub_posts indisponível:", e);
      posts = [];
      aviso("Falta rodar o js/publicacao-setup.sql no Supabase. Dá pra abrir o editor, mas salvar só funciona depois disso.");
    }
    desenharLista();
  }

  // Prévia de cada post: capa escolhida > capa da rede (YouTube, Instagram) > a foto > um quadro do vídeo
  let miniIG = {};
  async function buscarMiniaturasIG(lista) {
    const ids = lista.map((p) => p.resultado && p.resultado.ig && p.resultado.ig.id).filter((id) => id && !miniIG[id]);
    if (!ids.length) return;
    try {
      const { data } = await sb.from("ig_posts").select("media_id, miniatura").in("media_id", ids);
      (data || []).forEach((x) => { if (x.miniatura) miniIG[x.media_id] = x.miniatura; });
    } catch (e) {}
  }
  function previa(p) {
    const r = p.resultado || {};
    const midias = p.midias_limpas ? [] : (p.midias || []);
    const img = p.capa_url
      || (r.yt && r.yt.id ? "https://i.ytimg.com/vi/" + r.yt.id + "/hqdefault.jpg" : null)
      || (r.ig && r.ig.id && miniIG[r.ig.id])
      || ((midias.find((m) => m.tipo !== "video") || {}).url);
    const tit = esc(FORMATOS[p.formato] || "");
    if (img) return '<div class="pub-thumb" title="' + tit + '"><img src="' + esc(img) + '" alt="" loading="lazy" onerror="this.remove()"></div>';
    const vid = midias.find((m) => m.tipo === "video");
    if (vid) {
      const ms = p.opcoes && p.opcoes.capa_ms != null ? p.opcoes.capa_ms / 1000 : 1;
      return '<div class="pub-thumb" title="' + tit + '"><video src="' + esc(vid.url) + "#t=" + ms + '" preload="metadata" muted playsinline></video></div>';
    }
    return '<div class="lb-ic" title="' + tit + '">' + iconeFormato(p.formato) + "</div>";
  }

  function desenharLista() {
    const box = $("pubLista");
    if (!posts.length) {
      box.innerHTML = '<div class="lb-vazio">' + (vista === "publicados" ? "Nada publicado pelo painel ainda." : "A fila está vazia. Clique em + Novo post pra agendar o primeiro.") + "</div>";
      return;
    }
    box.innerHTML = '<div class="lb-lista">' + posts.map((p) => {
      const nome = p.titulo_interno || (p.legenda || "").split("\n")[0] || "Sem legenda";
      const redes = (p.redes || []).map((r) => {
        const st = (p.resultado && p.resultado[r] && p.resultado[r].status) || "pendente";
        const link = p.resultado && p.resultado[r] && p.resultado[r].link;
        const txt = REDES[r] + (r === "ig" && ehTeste(p) ? " (teste)" : "") + (p.status === "rascunho" || p.status === "agendado" ? "" : ": " + EST_REDE[st]);
        return link ? '<a class="lb-tag" href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(txt) + " ↗</a>" : '<span class="lb-tag">' + esc(txt) + "</span>";
      }).join("");
      const quando = p.status === "publicado" ? "publicado " + dataHora(p.publicado_em) : p.status === "rascunho" ? "rascunho" : dataHora(p.agendado_para);
      return '<div class="lb-item" data-pub-id="' + esc(p.id) + '">' +
        previa(p) +
        '<div class="lb-txt"><div class="lb-tit">' + esc(nome) + '</div><div class="lb-url">' + esc(FORMATOS[p.formato] || "") + " · " + esc(quando) + '</div><div class="pub-redes-linha">' + redes + "</div></div>" +
        '<span class="pub-st ' + esc(p.status) + '">' + esc(STATUS[p.status] || p.status) + "</span>" +
        (p.status === "publicando" ? "" : '<button type="button" class="igp-btn-apagar" data-pub="apagar" title="Apagar da fila">×</button>') +
        "</div>";
    }).join("") + "</div>";
  }

  function iconeFormato(f) {
    const svg = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";
    if (f === "feed") return svg('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>');
    if (f === "carrossel") return svg('<rect x="6" y="4" width="12" height="16" rx="2"/><path d="M2 7v10M22 7v10"/>');
    if (f === "story") return svg('<circle cx="12" cy="12" r="9" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="5"/>');
    return svg('<rect x="6" y="2" width="12" height="20" rx="3"/><path d="m10 9 5 3-5 3z"/>');
  }

  $("pubLista").addEventListener("click", async (e) => {
    if (e.target.closest("a")) return;
    const item = e.target.closest("[data-pub-id]");
    if (!item) return;
    const p = posts.find((x) => x.id === item.dataset.pubId);
    if (!p) return;
    if (e.target.closest('[data-pub="apagar"]')) {
      if (!confirm("Tirar este post da fila? Os arquivos dele também são apagados. O que já saiu nas redes continua lá.")) return;
      if (!p.midias_limpas) { await apagarArquivos((p.midias || []).concat(p.opcoes && p.opcoes.capa_arq ? [p.opcoes.capa_arq] : [])); carregarEspaco(); }
      const r = await sb.from("pub_posts").delete().eq("id", p.id);
      if (r.error) return alert("Não consegui apagar: " + r.error.message);
      posts = posts.filter((x) => x.id !== p.id);
      desenharLista();
      return;
    }
    abrirEditor(p);
  });

  $("pubNovo").addEventListener("click", () => abrirEditor(null));

  // ===================================================================
  // CONTAS
  // ===================================================================
  // Balões: um por rede, com o estado da conexão e o botão de conectar
  const BALOES = [
    ["ig", "Instagram", "pub-balao-ig", '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/>'],
    ["yt", "YouTube", "pub-balao-yt", '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3z" fill="currentColor"/>'],
    ["tk", "TikTok", "pub-balao-tk", '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.6 2.4 4.4 5 4.6"/>'],
  ];
  async function carregarContas() {
    const box = $("pubContas");
    box.innerHTML = '<div class="lb-vazio">Conferindo as contas...</div>';
    contas = await lerContas();
    const c = contas || { ig: {}, yt: {}, tk: {} };
    $("contasAlerta").hidden = !!contas && ["ig", "yt", "tk"].every((r) => c[r] && c[r].conectado);
    box.innerHTML = '<div class="pub-baloes">' + BALOES.map(([r, nome, cls, ic]) => {
      const x = c[r] || {};
      const st = x.conectado ? "ok" : "off";
      return '<div class="pub-balao ' + cls + " " + st + '">' +
        '<div class="pub-balao-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + ic + "</svg>" +
          '<span class="pub-balao-st">' + (x.conectado ? "✓" : "!") + "</span></div>" +
        "<b>" + nome + "</b><small>" + (x.conectado ? esc(x.nome || "Conectado") : "Desconectado") + "</small>" +
        (r === "tk" && x.vence ? "<small>vale até " + esc(new Date(x.vence).toLocaleDateString("pt-BR")) + "</small>" : "") +
        botoesConta(r, x) + "</div>";
    }).join("") + "</div>" +
      (contas ? "" : '<p class="rot-aviso alerta">Não consegui conferir as conexões agora.</p>');
  }
  function abrirContas(msg, tipo) {
    $("overlayContasRedes").hidden = false;
    const a = $("contasAviso"); a.hidden = !msg; a.textContent = msg || ""; a.className = "rot-aviso " + (tipo || "alerta");
    carregarContas();
  }
  $("btnContasRedes").addEventListener("click", () => abrirContas());
  $("btnFecharContasRedes").addEventListener("click", () => { $("overlayContasRedes").hidden = true; });
  $("overlayContasRedes").addEventListener("click", (e) => { if (e.target.id === "overlayContasRedes") e.target.hidden = true; });
  setTimeout(() => lerContas().then((c) => { if (c) $("contasAlerta").hidden = ["ig", "yt", "tk"].every((r) => c[r] && c[r].conectado); }), 4000);

  function botoesConta(rede, x) {
    if (rede === "ig" || !x.configurado) return "";
    return '<div class="pub-balao-acoes">' +
      '<button type="button" class="lb-btn-sec" data-conectar="' + rede + '">' + (x.conectado ? "Reconectar" : "Conectar") + "</button>" +
      (x.conectado ? '<button type="button" class="pub-balao-sair" data-desconectar="' + rede + '">Desconectar</button>' : "") + "</div>";
  }

  async function lerContas() {
    try {
      const { data, error } = await sb.functions.invoke("pub-conectar?acao=status", { method: "GET" });
      if (error) throw error;
      return data;
    } catch (e) { console.warn("pub-conectar indisponível:", e); return null; }
  }

  $("pubContas").addEventListener("click", async (e) => {
    const con = e.target.closest("[data-conectar]");
    const des = e.target.closest("[data-desconectar]");
    if (con) {
      const { data, error } = await sb.functions.invoke("pub-conectar?acao=url&rede=" + con.dataset.conectar, { method: "GET" });
      if (error || !data || !data.link) return alert("Não consegui começar a conexão." + (data && data.erro ? " " + data.erro : ""));
      location.href = data.link; // vai pro Google/TikTok e volta pro painel
    }
    if (des) {
      if (!confirm("Desconectar " + REDES[des.dataset.desconectar] + "? Posts agendados pra essa rede vão dar erro até conectar de novo.")) return;
      await sb.functions.invoke("pub-conectar?acao=desconectar&rede=" + des.dataset.desconectar, { method: "GET" });
      carregarContas();
    }
  });

  // Volta do "Conectar conta"
  (function () {
    const q = new URLSearchParams(location.search).get("publicacao");
    if (!q) return;
    history.replaceState(null, "", location.pathname + location.hash);
    const msg = { "yt-ok": "YouTube conectado!", "tk-ok": "TikTok conectado!", "yt-erro": "Não deu pra conectar o YouTube. Tente de novo.", "tk-erro": "Não deu pra conectar o TikTok. Tente de novo.", expirou: "A conexão demorou demais. Tente de novo.", cancelado: "A conexão foi cancelada." }[q];
    setTimeout(() => abrirContas(msg, /ok$/.test(q) ? "ok" : "alerta"), 600);
  })();

  // ===================================================================
  // EDITOR
  // ===================================================================
  let d = null;
  let foto = "";
  let enviando = 0;

  function novo() {
    const daqui1h = new Date(Date.now() + 3600 * 1000);
    return {
      id: null, status: "rascunho", titulo_interno: "", redes: ["ig"], formato: "reel", legenda: "", yt_titulo: "",
      opcoes: { ig_feed: true, ig_teste: "", ig_collab: "", yt_privacidade: "public", tk_modo: "rascunho", tk_privacidade: "" },
      midias: [], capa_url: null, resultado: {}, serie: "",
      card_id: null, card_titulo: "",
      quando: "agendar",
      data: daqui1h.getFullYear() + "-" + doisDig(daqui1h.getMonth() + 1) + "-" + doisDig(daqui1h.getDate()),
      hora: doisDig(daqui1h.getHours()) + ":00",
    };
  }

  function deRegistro(p) {
    const e = novo();
    Object.assign(e, {
      id: p.id, status: p.status, titulo_interno: p.titulo_interno || "", redes: (p.redes || []).slice(), formato: p.formato,
      legenda: p.legenda || "", yt_titulo: p.yt_titulo || "", opcoes: Object.assign(e.opcoes, p.opcoes || {}),
      midias: (p.midias || []).slice(), capa_url: p.capa_url, resultado: p.resultado || {}, serie: p.serie || "",
      card_id: p.card_id || null,
      quando: p.status === "rascunho" ? "rascunho" : "agendar",
    });
    if (p.agendado_para) {
      const t = new Date(p.agendado_para);
      e.data = t.getFullYear() + "-" + doisDig(t.getMonth() + 1) + "-" + doisDig(t.getDate());
      e.hora = doisDig(t.getHours()) + ":" + doisDig(t.getMinutes());
    }
    return e;
  }

  const sujo = () => !!d && JSON.stringify(d) !== foto;
  const soLeitura = () => d && (d.status === "publicando" || d.status === "publicado");

  function sairDoEditor() {
    if (!d) return true;
    if (enviando) { alert("Espere o arquivo terminar de subir."); return false; }
    if (sujo() && !confirm("Você tem alterações não salvas nesse post. Sair mesmo assim?")) return false;
    d = null;
    $("pubEditor").hidden = true;
    $("pubEditor").innerHTML = "";
    return true;
  }
  document.querySelector(".nav-sidebar").addEventListener("click", (e) => {
    const item = e.target.closest(".item-nav");
    if (!item || !d || item === botaoNav) return;
    if (!sairDoEditor()) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  window.addEventListener("beforeunload", (e) => { if (sujo() || enviando) { e.preventDefault(); e.returnValue = ""; } });

  function abrirEditor(p) {
    d = p ? deRegistro(p) : novo();
    foto = JSON.stringify(d);
    $("pubLista").hidden = true;
    $("pubNovo").hidden = true;
    const ed = $("pubEditor");
    ed.hidden = false;
    ed.innerHTML =
      '<div class="igp-editor-topo">' +
      '<button type="button" class="lb-btn-sec" data-pe="voltar">← Fila</button>' +
      '<input class="igp-nome" data-campo="titulo_interno" value="' + esc(d.titulo_interno) + '" placeholder="Nome do post (só pra você)"' + (soLeitura() ? " disabled" : "") + ">" +
      '<span class="igp-espaco"></span>' +
      (soLeitura() ? '<span class="pub-st ' + esc(d.status) + '">' + esc(STATUS[d.status]) + "</span>" : '<button type="button" class="btn-salvar-quadro" data-pe="salvar">Salvar</button>') +
      "</div>" +
      '<div class="lb-grade"><div id="pubForm"></div>' +
      '<aside class="lb-previa"><div class="lb-celular igp-celular"><div class="pub-tela" id="pubTela"></div></div>' +
      '<span class="lb-previa-rot">Prévia aproximada · cada rede corta do seu jeito</span></aside></div>';
    desenharForm();
    window.scrollTo(0, 0);
  }

  // Série da Linha editorial (painel_config "linha_editorial"): vai pro
  // pub_posts.serie e a ig-coleta liga ao post no Instagram (aba Instagram > Séries).
  let linhaEd = null;
  (async () => {
    try { const r = await sb.from("painel_config").select("valor").eq("chave", "linha_editorial").maybeSingle(); linhaEd = (r.data && r.data.valor) || null; } catch (e) {}
  })();
  function serieDoDia() { // a vaga da linha editorial no dia e hora agendados
    if (!linhaEd || !d.data) return "";
    const dia = new Date(d.data + "T12:00:00").getDay();
    const vagas = (linhaEd.slots || []).filter((v) => v.dia === dia && v.etiquetaId);
    if (!vagas.length) return "";
    const h = d.hora || "12:00";
    vagas.sort((a, b) => Math.abs(String(a.hora).localeCompare(h)) - Math.abs(String(b.hora).localeCompare(h)));
    return (vagas.find((v) => v.hora === h) || vagas[0]).etiquetaId;
  }
  function campoSerie(ro) {
    const etq = (linhaEd && linhaEd.etiquetas) || [];
    if (!etq.length) return "";
    const sugerida = !d.serie && d.quando !== "rascunho" ? serieDoDia() : "";
    return '<div class="lb-campo igp-campo" style="margin-top:14px"><label for="pubSerie">Série da Linha editorial</label>' +
      '<select id="pubSerie" data-campo="serie"' + ro + '><option value="">Sem série</option>' +
      etq.map((e) => '<option value="' + esc(e.id) + '"' + (d.serie === e.id ? " selected" : "") + ">" + esc(e.nome) + "</option>").join("") + "</select>" +
      (sugerida ? '<p class="lb-dica">Pela sua Linha editorial, esse dia é de <b>' + esc((etq.find((e) => e.id === sugerida) || {}).nome || sugerida) + '</b>. <button type="button" class="lb-btn-sec" data-pe="usar-serie" data-v="' + esc(sugerida) + '">Usar essa</button></p>'
        : '<p class="lb-dica">Conta na aba Instagram, vista Séries.</p>') + "</div>";
  }

  function desenharForm() {
    const f = $("pubForm");
    if (!f || !d) return;
    const tem = (r) => d.redes.includes(r);
    const ro = soLeitura() ? " disabled" : "";
    let h = "";

    // Vídeo da Produção ligado a este post
    if (d.card_id) {
      h += '<div class="pub-do-card">Post do vídeo <b>' + esc(d.card_titulo || "da Produção") + '</b>. Se ele tiver uma automação esperando, ela liga sozinha quando o post sair no Instagram.</div>';
    }

    // Resultado por rede (quando já tentou publicar)
    if (Object.keys(d.resultado || {}).length) {
      h += '<div class="lb-cartao"><div class="lb-cartao-topo"><h4>Como foi em cada rede</h4>' +
        (d.status === "erro" || d.status === "parcial" ? '<button type="button" class="btn-novo-card" data-pe="tentar">Tentar de novo as que falharam</button>' : "") +
        '</div><div class="pub-resultado">' +
        d.redes.map((r) => {
          const x = d.resultado[r] || { status: "pendente" };
          return '<div class="pub-res-linha"><b>' + esc(REDES[r]) + '</b><div><span class="pub-st ' + esc(x.status) + '">' + esc(EST_REDE[x.status] || x.status) + "</span>" +
            (x.link ? ' <a href="' + esc(x.link) + '" target="_blank" rel="noopener">abrir ↗</a>' : "") +
            (x.erro ? "<p>" + esc(x.erro) + "</p>" : "") + (x.aviso ? "<p>" + esc(x.aviso) + "</p>" : "") + "</div></div>";
        }).join("") + "</div></div>";
    }

    // Onde e como
    h += '<div class="lb-cartao">' +
      '<div class="igp-bloco-tit"><span class="igp-num">1</span><h4>Onde publicar<small>Pode marcar mais de uma rede</small></h4></div>' +
      '<div class="pub-redes" style="margin-bottom:14px">' +
      Object.keys(REDES).map((r) => '<button type="button" class="pub-rede' + (tem(r) ? " ativa" : "") + '" data-pe="rede" data-r="' + r + '"' + ro + "><i></i>" + REDES[r] + "</button>").join("") +
      "</div>" +
      (tem("ig") ? '<div class="lb-campo igp-campo"><label>Formato no Instagram</label><div class="alternador-visualizacao" style="display:inline-flex;flex-wrap:wrap">' +
        Object.keys(FORMATOS).map((k) => '<button type="button" class="btn-alternador' + (d.formato === k ? " ativo" : "") + '" data-pe="formato" data-v="' + k + '"' + ro + ">" + FORMATOS[k] + "</button>").join("") +
        "</div>" + (tem("yt") || tem("tk") ? '<p class="lb-dica">YouTube e TikTok usam sempre o vídeo (o primeiro vídeo da lista).</p>' : "") + "</div>" : "") +
      (tem("ig") ? campoSerie(ro) : "") +
      "</div>";

    // Arquivos e legenda
    h += '<div class="lb-cartao">' +
      '<div class="igp-bloco-tit"><span class="igp-num">2</span><h4>O conteúdo<small>' + esc(regraMidia()) + "</small></h4></div>" +
      '<div class="pub-midias">' + d.midias.map((m, i) =>
        '<div class="pub-midia">' + (m.tipo === "video" ? '<video src="' + esc(m.url) + '#t=0.5" muted preload="metadata"></video>' : '<img src="' + esc(m.url) + '" alt="">') +
        "<span>" + (m.tipo === "video" ? "vídeo" : "foto") + (m.tamanho ? " · " + Math.round(m.tamanho / 1048576) + " MB" : "") + "</span>" +
        (ro ? "" : '<button type="button" data-pe="tirar-midia" data-i="' + i + '" title="Tirar">×</button>') + "</div>").join("") + "</div>" +
      (ro ? "" : '<label class="pub-envio">' + (enviando ? "Subindo " + enviando + " arquivo(s)..." : "+ Escolher vídeo ou fotos") +
        '<input type="file" id="pubArquivo" accept="video/mp4,video/quicktime,image/jpeg,image/png,image/webp" multiple></label>') +
      '<p class="lb-dica">MP4 ou MOV vertical (9:16) pra Reel, Shorts e TikTok. O arquivo sobe direto pro Cloudflare R2, sem o limite de 50 MB.' + (progresso ? " " + progresso : "") + "</p>" +
      '<div class="lb-campo igp-campo" style="margin-top:14px"><label for="pubLegenda">Legenda</label>' +
      '<textarea id="pubLegenda" data-campo="legenda" rows="6" placeholder="A legenda que vai junto (a mesma nas redes marcadas)"' + ro + ">" + esc(d.legenda) + "</textarea>" +
      '<span class="igp-contador' + (d.legenda.length > LIMITE_LEGENDA ? " estourou" : "") + '" id="pubLegCont">' + d.legenda.length + "/" + LIMITE_LEGENDA + "</span></div>" +
      blocoCapa(ro) +
      "</div>";

    // Ajustes por rede
    let ajustes = "";
    if (tem("ig") && d.formato !== "story") {
      ajustes += '<div class="pub-sub"><h5>Instagram</h5>' +
        (d.formato === "reel" ? '<div class="igp-linha"><button type="button" class="lb-chave' + (ehTeste(d) ? " ligada" : "") + '" data-pe="ig-teste" aria-label="Reel de teste" aria-pressed="' + ehTeste(d) + '"' + ro + '></button><span>Reel de teste (só quem não te segue vê)</span></div>' : "") +
        (ehTeste(d) ? '<div class="lb-campo igp-campo"><label for="pubTeste">Depois do teste</label><select id="pubTeste" data-campo="ig_teste"' + ro + ">" +
          '<option value="MANUAL"' + (d.opcoes.ig_teste === "MANUAL" ? " selected" : "") + ">Eu decido no app se vai pro perfil</option>" +
          '<option value="SS_PERFORMANCE"' + (d.opcoes.ig_teste === "SS_PERFORMANCE" ? " selected" : "") + ">Vai pro perfil sozinho, se for bem</option></select>" +
          '<p class="lb-dica">Reel de teste vai sem collab.' + (tem("yt") || tem("tk") ? " O teste vale só no Instagram: nas outras redes marcadas o vídeo segue normal." : "") + "</p></div>" : "") +
        (d.formato === "reel" && !ehTeste(d) ? '<div class="igp-linha"><button type="button" class="lb-chave' + (d.opcoes.ig_feed !== false ? " ligada" : "") + '" data-pe="ig-feed"' + ro + '></button><span>Mostrar o Reel no feed também</span></div>' : "") +
        (ehTeste(d) ? "" : '<div class="lb-campo igp-campo"><label>Collab (até 3 @, separados por vírgula)</label><input data-campo="ig_collab" value="' + esc(d.opcoes.ig_collab) + '" placeholder="@marca"' + ro + "></div>") + "</div>";
    }
    if (tem("yt")) {
      ajustes += '<div class="pub-sub"><h5>YouTube Shorts</h5>' +
        '<div class="lb-campo igp-campo"><label>Título</label><input data-campo="yt_titulo" value="' + esc(d.yt_titulo) + '" placeholder="Se ficar vazio, usa a 1ª linha da legenda"' + ro + ">" +
        '<span class="igp-contador' + (d.yt_titulo.length > 100 ? " estourou" : "") + '" id="pubYtCont">' + d.yt_titulo.length + "/100</span></div>" +
        '<div class="lb-campo igp-campo"><label>Visibilidade</label><select data-campo="yt_privacidade"' + ro + ">" +
        [["public", "Público"], ["unlisted", "Não listado"], ["private", "Privado"]].map(([v, t]) => '<option value="' + v + '"' + (d.opcoes.yt_privacidade === v ? " selected" : "") + ">" + t + "</option>").join("") +
        "</select></div></div>";
    }
    if (tem("tk")) {
      ajustes += '<div class="pub-sub"><h5>TikTok</h5>' +
        '<div class="lb-campo igp-campo"><label>Como mandar</label><select data-campo="tk_modo"' + ro + ">" +
        '<option value="rascunho"' + (d.opcoes.tk_modo !== "direto" ? " selected" : "") + ">Pro rascunho do app (você põe a música e publica)</option>" +
        '<option value="direto"' + (d.opcoes.tk_modo === "direto" ? " selected" : "") + ">Publicar direto</option></select>" +
        (d.opcoes.tk_modo === "direto" ? '<p class="lb-dica">Até o app passar na auditoria do TikTok, o post direto sai como privado (só você vê).</p>' : "") + "</div></div>";
    }
    if (ajustes) h += '<div class="lb-cartao"><div class="igp-bloco-tit"><span class="igp-num">3</span><h4>Ajustes de cada rede</h4></div>' + ajustes + "</div>";

    // Quando
    if (!soLeitura()) {
      h += '<div class="lb-cartao"><div class="igp-bloco-tit"><span class="igp-num">' + (ajustes ? 4 : 3) + "</span><h4>Quando</h4></div>" +
        '<div class="alternador-visualizacao" style="display:inline-flex">' +
        [["agora", "Publicar agora"], ["agendar", "Agendar"], ["rascunho", "Guardar rascunho"]].map(([v, t]) => '<button type="button" class="btn-alternador' + (d.quando === v ? " ativo" : "") + '" data-pe="quando" data-v="' + v + '">' + t + "</button>").join("") +
        "</div>" +
        (d.quando === "agendar" ? '<div class="pub-quando"><div class="lb-campo"><label>Dia</label><input type="date" data-campo="data" value="' + esc(d.data) + '"></div><div class="lb-campo"><label>Hora</label><input type="time" data-campo="hora" value="' + esc(d.hora) + '"></div></div>' : "") +
        (d.quando === "agora" ? '<p class="lb-dica">Sai em até 1 minuto depois de salvar.</p>' : "") +
        "</div>";
    }

    f.innerHTML = h;
    atualizarPrevia();
  }

  // ---------- Capa ----------
  // Imagem dela (capa_url, arquivo em opcoes.capa_arq) ou um momento do vídeo (opcoes.capa_ms).
  const videoDoPost = () => d.midias.find((m) => m.tipo === "video");
  const temCapa = () => !!videoDoPost() && ((d.redes.includes("ig") && d.formato === "reel") || d.redes.includes("yt") || d.redes.includes("tk"));
  const modoCapa = () => (d.capa_url || d._capaImagem ? "imagem" : d.opcoes.capa_ms != null ? "momento" : "padrao");
  let duracaoVideo = 0;

  function blocoCapa(ro) {
    if (!temCapa()) return "";
    const modo = modoCapa();
    const v = videoDoPost();
    let h = '<div class="lb-campo igp-campo pub-capa" style="margin-top:14px"><label>Capa</label>' +
      '<div class="alternador-visualizacao" style="display:inline-flex;flex-wrap:wrap">' +
      [["padrao", "A que a rede escolher"], ["momento", "Um momento do vídeo"], ["imagem", "Minha imagem"]].map(([k, t]) =>
        '<button type="button" class="btn-alternador' + (modo === k ? " ativo" : "") + '" data-pe="capa-modo" data-v="' + k + '"' + ro + ">" + t + "</button>").join("") +
      "</div>";
    if (modo === "momento") {
      const seg = (d.opcoes.capa_ms || 0) / 1000;
      h += '<div class="pub-capa-quadros">' +
        '<figure><video id="pubCapaVideo" src="' + esc(v.url) + "#t=" + seg.toFixed(2) + '" muted playsinline preload="auto"></video><figcaption>No Reels</figcaption></figure>' +
        '<figure class="grade"><video id="pubCapaGrade" src="' + esc(v.url) + "#t=" + seg.toFixed(2) + '" muted playsinline preload="auto"></video><figcaption>No grid do perfil</figcaption></figure></div>' +
        '<input type="range" id="pubCapaMs" min="0" max="' + Math.max(1000, Math.round(duracaoVideo * 1000)) + '" step="100" value="' + Math.round(seg * 1000) + '"' + ro + ">" +
        '<p class="lb-dica" id="pubCapaSeg">Arraste pra escolher o quadro: ' + seg.toFixed(1).replace(".", ",") + " s</p>";
    } else if (modo === "imagem") {
      h += d.capa_url
        ? '<div class="pub-capa-quadros"><figure><img src="' + esc(d.capa_url) + '" alt=""><figcaption>No Reels</figcaption></figure>' +
          '<figure class="grade"><img src="' + esc(d.capa_url) + '" alt=""><figcaption>No grid do perfil</figcaption></figure></div>' +
          (ro ? "" : '<button type="button" class="igp-link-sec" data-pe="tirar-capa">Trocar ou tirar a capa</button>')
        : (ro ? "" : '<label class="pub-envio">' + (enviandoCapa ? "Subindo a capa..." : "+ Escolher a imagem da capa") +
          '<input type="file" id="pubCapaArquivo" accept="image/jpeg,image/png,image/webp"></label>');
    }
    // O que cada rede faz com a capa
    const notas = [];
    if (d.redes.includes("ig") && d.formato === "reel") notas.push("Instagram: usa a capa no Reel. No grid do perfil aparece só o meio (3:4), então deixe rosto e título no centro.");
    if (d.redes.includes("yt")) notas.push(modo === "imagem" ? "YouTube: manda a imagem como miniatura (o canal precisa estar verificado)." : "YouTube: escolhe a miniatura sozinho; só aceita imagem, não um momento do vídeo.");
    if (d.redes.includes("tk")) notas.push(modo === "momento" && d.opcoes.tk_modo === "direto" ? "TikTok: usa esse momento do vídeo como capa."
      : "TikTok: a API não aceita imagem. " + (d.opcoes.tk_modo === "direto" ? "Escolha \"Um momento do vídeo\" pra mandar a capa." : "No rascunho, você escolhe a capa no app."));
    if (modo !== "padrao") h += '<p class="lb-dica">' + notas.map(esc).join("<br>") + "</p>";
    return h + "</div>";
  }

  // Imagem da capa: vira JPEG (o Instagram pede JPEG) de até 1080 de largura antes de subir
  let enviandoCapa = false;
  async function paraJpeg(arq) {
    const url = URL.createObjectURL(arq);
    try {
      const img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => falha(new Error("não consegui abrir a imagem")); i.src = url; });
      const esc1 = Math.min(1, 1080 / img.naturalWidth);
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * esc1); c.height = Math.round(img.naturalHeight * esc1);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.9));
      return new File([blob], (arq.name.replace(/\.[^.]+$/, "") || "capa") + "-capa.jpg", { type: "image/jpeg" });
    } finally { URL.revokeObjectURL(url); }
  }
  async function subirCapa(arq) {
    enviandoCapa = true; enviando++; desenharForm();
    try {
      const m = await subirArquivo(await paraJpeg(arq));
      if (m && d) { d.capa_url = m.url; d.opcoes.capa_arq = { path: m.path, r2: !!m.r2 }; delete d.opcoes.capa_ms; }
    } catch (e) {
      alert("Não consegui subir a capa: " + e.message);
    }
    enviandoCapa = false; enviando--; desenharForm();
  }
  function tirarCapaImagem() {
    if (d.opcoes.capa_arq && !d.id) apagarArquivos([d.opcoes.capa_arq]).then(carregarEspaco); // post novo: limpa na hora
    d.capa_url = null; delete d.opcoes.capa_arq;
  }

  function regraMidia() {
    const so = d.redes.length === 1 && d.redes[0] === "ig";
    if (!d.redes.includes("ig")) return "Um vídeo vertical";
    if (d.formato === "feed") return so ? "Uma foto" : "Uma foto pro Instagram e um vídeo pras outras redes";
    if (d.formato === "carrossel") return "De 2 a 10 fotos ou vídeos";
    if (d.formato === "story") return "Uma foto ou um vídeo";
    return "Um vídeo vertical";
  }

  // ---------- Prévia ----------
  function atualizarPrevia() {
    const t = $("pubTela");
    if (!t || !d) return;
    const m = d.midias[0];
    const quadrada = d.redes.length === 1 && d.redes[0] === "ig" && (d.formato === "feed" || d.formato === "carrossel");
    const midia = m ? (m.tipo === "video" ? '<video src="' + esc(m.url) + '" muted loop autoplay playsinline></video>' : '<img src="' + esc(m.url) + '" alt="">')
      : '<div class="pub-tela-vazia">O vídeo ou a foto aparece aqui</div>';
    const pontos = d.formato === "carrossel" && d.midias.length > 1 ? '<div class="pub-tela-pontos">' + d.midias.map(() => "<i></i>").join("") + "</div>" : "";
    const leg = d.formato === "story" && d.redes.length === 1 ? "" : '<div class="pub-tela-legenda"><b>sua_conta</b>' + esc(d.legenda.slice(0, 220)) + (d.legenda.length > 220 ? "... mais" : "") + "</div>";
    const atual = t.querySelector("video, img");
    if (atual && m && atual.getAttribute("src") === m.url) { // não recarrega o vídeo a cada letra
      const l = t.querySelector(".pub-tela-legenda");
      if (l) l.outerHTML = leg || ""; else if (leg) t.insertAdjacentHTML("beforeend", leg);
      return;
    }
    t.innerHTML = '<div class="pub-tela-midia' + (quadrada ? " quadrada" : "") + '">' + midia + "</div>" + pontos + leg;
  }

  // ---------- Eventos ----------
  const ed = $("pubEditor");
  ed.addEventListener("input", (e) => {
    if (!d) return;
    const el = e.target, c = el.dataset.campo;
    if (c === "titulo_interno") d.titulo_interno = el.value;
    else if (c === "legenda") {
      d.legenda = el.value;
      const k = $("pubLegCont"); k.textContent = d.legenda.length + "/" + LIMITE_LEGENDA; k.classList.toggle("estourou", d.legenda.length > LIMITE_LEGENDA);
      atualizarPrevia();
    }
    else if (c === "yt_titulo") { d.yt_titulo = el.value; const k = $("pubYtCont"); k.textContent = el.value.length + "/100"; k.classList.toggle("estourou", el.value.length > 100); }
    else if (c === "ig_collab") d.opcoes.ig_collab = el.value;
    else if (c === "data") d.data = el.value;
    else if (c === "hora") d.hora = el.value;
    else if (el.id === "pubCapaMs") {
      d.opcoes.capa_ms = Number(el.value);
      const seg = d.opcoes.capa_ms / 1000;
      ["pubCapaVideo", "pubCapaGrade"].forEach((id) => { const v = $(id); if (v) v.currentTime = seg; });
      $("pubCapaSeg").textContent = "Arraste pra escolher o quadro: " + seg.toFixed(1).replace(".", ",") + " s";
    }
  });
  // Duração do vídeo pro controle da capa (ajusta o máximo quando o vídeo carrega)
  ed.addEventListener("loadedmetadata", (e) => {
    if (e.target.id !== "pubCapaVideo") return;
    duracaoVideo = e.target.duration || 0;
    const r = $("pubCapaMs"); if (r && duracaoVideo) r.max = String(Math.round(duracaoVideo * 1000));
  }, true);
  ed.addEventListener("change", async (e) => {
    if (!d) return;
    const el = e.target, c = el.dataset.campo;
    if (c === "yt_privacidade") d.opcoes.yt_privacidade = el.value;
    else if (c === "serie") { d.serie = el.value; desenharForm(); }
    else if ((c === "data" || c === "hora") && !d.serie) desenharForm();
    else if (c === "ig_teste") d.opcoes.ig_teste = el.value;
    else if (c === "tk_modo") { d.opcoes.tk_modo = el.value; desenharForm(); }
    else if (el.id === "pubArquivo") { await subir([...el.files]); }
    else if (el.id === "pubCapaArquivo" && el.files[0]) { await subirCapa(el.files[0]); }
  });

  ed.addEventListener("click", (e) => {
    if (!d) return;
    const el = e.target.closest("[data-pe]");
    if (!el || el.disabled) return;
    const a = el.dataset.pe;
    if (a === "voltar") { if (sairDoEditor()) mostrar(vista === "contas" ? "fila" : vista); }
    else if (a === "salvar") salvar(el);
    else if (a === "rede") {
      const r = el.dataset.r;
      d.redes = d.redes.includes(r) ? d.redes.filter((x) => x !== r) : d.redes.concat(r);
      desenharForm();
    }
    else if (a === "formato") { d.formato = el.dataset.v; desenharForm(); }
    else if (a === "ig-feed") { d.opcoes.ig_feed = d.opcoes.ig_feed === false; desenharForm(); }
    else if (a === "ig-teste") { d.opcoes.ig_teste = ehTeste(d) ? "" : "MANUAL"; desenharForm(); }
    else if (a === "quando") { d.quando = el.dataset.v; desenharForm(); }
    else if (a === "tirar-midia") {
      const m = d.midias.splice(+el.dataset.i, 1)[0];
      if (!videoDoPost()) delete d.opcoes.capa_ms;
      if (m && m.path && !d.id) apagarArquivos([m]).then(carregarEspaco); // post novo: limpa na hora
      desenharForm();
    }
    else if (a === "tentar") tentarDeNovo(el);
    else if (a === "usar-serie") { d.serie = el.dataset.v; desenharForm(); }
    else if (a === "capa-modo") {
      const v = el.dataset.v;
      if (v !== "imagem" && d.capa_url) tirarCapaImagem();
      if (v === "momento") { if (d.opcoes.capa_ms == null) d.opcoes.capa_ms = 0; } else delete d.opcoes.capa_ms;
      if (v === "imagem" && !d.capa_url) d.capa_url = null;
      d._capaImagem = v === "imagem";
      desenharForm();
    }
    else if (a === "tirar-capa") { tirarCapaImagem(); d._capaImagem = true; desenharForm(); }
  });

  // Sobe os arquivos pro Storage (bucket publicacoes)
  // Arquivos: vão direto pro Cloudflare R2 (link assinado pela função pub-upload).
  // Se o R2 não estiver configurado, cai pro Supabase Storage (limite de 50 MB).
  let progresso = "";
  async function apagarArquivos(midias) {
    const r2 = midias.filter((m) => m.r2 && m.path).map((m) => m.path);
    const sto = midias.filter((m) => !m.r2 && m.path).map((m) => m.path);
    if (r2.length) await sb.functions.invoke("pub-upload", { body: { acao: "apagar", chaves: r2 } });
    if (sto.length) await sb.storage.from("publicacoes").remove(sto);
  }

  function putComProgresso(url, arq, aoAndar) {
    return new Promise((ok, falha) => {
      const x = new XMLHttpRequest();
      x.open("PUT", url);
      x.setRequestHeader("Content-Type", arq.type);
      x.upload.onprogress = (e) => { if (e.lengthComputable) aoAndar(Math.round((e.loaded / e.total) * 100)); };
      x.onload = () => (x.status >= 200 && x.status < 300 ? ok() : falha(new Error("o R2 respondeu " + x.status)));
      x.onerror = () => falha(new Error("a conexão caiu no meio do envio"));
      x.send(arq);
    });
  }

  async function subirArquivo(arq) {
    if (espaco && espaco.bytes + arq.size > espaco.limite) {
      throw new Error("não cabe no Cloudflare: o espaço está em " + gb(espaco.bytes) + " GB e a trava é 9 GB. Tire da fila posts antigos pra liberar espaço.");
    }
    const { data, error } = await sb.functions.invoke("pub-upload", { body: { acao: "url", nome: arq.name, tipo: arq.type, tamanho: arq.size } });
    if (error && error.context && error.context.status === 409) {
      const j = await error.context.json().catch(() => ({}));
      throw new Error(j.erro || "o espaço do Cloudflare chegou na trava de 9 GB.");
    }
    if (!error && data && data.envio) {
      await putComProgresso(data.envio, arq, (pct) => { progresso = "Subindo " + arq.name + ": " + pct + "%"; const el = document.querySelector(".pub-envio"); if (el) el.firstChild.textContent = progresso; });
      return { path: data.chave, url: data.publica, r2: true };
    }
    // Sem R2: Supabase Storage
    if (arq.size > AVISO_MB * 1048576 && !confirm(arq.name + " tem " + Math.round(arq.size / 1048576) + " MB e o R2 não respondeu. No Supabase pode passar do limite. Tentar mesmo assim?")) return null;
    const limpo = arq.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9.]+/g, "-").toLowerCase();
    const caminho = (crypto.randomUUID ? crypto.randomUUID() : Date.now()) + "/" + limpo;
    const r = await sb.storage.from("publicacoes").upload(caminho, arq, { contentType: arq.type, upsert: false });
    if (r.error) throw new Error(/size|large|exceed/i.test(r.error.message) ? "o arquivo passou do limite do Supabase." : r.error.message);
    return { path: caminho, url: sb.storage.from("publicacoes").getPublicUrl(caminho).data.publicUrl };
  }

  async function subir(arquivos) {
    for (const arq of arquivos) {
      const tipo = arq.type.startsWith("video") ? "video" : arq.type.startsWith("image") ? "image" : null;
      if (!tipo) { alert(arq.name + ": formato não aceito. Use MP4, MOV, JPG, PNG ou WEBP."); continue; }
      enviando++;
      progresso = "";
      desenharForm();
      try {
        const m = await subirArquivo(arq);
        if (m && d) d.midias.push(Object.assign(m, { tipo, tamanho: arq.size, nome: arq.name }));
      } catch (e) {
        alert("Não consegui subir " + arq.name + ": " + e.message);
      }
      enviando--;
      progresso = "";
      if (d) desenharForm();
    }
    carregarEspaco();
  }


  function validar() {
    const v = d.midias.filter((m) => m.tipo === "video").length;
    const f = d.midias.filter((m) => m.tipo === "image").length;
    if (!d.redes.length) return "Marque pelo menos uma rede.";
    if (!d.midias.length) return "Suba o vídeo ou as fotos do post.";
    if ((d.redes.includes("yt") || d.redes.includes("tk")) && !v) return "YouTube e TikTok precisam de um vídeo.";
    if (d.redes.includes("ig")) {
      if (d.formato === "reel" && !v) return "O Reel precisa de um vídeo.";
      if (d.formato === "feed" && !f) return "A foto no feed precisa de uma foto.";
      if (d.formato === "carrossel" && (d.midias.length < 2 || d.midias.length > 10)) return "O carrossel precisa de 2 a 10 arquivos.";
    }
    if (d.legenda.length > LIMITE_LEGENDA) return "A legenda passou de " + LIMITE_LEGENDA + " caracteres.";
    if (temCapa() && d._capaImagem && !d.capa_url) return "Suba a imagem da capa (ou escolha outra opção de capa).";
    if (d.yt_titulo.length > 100) return "O título do YouTube passou de 100 caracteres.";
    if (d.quando === "agendar") {
      if (!d.data || !d.hora) return "Escolha o dia e a hora.";
      if (new Date(d.data + "T" + d.hora).getTime() < Date.now() - 60000) return "Esse horário já passou. Escolha um horário futuro ou use Publicar agora.";
    }
    return null;
  }

  async function salvar(btn) {
    if (enviando) return alert("Espere o arquivo terminar de subir.");
    const erro = d.quando === "rascunho" ? (d.redes.length ? null : "Marque pelo menos uma rede.") : validar();
    if (erro) return alert(erro);
    const reg = {
      titulo_interno: d.titulo_interno.trim() || null, redes: d.redes, formato: d.redes.includes("ig") ? d.formato : "reel",
      legenda: d.legenda, yt_titulo: d.yt_titulo.trim() || null, opcoes: d.opcoes, midias: d.midias, capa_url: d.capa_url || null,
      serie: d.serie || null,
      card_id: d.card_id || null,
      status: d.quando === "rascunho" ? "rascunho" : "agendado",
      agendado_para: d.quando === "agora" ? new Date().toISOString() : d.quando === "agendar" ? new Date(d.data + "T" + d.hora).toISOString() : null,
      resultado: {},
    };
    if (d.id) reg.id = d.id;
    btn.disabled = true; btn.textContent = "Salvando...";
    const r = await sb.from("pub_posts").upsert(reg).select().single();
    btn.disabled = false; btn.textContent = "Salvar";
    if (r.error) { console.error(r.error); return alert("Não consegui salvar. Confira se o js/publicacao-setup.sql já rodou no Supabase. (" + r.error.message + ")"); }
    foto = JSON.stringify(d);
    d = null;
    mostrar("fila");
    const jaJa = reg.agendado_para && new Date(reg.agendado_para).getTime() <= Date.now() + 60000;
    aviso(reg.status === "rascunho" ? "Rascunho guardado." : jaJa ? "Na fila! Sai em até 1 minuto." : "Agendado pra " + dataHora(reg.agendado_para) + ".", "ok");
  }

  async function tentarDeNovo(btn) {
    const res = {};
    Object.keys(d.resultado || {}).forEach((r) => { if (d.resultado[r].status === "ok") res[r] = d.resultado[r]; });
    btn.disabled = true;
    const r = await sb.from("pub_posts").update({ status: "agendado", agendado_para: new Date().toISOString(), resultado: res }).eq("id", d.id);
    if (r.error) { btn.disabled = false; return alert("Não consegui: " + r.error.message); }
    d = null;
    mostrar("fila");
    aviso("Tentando de novo nas redes que falharam. Sai em até 1 minuto.", "ok");
  }

  // ===================================================================
  botaoNav.addEventListener("click", () => { if (!d) mostrar(vista); });

  // Chamado pelo card da Produção: abre a aba já no editor
  function irPraAba() {
    if (d && !sairDoEditor()) return false;
    botaoNav.click();
    if (vista === "contas") mostrar("fila");
    return true;
  }
  window.PubPainel = {
    // Post novo já ligado ao vídeo (card): nome, dia e legenda vêm do card
    novoDoCard(card, extra) {
      if (!irPraAba()) return;
      abrirEditor(null);
      d.card_id = card.id;
      d.card_titulo = card.titulo || "";
      d.titulo_interno = card.titulo || "";
      if (extra && extra.legenda) d.legenda = extra.legenda;
      if (extra && extra.data) d.data = extra.data;
      foto = "";
      const nome = document.querySelector('#pubEditor [data-campo="titulo_interno"]');
      if (nome) nome.value = d.titulo_interno;
      desenharForm();
    },
    async abrir(id, card, extra) {
      if (!irPraAba()) return;
      const { data, error } = await sb.from("pub_posts").select("*").eq("id", id).maybeSingle();
      if (error || !data) return alert("Não achei esse post.");
      abrirEditor(data);
      if (d && card) {
        d.card_titulo = card.titulo || "";
        foto = JSON.stringify(d);
        // Rascunho sem legenda (nasceu da data do card): puxa a legenda do roteiro do cliente
        if (!String(d.legenda || "").trim() && extra && extra.legenda && ["rascunho", "agendado", "erro"].includes(d.status)) d.legenda = extra.legenda;
        desenharForm();
      }
    },
  };
  try { if (localStorage.getItem("painelAbaAtiva") === "cc-publicacao") mostrar(vista); } catch (e) {}
})();
