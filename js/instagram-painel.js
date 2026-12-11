// =====================================================================
// ABA INSTAGRAM (Criação de Conteúdo)
//  - Métricas: vêm direto da API oficial da Meta pela Edge Function
//    ig-insights (seguidores, novos por dia, alcance por dia) + leads e
//    DMs do banco. Nada passa pelo Metricool nem pelo radar.
//  - Automações: o "ManyChat" (comentou a palavra, recebe a DM com botão).
//    Tabelas ig_* (js/instagram-setup.sql). Quem responde sozinho é a
//    Edge Function instagram-webhook.
//
// Modelo da conversa (ig_automations.flow):
//   { steps: [ { id, message, buttons:[{ title, next } | { title, url }] } ] }
//   A Mensagem 1 é SEMPRE o primeiro item; ela nasce de "Sua mensagem" +
//   "Texto do botão". Botão sem next e sem url = encerra (não é enviado).
// =====================================================================
(function () {
  const botaoNav = document.querySelector('.item-nav[data-tab="cc-instagram"]');
  const aba = document.getElementById("painel-cc-instagram");
  if (!botaoNav || !aba) return;

  const LIMITE_BOTAO = 20;   // o Instagram corta o título do botão em 20
  const MAX_ANEXADOS = 3;    // botões colados no balão
  const EMOJIS = ["🤍", "👀", "😍", "🥰", "😂", "😮", "🔥", "✨", "💌", "👉", "🙌", "💕"];
  const ICONE_LINK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
  const ICONE_GRAFICO = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/></svg>';
  const ICONE_DM = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/></svg>';

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nBR = (n) => Number(n || 0).toLocaleString("pt-BR");
  const $ = (id) => document.getElementById(id);
  const pareceUrl = (s) => /^(https?:\/\/|www\.)\S+$/i.test((s || "").trim());
  const urlValida = (s) => /^https?:\/\/\S+\.\S+/i.test((s || "").trim());
  const avisoTopo = (txt, tipo) => { const a = $("igpAviso"); a.textContent = txt || ""; a.className = "rot-aviso " + (tipo || "alerta"); a.hidden = !txt; };

  let vista = "metricas";
  let automacoes = [];
  let tabelasOk = true;

  // ===================================================================
  // TROCA DE VISTA (Métricas / Automações)
  // ===================================================================
  aba.querySelectorAll("[data-igp-vista]").forEach((b) =>
    b.addEventListener("click", () => { if (sairDoEditor()) mostrarVista(b.dataset.igpVista); }));

  function mostrarVista(v) {
    vista = v;
    aba.querySelectorAll("[data-igp-vista]").forEach((b) => b.classList.toggle("ativo", b.dataset.igpVista === v));
    const auto = v === "automacoes";
    $("igpMetricas").hidden = auto;
    $("igpAutomacoes").hidden = !auto;
    $("igpEditor").hidden = true;
    $("igpNova").hidden = !auto;
    $("igpDicaVista").textContent = {
      metricas: "O placar do plano: crescimento de verdade rumo à meta.",
      series: "Cada série da Linha editorial contra o alvo do mês.",
      posts: "Qual post entregou mais em cada objetivo.",
      publico: "Quem te segue, quando está online e o teste da dobradinha.",
      comunidade: "Quem comenta, o que pedem e as marcas que te marcaram.",
      pessoas: "Todo mundo que interagiu, com a lista de espera.",
      automacoes: "Quem comentar a palavra certa recebe a DM sozinho.",
    }[v] || "";
    avisoTopo("");
    if (auto) return carregarAutomacoes();
    // Visão geral, Séries e Posts moram em js/instagram-estrategia.js
    if (window.IGC && (v === "comunidade" || v === "pessoas")) return IGC[v]($("igpMetricas"));
    if (window.IGPU && v === "publico") return IGPU.publico($("igpMetricas"));
    if (window.IGE) { const f = { metricas: IGE.geral, series: IGE.series, posts: IGE.posts }[v]; if (f) return f($("igpMetricas")); }
    carregarMetricas();
  }

  // ===================================================================
  // MÉTRICAS (API da Meta)
  // ===================================================================
  async function contar(tabela, filtro) {
    try {
      let q = sb.from(tabela).select("*", { count: "exact", head: true });
      if (filtro) q = filtro(q);
      const { count, error } = await q;
      if (error) throw error;
      return count || 0;
    } catch (e) { return null; }
  }

  async function lerInsights() {
    try {
      const { data, error } = await sb.functions.invoke("ig-insights", { method: "GET" });
      if (error) throw error;
      return data;
    } catch (e) { console.warn("ig-insights indisponível:", e); return null; }
  }

  async function carregarMetricas() {
    const box = $("igpMetricas");
    box.innerHTML = '<div class="cartao"><p class="igp-dica">Buscando os números na Meta...</p></div>';
    const desde = new Date(Date.now() - 7 * 864e5).toISOString();
    const [dados, leads, dms] = await Promise.all([
      lerInsights(),
      contar("ig_leads"),
      contar("ig_deliveries", (q) => q.eq("status", "ok").gte("ts", desde)),
    ]);
    if (vista !== "metricas") return;
    if (leads === null) avisoTopo("Falta rodar o js/instagram-setup.sql no Supabase: por enquanto leads e DMs aparecem zerados.");

    const cartao = (rot, valor, nota, i) =>
      '<div class="cartao-fluxo" style="--i:' + i + '"><span class="rotulo-cartao-fluxo">' + rot + '</span><span class="valor-cartao-fluxo">' + valor + '</span><span class="nota-cartao-fluxo">' + nota + "</span></div>";

    if (!dados || !dados.conectado) {
      box.innerHTML =
        '<div class="cartoes-fluxo">' +
        cartao("Seguidores", "Sem dados", "conecte o Instagram", 0) +
        cartao("Novos seguidores", "Sem dados", "últimos 15 dias", 1) +
        cartao("Leads captados", nBR(leads), "pelas automações", 2) +
        cartao("DMs enviadas", nBR(dms), "últimos 7 dias", 3) +
        "</div>" +
        '<div class="cartao igp-vazio"><div class="igp-icone">' + ICONE_GRAFICO + "</div>" +
        "<h2>Conecte seu Instagram pra ver as métricas</h2>" +
        "<p>Quando o token da Meta estiver nos segredos do Supabase e a função ig-insights estiver publicada, aqui aparecem os seguidores, os novos seguidores por dia e o alcance, sem depender de rotina nenhuma.</p></div>";
      return;
    }

    const novos = dados.novos_por_dia || [];
    const alcance = dados.alcance_por_dia || [];
    const somaNovos = novos.reduce((s, d) => s + d.valor, 0);
    const somaAlcance = alcance.reduce((s, d) => s + d.valor, 0);
    box.innerHTML =
      '<div class="cartoes-fluxo">' +
      cartao("Seguidores", nBR(dados.seguidores), "@" + esc(dados.username || ""), 0) +
      cartao("Novos seguidores", (somaNovos > 0 ? "+" : "") + nBR(somaNovos), "últimos 15 dias", 1) +
      cartao("Leads captados", nBR(leads), "pelas automações", 2) +
      cartao("DMs enviadas", nBR(dms), "últimos 7 dias", 3) +
      "</div>" +
      '<div class="igp-graficos">' +
      '<div class="cartao"><h2>Novos seguidores por dia</h2><p class="igp-dica">Passe o mouse nas barras pra ver o número de cada dia.</p>' + grafico(novos, "novos") + "</div>" +
      '<div class="cartao"><h2>Alcance por dia</h2><p class="igp-dica">' + nBR(somaAlcance) + " contas alcançadas somando os dias.</p>" + grafico(alcance, "contas") + "</div>" +
      "</div>";
  }

  function grafico(serie, unidade) {
    if (!serie.length) return '<p class="igp-dica" style="margin-top:20px">Sem dados nesse período.</p>';
    const max = Math.max(1, ...serie.map((d) => d.valor));
    const dia = (s) => { const p = String(s).split("-"); return p[2] + "/" + p[1]; };
    return '<div class="igp-barras">' +
      serie.map((d) => '<div class="igp-barra" style="height:' + Math.max(2, (d.valor / max) * 100) + '%"><span>' + dia(d.dia) + ": " + nBR(d.valor) + " " + unidade + "</span></div>").join("") +
      '</div><div class="igp-eixo"><span>' + dia(serie[0].dia) + "</span><span>" + dia(serie[serie.length - 1].dia) + "</span></div>";
  }

  // ===================================================================
  // AUTOMAÇÕES: lista
  // ===================================================================
  async function carregarAutomacoes() {
    const box = $("igpAutomacoes");
    box.innerHTML = '<div class="lb-vazio">Carregando automações...</div>';
    try {
      const { data, error } = await sb.from("ig_automations").select("*").order("updated_at", { ascending: false });
      if (error) throw error;
      automacoes = data || [];
      tabelasOk = true;
    } catch (e) {
      console.warn("ig_automations indisponível:", e);
      automacoes = [];
      tabelasOk = false;
      avisoTopo("Falta rodar o js/instagram-setup.sql no Supabase. Dá pra abrir o editor e ver a prévia, mas salvar só funciona depois disso.");
    }
    if (vista !== "automacoes") return;
    desenharLista();
  }

  function desenharLista() {
    const box = $("igpAutomacoes");
    if (!automacoes.length) {
      box.innerHTML = '<div class="cartao igp-vazio"><div class="igp-icone">' + ICONE_DM + "</div>" +
        "<h2>Nenhuma automação ainda</h2>" +
        "<p>Crie a primeira: escolha a palavra que as pessoas vão comentar e a mensagem que elas recebem no direct.</p>" +
        '<p style="margin-top:16px"><button type="button" class="btn-novo-card" data-igp="nova">+ Nova automação</button></p></div>';
      return;
    }
    box.innerHTML = '<div class="lb-lista">' + automacoes.map((a) => {
      const palavras = a.match_any ? '<span class="lb-tag">qualquer palavra</span>'
        : (a.keyword || "").split(",").filter(Boolean).map((k) => '<span class="lb-tag">' + esc(k.trim()) + "</span>").join("") || '<span class="lb-tag">sem palavra</span>';
      const passos = (a.flow && a.flow.steps) || [];
      const b1 = passos[0] && passos[0].buttons && passos[0].buttons[0];
      const tipo = b1 && b1.url ? "link" : passos.length > 1 ? passos.length + " mensagens" : "1 mensagem";
      return '<div class="lb-item' + (a.active ? "" : " inativo") + '" data-igp-id="' + esc(a.id) + '">' +
        '<div class="lb-ic">' + ICONE_DM.replace('width="26" height="26"', "") + "</div>" +
        '<div class="lb-txt"><div class="lb-tit">' + esc(a.nome || "Sem nome") + '</div><div class="igp-palavras">' + palavras + "</div></div>" +
        '<span class="lb-cliques">' + esc(tipo) + "</span>" +
        '<button type="button" class="lb-chave' + (a.active ? " ligada" : "") + '" data-igp="chave" title="' + (a.active ? "Ligada: clique pra desligar" : "Desligada: clique pra ligar") + '" aria-label="Ligar ou desligar"></button>' +
        '<button type="button" class="igp-btn-apagar" data-igp="apagar" title="Apagar">×</button>' +
        "</div>";
    }).join("") + "</div>";
  }

  $("igpAutomacoes").addEventListener("click", async (e) => {
    const acao = e.target.closest("[data-igp]");
    if (acao && acao.dataset.igp === "nova") return abrirEditor(null);
    const item = e.target.closest("[data-igp-id]");
    if (!item) return;
    const reg = automacoes.find((a) => a.id === item.dataset.igpId);
    if (!reg) return;
    if (acao && acao.dataset.igp === "chave") {
      const novo = !reg.active;
      const r = await sb.from("ig_automations").update({ active: novo }).eq("id", reg.id);
      if (r.error) return alert("Não consegui mudar: " + r.error.message);
      reg.active = novo;
      desenharLista();
      return;
    }
    if (acao && acao.dataset.igp === "apagar") {
      if (!confirm('Apagar a automação "' + (reg.nome || "") + '"? Isso não pode ser desfeito.')) return;
      const r = await sb.from("ig_automations").delete().eq("id", reg.id);
      if (r.error) return alert("Não consegui apagar: " + r.error.message);
      automacoes = automacoes.filter((a) => a.id !== reg.id);
      desenharLista();
      return;
    }
    abrirEditor(reg);
  });

  $("igpNova").addEventListener("click", () => abrirEditor(null));

  // ===================================================================
  // EDITOR
  // ===================================================================
  let d = null;          // rascunho
  let foto = "";         // pra saber se tem algo não salvo
  let proximoId = 2;
  let posts = null;      // posts da conta (null = carregando)
  let arquivos = [];     // biblioteca (ig_assets)

  function vazio() {
    return {
      id: null, nome: "Nova automação", active: true,
      keywords: [], match_any: false, media_ids: [],
      public_reply: "", variants: [],
      msg1: "", botao: true, botaoTexto: "", modo: "conversa", link: "",
      asset_ids: [], steps: [],
    };
  }

  function deRegistro(reg) {
    const e = vazio();
    e.id = reg.id; e.nome = reg.nome || "Sem nome"; e.active = reg.active !== false;
    e.keywords = (reg.keyword || "").split(",").map((s) => s.trim()).filter(Boolean);
    e.match_any = !!reg.match_any;
    e.media_ids = (reg.media_ids || []).slice();
    e.public_reply = reg.public_reply || "";
    e.variants = (reg.public_reply_variants || []).slice();
    e.asset_ids = (reg.asset_ids || []).slice();
    const passos = (reg.flow && reg.flow.steps) || [];
    const p1 = passos[0];
    let resto = passos.slice(1);
    if (p1) {
      e.msg1 = p1.message || "";
      const b = (p1.buttons || [])[0];
      if (b && (b.tipo === "link" || (b.url !== undefined && b.next === undefined))) {
        e.modo = "link"; e.link = b.url || ""; e.botaoTexto = b.title || "";
      } else if (b) {
        e.modo = "conversa"; e.botaoTexto = b.title || "";
        const i = resto.findIndex((s) => String(s.id) === String(b.next));
        if (i > 0) resto = [resto[i]].concat(resto.slice(0, i), resto.slice(i + 1));
      } else {
        e.botao = false;
      }
      if (!e.asset_ids.length && p1.assets) e.asset_ids = p1.assets.slice();
    }
    e.steps = resto.map((s) => ({
      id: Number(s.id),
      message: s.message || "",
      buttons: (s.buttons || []).map((b) => ({
        title: b.title || "",
        dest: b.tipo || (b.url !== undefined ? "link" : b.next !== undefined && b.next !== null ? "step" : "end"),
        next: b.next == null ? null : Number(b.next),
        url: b.url || "",
      })),
    }));
    proximoId = Math.max(1, ...e.steps.map((s) => s.id)) + 1;
    return e;
  }

  function paraRegistro() {
    const p1 = { id: 1, message: d.msg1.trim(), buttons: [], assets: d.asset_ids.slice() };
    if (d.botao) {
      if (d.modo === "link") p1.buttons.push({ title: d.botaoTexto.trim() || "Acessar", url: d.link.trim(), tipo: "link" });
      else if (d.steps.length) p1.buttons.push({ title: d.botaoTexto.trim() || "Continuar", next: d.steps[0].id, tipo: "step" });
    }
    // No modo "Um link" é uma etapa só
    const resto = d.modo === "conversa" ? d.steps.map((s) => ({
      id: s.id,
      message: s.message.trim(),
      buttons: s.buttons.map((b) =>
        b.dest === "link" ? { title: b.title.trim(), url: b.url.trim(), tipo: "link" }
          : b.dest === "step" ? { title: b.title.trim(), next: b.next, tipo: "step" }
          : { title: b.title.trim(), tipo: "end" }),
    })) : [];
    const reg = {
      nome: d.nome.trim() || "Nova automação",
      keyword: d.keywords.join(","),
      match_any: d.match_any,
      active: d.active,
      media_ids: d.media_ids,
      public_reply: d.public_reply.trim(),
      public_reply_variants: d.variants.map((v) => v.trim()).filter(Boolean),
      flow: { steps: [p1].concat(resto) },
      asset_ids: d.asset_ids,
    };
    if (d.id) reg.id = d.id;
    return reg;
  }

  const sujo = () => !!d && JSON.stringify(d) !== foto;

  // Retorna true se pode sair (salvo ou ela confirmou)
  function sairDoEditor() {
    if (!d) return true;
    if (sujo() && !confirm("Você tem alterações não salvas nessa automação. Sair mesmo assim?")) return false;
    d = null;
    $("igpEditor").hidden = true;
    $("igpEditor").innerHTML = "";
    return true;
  }

  // Não perder o que foi digitado: segura o clique no menu e o fechar da página
  document.querySelector(".nav-sidebar").addEventListener("click", (e) => {
    const item = e.target.closest(".item-nav");
    if (!item || !d || item === botaoNav) return;
    if (!sairDoEditor()) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  window.addEventListener("beforeunload", (e) => { if (sujo()) { e.preventDefault(); e.returnValue = ""; } });

  async function abrirEditor(reg) {
    d = reg ? deRegistro(reg) : vazio();
    if (!reg) proximoId = 2;
    foto = JSON.stringify(d);
    posts = null;
    $("igpMetricas").hidden = true;
    $("igpAutomacoes").hidden = true;
    $("igpNova").hidden = true;
    const ed = $("igpEditor");
    ed.hidden = false;
    ed.innerHTML =
      '<div class="igp-editor-topo">' +
      '<button type="button" class="lb-btn-sec" data-ed="voltar">← Automações</button>' +
      '<input class="igp-nome" data-campo="nome" value="' + esc(d.nome) + '" aria-label="Nome da automação">' +
      '<span class="igp-espaco"></span>' +
      '<span class="igp-ligada"><button type="button" class="lb-chave' + (d.active ? " ligada" : "") + '" data-ed="ativa" aria-label="Ligar ou desligar"></button><span id="igpRotAtiva">' + (d.active ? "Ligada" : "Desligada") + "</span></span>" +
      '<button type="button" class="btn-salvar-quadro" data-ed="salvar">Salvar</button>' +
      "</div>" +
      '<div class="lb-grade">' +
      '<div id="igpForm"></div>' +
      '<aside class="lb-previa">' +
      '<div class="lb-celular igp-celular">' +
      '<div class="igp-tela-topo"><div class="igp-avatar"></div><div class="igp-conta">sua_conta<small>Instagram</small></div></div>' +
      '<div class="igp-chat" id="igpChat"></div>' +
      '<div class="igp-tela-rodape"><div>Mensagem...</div></div>' +
      "</div>" +
      '<span class="lb-previa-rot">Prévia ao vivo · botão sem destino não aparece</span>' +
      "</aside></div>";
    desenharForm();
    window.scrollTo(0, 0);

    // Posts da conta e biblioteca, tolerante a falha
    const [p, a] = await Promise.all([
      sb.functions.invoke("ig-media", { method: "GET" }).then((r) => (r.error ? null : r.data)).catch(() => null),
      sb.from("ig_assets").select("*").order("created_at", { ascending: false }).then((r) => (r.error ? [] : r.data || [])).catch(() => []),
    ]);
    if (!d) return;
    posts = p && p.conectado ? p.posts || [] : [];
    arquivos = a;
    desenharPosts();
    desenharArquivos();
    atualizarPrevia();
  }

  // ---------- Formulário ----------
  function desenharForm() {
    const f = $("igpForm");
    if (!f) return;
    f.innerHTML = blocoGatilho() + blocoResposta();
    desenharPosts();
    desenharArquivos();
    atualizarPrevia();
  }

  function contador(txt, id) {
    const n = (txt || "").length;
    return '<span class="igp-contador' + (n > LIMITE_BOTAO ? " estourou" : "") + '" id="' + id + '">' + n + "/" + LIMITE_BOTAO + "</span>";
  }
  function barraEmojis(alvo) {
    return '<div class="igp-emojis">' + EMOJIS.map((e) => '<button type="button" data-ed="emoji" data-alvo="' + alvo + '" data-e="' + e + '">' + e + "</button>").join("") + "</div>";
  }

  function blocoGatilho() {
    return '<div class="lb-cartao">' +
      '<div class="igp-bloco-tit"><span class="igp-num">1</span><h4>O gatilho<small>O que faz a DM disparar</small></h4></div>' +

      '<div class="lb-campo igp-campo"><label>Palavras que ativam</label>' +
      '<div class="igp-tags' + (d.match_any ? " desligado" : "") + '" data-ed="focar-tag">' +
      d.keywords.map((k, i) => '<span class="igp-tag">' + esc(k) + '<button type="button" data-ed="tirar-tag" data-i="' + i + '" aria-label="Remover">×</button></span>').join("") +
      '<input id="igpTag" placeholder="' + (d.keywords.length ? "" : "Digite uma palavra e aperte Enter") + '"' + (d.match_any ? " disabled" : "") + "></div>" +
      '<p class="lb-dica">Ex: QUERO, LINK, EU QUERO. Não diferencia maiúscula nem acento.</p></div>' +

      '<div class="igp-linha"><button type="button" class="lb-chave' + (d.match_any ? " ligada" : "") + '" data-ed="match-any" aria-label="Qualquer palavra ativa"></button>' +
      "<span>Qualquer palavra ativa <span style=\"color:var(--texto-suave)\">(qualquer comentário no post dispara)</span></span></div>" +

      '<div class="igp-sep"></div>' +
      '<div class="lb-campo igp-campo"><label>Em quais posts</label><p class="lb-dica" id="igpPostsDica" style="margin:0 0 8px">Nenhum escolhido = vale pra todos os posts.</p><div id="igpPosts"></div></div>' +

      '<div class="igp-sep"></div>' +
      '<div class="lb-campo" style="margin-bottom:0"><label for="igpPublico">Resposta no comentário</label>' +
      '<input id="igpPublico" data-campo="public_reply" value="' + esc(d.public_reply) + '" placeholder="Ex: Te chamei no direct!">' +
      '<p class="lb-dica">Texto público que responde quem comentou. Com variações, o sistema alterna entre elas (parece mais natural).</p>' +
      d.variants.map((v, i) => '<div class="igp-variante"><input data-campo="variante" data-i="' + i + '" value="' + esc(v) + '" placeholder="Variação ' + (i + 2) + '"><button type="button" class="igp-btn-apagar" data-ed="tirar-variante" data-i="' + i + '" title="Remover">×</button></div>').join("") +
      '<button type="button" class="igp-link-sec" data-ed="add-variante">+ Adicionar variação A/B</button></div>' +
      "</div>";
  }

  function blocoResposta() {
    let h = '<div class="lb-cartao">' +
      '<div class="igp-bloco-tit"><span class="igp-num">2</span><h4>A resposta<small>O que a pessoa recebe na DM</small></h4></div>' +
      '<div class="lb-campo igp-campo"><label for="igpMsg1">Sua mensagem</label>' +
      '<textarea id="igpMsg1" data-campo="msg1" rows="4" placeholder="Oi! Que bom que você comentou. Toca no botão aqui embaixo.">' + esc(d.msg1) + "</textarea>" +
      barraEmojis("igpMsg1") + "</div>" +
      '<div class="igp-linha"><button type="button" class="lb-chave' + (d.botao ? " ligada" : "") + '" data-ed="botao" aria-label="Botão na mensagem"></button><span>Botão na mensagem</span></div>';

    if (d.botao) {
      h += '<div class="lb-campo igp-campo"><label for="igpBotao">Texto do botão</label>' +
        '<input id="igpBotao" data-campo="botaoTexto" value="' + esc(d.botaoTexto) + '" placeholder="Ex: Quero receber">' +
        contador(d.botaoTexto, "igpBotaoCont") + "</div>" +
        '<div class="lb-campo igp-campo"><label>O que o botão faz quando ela toca</label>' +
        '<div class="alternador-visualizacao" style="display:inline-flex">' +
        '<button type="button" class="btn-alternador' + (d.modo === "link" ? " ativo" : "") + '" data-ed="modo" data-v="link">Um link</button>' +
        '<button type="button" class="btn-alternador' + (d.modo === "conversa" ? " ativo" : "") + '" data-ed="modo" data-v="conversa">Continua a conversa</button>' +
        "</div></div>";
      if (d.modo === "link") {
        h += '<div class="lb-campo igp-campo"><label for="igpLink">Link completo</label>' +
          '<textarea id="igpLink" class="igp-link" data-campo="link" placeholder="https://...">' + esc(d.link) + "</textarea>" +
          '<p class="lb-dica">O link vai AQUI, nunca no nome do botão. A pessoa vê só o nome bonito do botão; o link fica invisível.</p></div>';
      } else {
        h += construtor();
      }
    } else {
      h += '<p class="lb-dica" style="margin:-6px 0 12px">Sem botão, a pessoa recebe só a mensagem.</p>';
    }

    h += '<div class="igp-sep"></div>' +
      '<div class="lb-campo" style="margin-bottom:0"><label>Anexar um arquivo <span style="font-weight:400">(opcional)</span></label>' +
      '<p class="lb-dica" style="margin:0 0 8px">PDF, áudio, foto ou vídeo da sua biblioteca, enviado junto com a Mensagem 1.</p><div id="igpArquivos"></div></div>' +
      "</div>";
    return h;
  }

  function nomePasso(id) {
    const i = d.steps.findIndex((s) => s.id === Number(id));
    return i >= 0 ? "Mensagem " + (i + 2) : "";
  }

  function construtor() {
    return '<div class="lb-campo igp-campo"><label>A conversa</label><div class="igp-seq">' +
      '<div class="igp-msg ref"><div class="igp-msg-topo"><b>Mensagem 1</b><span class="lb-dica" style="margin:0">edite lá em cima</span></div>' +
      '<div class="igp-msg-ref" id="igpRefTexto">' + (esc(d.msg1) || "(escreva em \"Sua mensagem\")") + "</div>" +
      '<p class="lb-dica">Botão: <b id="igpRefBotao">' + (esc(d.botaoTexto) || "(sem texto)") + "</b> " + (d.steps.length ? "→ vai pra Mensagem 2" : "(adicione a Mensagem 2 pra ele ter destino)") + "</p></div>" +
      d.steps.map((s, i) => cartaoPasso(s, i)).join("") +
      '<div><button type="button" class="lb-btn-sec" data-ed="add-passo">+ Adicionar mensagem</button></div>' +
      "</div></div>";
  }

  function cartaoPasso(s, i) {
    const comDestino = s.buttons.filter((b) => b.dest !== "end").length;
    return '<div class="igp-msg">' +
      '<div class="igp-msg-topo"><b>Mensagem ' + (i + 2) + '</b><button type="button" class="igp-link-sec" style="color:var(--vermelho-erro)" data-ed="tirar-passo" data-passo="' + s.id + '">Remover</button></div>' +
      '<div class="lb-campo"><textarea id="igpPasso' + s.id + '" data-campo="passo-msg" data-passo="' + s.id + '" rows="3" placeholder="Texto da mensagem ' + (i + 2) + '">' + esc(s.message) + "</textarea>" + barraEmojis("igpPasso" + s.id) + "</div>" +
      s.buttons.map((b, j) => editorBotao(s, b, j)).join("") +
      (comDestino > MAX_ANEXADOS ? '<p class="rot-aviso alerta">Mais de ' + MAX_ANEXADOS + " botões: o Instagram só cola " + MAX_ANEXADOS + " no balão. Os de \"ir pra outra mensagem\" ainda funcionam como pílulas, mas o ideal é até " + MAX_ANEXADOS + ".</p>" : "") +
      '<button type="button" class="igp-link-sec" data-ed="add-botao" data-passo="' + s.id + '">+ Adicionar botão</button>' +
      "</div>";
  }

  function editorBotao(s, b, j) {
    const outros = d.steps.filter((x) => x.id !== s.id);
    let h = '<div class="igp-botao-ed"><div class="igp-botao-linha lb-campo">' +
      '<div><input data-campo="btn-titulo" data-passo="' + s.id + '" data-j="' + j + '" value="' + esc(b.title) + '" placeholder="Nome do botão">' + contador(b.title, "igpCont" + s.id + "_" + j) + "</div>" +
      '<select data-campo="btn-dest" data-passo="' + s.id + '" data-j="' + j + '">' +
      '<option value="step"' + (b.dest === "step" ? " selected" : "") + ">Ir pra outra mensagem</option>" +
      '<option value="link"' + (b.dest === "link" ? " selected" : "") + ">Abrir um link</option>" +
      '<option value="end"' + (b.dest === "end" ? " selected" : "") + ">Encerrar</option></select>" +
      '<button type="button" class="igp-btn-apagar" data-ed="tirar-botao" data-passo="' + s.id + '" data-j="' + j + '" title="Remover botão">×</button>' +
      "</div>";
    if (b.dest === "step") {
      h += '<div class="lb-campo"><select data-campo="btn-next" data-passo="' + s.id + '" data-j="' + j + '"><option value="">Escolha a mensagem...</option>' +
        outros.map((x) => '<option value="' + x.id + '"' + (Number(b.next) === x.id ? " selected" : "") + ">" + nomePasso(x.id) + "</option>").join("") +
        "</select>" + (outros.length ? "" : '<p class="lb-dica">Adicione outra mensagem pra poder escolher o destino.</p>') + "</div>";
    }
    if (b.dest === "link") {
      h += '<div class="lb-campo"><textarea class="igp-link" data-campo="btn-url" data-passo="' + s.id + '" data-j="' + j + '" placeholder="Cole aqui o link completo (https://...)">' + esc(b.url) + "</textarea>" +
        '<p class="lb-dica">O link vai neste campo, nunca no nome do botão.</p></div>';
    }
    if (b.dest === "end") h += '<p class="igp-fim">A conversa acaba aqui. "Encerrar" não vira um botão visível pra pessoa.</p>';
    return h + "</div>";
  }

  function desenharPosts() {
    const box = $("igpPosts");
    if (!box || !d) return;
    if (posts === null) { box.innerHTML = '<p class="lb-dica" style="margin:0">Carregando posts...</p>'; return; }
    if (!posts.length) {
      box.innerHTML = '<p class="rot-aviso" style="margin:0">Conecte o Instagram pra escolher posts específicos. Por enquanto, a automação vale pra todos os posts.</p>';
      return;
    }
    box.innerHTML = '<div class="igp-posts">' + posts.map((p) =>
      '<button type="button" class="igp-post' + (d.media_ids.includes(p.id) ? " sel" : "") + '" data-ed="post" data-id="' + esc(p.id) + '" title="' + esc(p.legenda) + '">' +
      (p.miniatura ? '<img src="' + esc(p.miniatura) + '" alt="" loading="lazy">' : "") + "</button>").join("") + "</div>";
    $("igpPostsDica").textContent = d.media_ids.length ? d.media_ids.length + " post(s) escolhido(s)." : "Nenhum escolhido = vale pra todos os posts.";
  }

  const rotuloTipo = (t) => ({ image: "foto", audio: "áudio", video: "vídeo", file: "PDF/arquivo" }[t] || t);
  function desenharArquivos() {
    const box = $("igpArquivos");
    if (!box || !d) return;
    box.innerHTML = (arquivos.length
      ? arquivos.map((a) => '<label class="lb-check" style="margin:5px 0"><input type="checkbox" data-campo="arquivo" data-id="' + esc(a.id) + '"' + (d.asset_ids.includes(a.id) ? " checked" : "") + "> " + esc(a.nome) + ' <span style="color:var(--texto-suave)">(' + esc(rotuloTipo(a.tipo)) + ")</span></label>").join("")
      : '<p class="lb-dica" style="margin:0">Sua biblioteca ainda está vazia.</p>') +
      '<button type="button" class="igp-link-sec" data-ed="novo-arquivo">+ Adicionar à biblioteca</button>';
  }

  // ---------- Eventos do editor ----------
  const passo = (id) => d.steps.find((s) => s.id === Number(id));
  const ed = $("igpEditor");

  function atualizarContador(id, txt) {
    const el = $(id);
    if (!el) return;
    el.textContent = txt.length + "/" + LIMITE_BOTAO;
    el.classList.toggle("estourou", txt.length > LIMITE_BOTAO);
  }

  ed.addEventListener("input", (e) => {
    if (!d) return;
    const el = e.target, c = el.dataset.campo;
    if (c === "nome") d.nome = el.value;
    else if (c === "public_reply") d.public_reply = el.value;
    else if (c === "variante") d.variants[+el.dataset.i] = el.value;
    else if (c === "msg1") { d.msg1 = el.value; const r = $("igpRefTexto"); if (r) r.textContent = d.msg1 || '(escreva em "Sua mensagem")'; }
    else if (c === "botaoTexto") { d.botaoTexto = el.value; atualizarContador("igpBotaoCont", el.value); const r = $("igpRefBotao"); if (r) r.textContent = d.botaoTexto || "(sem texto)"; }
    else if (c === "link") d.link = el.value;
    else if (c === "passo-msg") passo(el.dataset.passo).message = el.value;
    else if (c === "btn-titulo") { passo(el.dataset.passo).buttons[+el.dataset.j].title = el.value; atualizarContador("igpCont" + el.dataset.passo + "_" + el.dataset.j, el.value); }
    else if (c === "btn-url") passo(el.dataset.passo).buttons[+el.dataset.j].url = el.value;
    else return;
    atualizarPrevia();
  });

  function moverLinkDoNome(b) {
    if (!b.url) b.url = b.title.trim();
    b.title = "Acessar";
  }

  ed.addEventListener("change", (e) => {
    if (!d) return;
    const el = e.target, c = el.dataset.campo;
    if (c === "arquivo") {
      d.asset_ids = el.checked ? d.asset_ids.concat(el.dataset.id) : d.asset_ids.filter((x) => x !== el.dataset.id);
      atualizarPrevia();
    } else if (c === "btn-dest") {
      const b = passo(el.dataset.passo).buttons[+el.dataset.j];
      b.dest = el.value; // a escolha fica guardada mesmo com a URL ainda vazia
      if (b.dest === "link" && pareceUrl(b.title)) moverLinkDoNome(b); // colou o link no NOME
      desenharForm();
    } else if (c === "btn-next") {
      passo(el.dataset.passo).buttons[+el.dataset.j].next = el.value ? Number(el.value) : null;
      atualizarPrevia();
    }
  });

  // Saiu do campo do nome com um link dentro? Corrige sozinho.
  ed.addEventListener("focusout", (e) => {
    if (!d) return;
    const el = e.target, c = el.dataset.campo;
    if (c === "btn-titulo") {
      const b = passo(el.dataset.passo).buttons[+el.dataset.j];
      if (b.dest === "link" && pareceUrl(b.title)) { moverLinkDoNome(b); desenharForm(); }
    } else if (c === "botaoTexto" && d.modo === "link" && pareceUrl(d.botaoTexto)) {
      if (!d.link) d.link = d.botaoTexto.trim();
      d.botaoTexto = "Acessar";
      desenharForm();
    }
  });

  ed.addEventListener("keydown", (e) => {
    if (!d || e.target.id !== "igpTag") return;
    const inp = e.target;
    if ((e.key === "Enter" || e.key === ",") && inp.value.trim()) {
      e.preventDefault();
      inp.value.split(",").map((s) => s.trim()).filter(Boolean).forEach((w) => {
        if (!d.keywords.some((k) => k.toLowerCase() === w.toLowerCase())) d.keywords.push(w);
      });
      desenharForm();
      $("igpTag").focus();
    } else if (e.key === "Backspace" && !inp.value && d.keywords.length) {
      d.keywords.pop();
      desenharForm();
      $("igpTag").focus();
    }
  });

  ed.addEventListener("click", (e) => {
    if (!d) return;
    const el = e.target.closest("[data-ed]");
    if (!el) return;
    const a = el.dataset.ed;
    if (a === "voltar") { if (sairDoEditor()) mostrarVista("automacoes"); }
    else if (a === "salvar") salvar(el);
    else if (a === "ativa") { d.active = !d.active; el.classList.toggle("ligada", d.active); $("igpRotAtiva").textContent = d.active ? "Ligada" : "Desligada"; }
    else if (a === "focar-tag") { if (e.target === el) $("igpTag").focus(); }
    else if (a === "tirar-tag") { d.keywords.splice(+el.dataset.i, 1); desenharForm(); }
    else if (a === "match-any") { d.match_any = !d.match_any; desenharForm(); }
    else if (a === "botao") { d.botao = !d.botao; desenharForm(); }
    else if (a === "add-variante") { d.variants.push(""); desenharForm(); const v = ed.querySelectorAll('[data-campo="variante"]'); v[v.length - 1].focus(); }
    else if (a === "tirar-variante") { d.variants.splice(+el.dataset.i, 1); desenharForm(); }
    else if (a === "emoji") inserirEmoji(el.dataset.alvo, el.dataset.e);
    else if (a === "modo") {
      d.modo = el.dataset.v;
      if (d.modo === "link" && pareceUrl(d.botaoTexto)) { if (!d.link) d.link = d.botaoTexto.trim(); d.botaoTexto = "Acessar"; }
      desenharForm();
    }
    else if (a === "add-passo") {
      d.steps.push({ id: proximoId++, message: "", buttons: [] });
      desenharForm();
      const t = ed.querySelectorAll('[data-campo="passo-msg"]'); t[t.length - 1].focus();
    }
    else if (a === "tirar-passo") {
      const id = Number(el.dataset.passo);
      if (!confirm("Remover a " + nomePasso(id) + "?")) return;
      d.steps = d.steps.filter((s) => s.id !== id);
      d.steps.forEach((s) => s.buttons.forEach((b) => { if (b.dest === "step" && Number(b.next) === id) b.next = null; }));
      desenharForm();
    }
    else if (a === "add-botao") {
      const s = passo(el.dataset.passo);
      const seguinte = d.steps[d.steps.indexOf(s) + 1];
      s.buttons.push({ title: "", dest: seguinte ? "step" : "end", next: seguinte ? seguinte.id : null, url: "" });
      desenharForm();
    }
    else if (a === "tirar-botao") { passo(el.dataset.passo).buttons.splice(+el.dataset.j, 1); desenharForm(); }
    else if (a === "post") {
      const id = el.dataset.id;
      d.media_ids = d.media_ids.includes(id) ? d.media_ids.filter((x) => x !== id) : d.media_ids.concat(id);
      desenharPosts();
    }
    else if (a === "novo-arquivo") janelaArquivo();
  });

  function inserirEmoji(alvoId, emoji) {
    const ta = $(alvoId);
    if (!ta) return;
    const ini = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
    const fim = ta.selectionEnd == null ? ta.value.length : ta.selectionEnd;
    ta.value = ta.value.slice(0, ini) + emoji + ta.value.slice(fim);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = ini + emoji.length;
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function janelaArquivo() {
    const m = document.createElement("div");
    m.className = "igp-modal-fundo";
    m.innerHTML = '<div class="lb-cartao igp-modal">' +
      '<div class="lb-cartao-topo"><h4>Adicionar à biblioteca</h4></div>' +
      '<p class="lb-dica" style="margin:-4px 0 12px">Suba o arquivo num bucket público do Supabase Storage e cole o link público aqui.</p>' +
      '<div class="lb-campo igp-campo"><label>Nome</label><input id="igpArqNome" placeholder="Ex: Guia em PDF"></div>' +
      '<div class="lb-campo igp-campo"><label>Tipo</label><select id="igpArqTipo"><option value="file">PDF/arquivo</option><option value="image">Foto</option><option value="audio">Áudio</option><option value="video">Vídeo</option></select></div>' +
      '<div class="lb-campo igp-campo"><label>Link público</label><textarea id="igpArqUrl" class="igp-link" placeholder="https://..."></textarea></div>' +
      '<div class="igp-modal-acoes"><button type="button" class="lb-btn-sec" data-m="cancelar">Cancelar</button><button type="button" class="btn-salvar-quadro" data-m="ok">Adicionar</button></div></div>';
    document.body.appendChild(m);
    m.addEventListener("click", async (e) => {
      if (e.target === m || e.target.dataset.m === "cancelar") return m.remove();
      if (e.target.dataset.m !== "ok") return;
      const nome = $("igpArqNome").value.trim(), url = $("igpArqUrl").value.trim();
      if (!nome || !urlValida(url)) return alert("Preencha o nome e um link válido (https://...).");
      const r = await sb.from("ig_assets").insert({ nome, tipo: $("igpArqTipo").value, public_url: url }).select().single();
      if (r.error) return alert("Não consegui adicionar. Confira se o js/instagram-setup.sql já rodou no Supabase.");
      arquivos.unshift(r.data);
      d.asset_ids.push(r.data.id);
      m.remove();
      desenharArquivos();
      atualizarPrevia();
    });
  }

  // ---------- Validação e salvar ----------
  function validar() {
    if (!d.match_any && !d.keywords.length) return 'Adicione pelo menos uma palavra que ativa, ou ligue "Qualquer palavra ativa".';
    if (!d.msg1.trim()) return "Escreva a sua mensagem (a Mensagem 1).";
    if (d.botao) {
      if (!d.botaoTexto.trim()) return "Dê um nome pro botão.";
      if (d.botaoTexto.length > LIMITE_BOTAO) return "O texto do botão passou de " + LIMITE_BOTAO + " caracteres. O Instagram corta o resto.";
      if (d.modo === "link" && !urlValida(d.link)) return "Cole o link completo do botão (começando com https://).";
      if (d.modo === "conversa" && !d.steps.length) return 'No modo "Continua a conversa", adicione pelo menos a Mensagem 2.';
      if (d.modo === "conversa") {
        for (let i = 0; i < d.steps.length; i++) {
          const s = d.steps[i], nome = "Mensagem " + (i + 2);
          if (!s.message.trim()) return "A " + nome + " está vazia.";
          for (const b of s.buttons) {
            if (b.dest === "end") continue;
            if (!b.title.trim()) return "Um botão da " + nome + " está sem nome.";
            if (b.title.length > LIMITE_BOTAO) return 'O botão "' + b.title.slice(0, 20) + '..." da ' + nome + " passou de " + LIMITE_BOTAO + " caracteres.";
            if (b.dest === "link" && !urlValida(b.url)) return 'Cole o link completo do botão "' + b.title + '" da ' + nome + ".";
            if (b.dest === "step" && !passo(b.next)) return 'Escolha pra qual mensagem vai o botão "' + b.title + '" da ' + nome + ".";
          }
        }
      }
    }
    return null;
  }

  async function salvar(btn) {
    const erro = validar();
    if (erro) return alert(erro);
    btn.disabled = true;
    btn.textContent = "Salvando...";
    const r = await sb.from("ig_automations").upsert(paraRegistro()).select().single();
    btn.disabled = false;
    if (r.error) {
      btn.textContent = "Salvar";
      console.error(r.error);
      return alert(tabelasOk ? "Não consegui salvar: " + r.error.message : "Ainda não dá pra salvar: falta rodar o js/instagram-setup.sql no Supabase.");
    }
    d.id = r.data.id;
    foto = JSON.stringify(d);
    const i = automacoes.findIndex((a) => a.id === r.data.id);
    if (i >= 0) automacoes[i] = r.data; else automacoes.unshift(r.data);
    btn.textContent = "Salvo ✓";
    setTimeout(() => (btn.textContent = "Salvar"), 1500);
  }

  // ---------- Prévia ao vivo ----------
  function bolhaConta(texto, botoes, extra) {
    const vis = botoes.filter(Boolean);
    return '<div class="igp-bolha-wrap"><div class="igp-avatar"></div><div class="igp-bolha-col">' +
      '<div class="igp-msg-ig' + (vis.length ? " com-botao" : "") + '"><div class="txt">' + (esc(texto) || '<span style="color:#A8A8A8">(mensagem vazia)</span>') + "</div>" +
      vis.map((b) => '<div class="igp-botao-ig">' + (b.link ? ICONE_LINK : "") + "<span>" + esc(b.title.slice(0, LIMITE_BOTAO)) + "</span></div>").join("") +
      "</div>" + (extra || "") + "</div></div>";
  }

  function atualizarPrevia() {
    const chat = $("igpChat");
    if (!chat || !d) return;
    const palavra = d.match_any ? "qualquer coisa" : d.keywords[0] || "PALAVRA";
    let h = '<div class="igp-data">Hoje</div><div class="igp-coment">Você comentou "' + esc(palavra) + '" no post</div>';

    // Mensagem 1: o botão só aparece se tiver destino (igual ao envio de verdade)
    let b1 = null;
    if (d.botao) {
      if (d.modo === "link" && d.link.trim()) b1 = { title: d.botaoTexto || "Acessar", link: true };
      if (d.modo === "conversa" && d.steps.length) b1 = { title: d.botaoTexto || "Continuar" };
    }
    const anexos = d.asset_ids.map((id) => arquivos.find((a) => a.id === id)).filter(Boolean)
      .map((a) => '<div class="igp-anexo">📎 ' + esc(a.nome) + "</div>").join("");
    h += bolhaConta(d.msg1, [b1], anexos);

    if (d.botao && d.modo === "conversa") {
      d.steps.forEach((s, i) => {
        let toque = null;
        if (i === 0) toque = d.botaoTexto || "Continuar";
        else {
          for (const o of d.steps) {
            const b = o.buttons.find((x) => x.dest === "step" && Number(x.next) === s.id && x.title.trim());
            if (b) { toque = b.title; break; }
          }
        }
        h += toque ? '<div class="igp-eu">' + esc(toque.slice(0, LIMITE_BOTAO)) + "</div>"
          : '<div class="igp-data">Nenhum botão leva até a Mensagem ' + (i + 2) + "</div>";
        const botoes = s.buttons.map((b) => {
          if (!b.title.trim()) return null;
          if (b.dest === "link" && b.url.trim()) return { title: b.title, link: true };
          if (b.dest === "step" && passo(b.next)) return { title: b.title };
          return null; // encerrar ou sem destino: não aparece
        });
        h += bolhaConta(s.message, botoes);
      });
    }
    chat.innerHTML = h;
  }

  // ===================================================================
  // ABRIR A ABA
  // ===================================================================
  botaoNav.addEventListener("click", () => { if (!d) mostrarVista(vista); });
  try { if (localStorage.getItem("painelAbaAtiva") === "cc-instagram") mostrarVista(vista); } catch (e) {}
})();
