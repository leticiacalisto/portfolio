// =====================================================================
// ABA TIKTOK (Visão geral, Séries, Vídeos)
// Mesmo jeito da aba Instagram, com o que a API do TikTok entrega:
// seguidores, curtidas e vídeos do perfil e, em cada vídeo, views,
// curtidas, comentários e compartilhamentos. A API só dá o total de
// agora: o crescimento por dia sai da diferença entre os retratos
// diários guardados em tk_conta_diaria (o histórico começa no 1º dia
// em que o robô rodou).
// Dados: tk_conta_diaria e tk_videos (js/tiktok-setup.sql), cheios pela
// Edge Function tk-coleta todo dia às 6h05 ou no "Atualizar agora".
// Metas: painel_config "tk_estrategia". Séries: painel_config "linha_editorial".
// =====================================================================
(function () {
  const botaoNav = document.querySelector('.item-nav[data-tab="cc-tiktok"]');
  const aba = document.getElementById("painel-cc-tiktok");
  if (!botaoNav || !aba) return;
  const box = document.getElementById("tkConteudo");

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nBR = (n, casas) => Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas || 0, minimumFractionDigits: casas || 0 });
  const sinal = (n, casas) => (n > 0 ? "+" : n < 0 ? "−" : "") + nBR(Math.abs(n), casas);
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const diaCurto = (iso) => { const p = String(iso).slice(0, 10).split("-"); return p[2] + "/" + p[1]; };
  const isoDe = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const hoje = () => isoDe(new Date());
  const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
  const CORES_PADRAO = [
    ["#CFE4F7", "#A9CDEB", "#4A3226"], ["#E6DDF3", "#C3B1E1", "#4A3226"], ["#F3D3D6", "#E4A2A8", "#4A3226"], ["#DDEBBE", "#B5CC86", "#4A3226"],
    ["#EFE3C6", "#D9C48F", "#4A3226"], ["#D5EEE8", "#9FD1C4", "#4A3226"], ["#F8DCCB", "#E8B08E", "#4A3226"], ["#EDE6DC", "#C8BBA8", "#4A3226"],
  ];
  const CORES = new Proxy([], { get: (o, k) => { const c = window.CORES_ETIQUETAS || CORES_PADRAO; return typeof c[k] === "function" ? c[k].bind(c) : c[k]; } });
  const SEM = { id: "", nome: "Sem série", cor: 7, tipo: "nenhum" };
  const METAS_PADRAO = { seguidores_ate: "2027-03-31" }; // sem meta salva: sugere o próximo múltiplo de 5 mil
  const engaj = (v) => (v.views ? ((v.curtidas || 0) + (v.comentarios || 0) + (v.compartilhamentos || 0)) / v.views * 100 : null);

  let cache = { conta: null, videos: null, linha: null, metas: null };
  let vista = "geral";
  let vez = 0;

  // ---------------- dados ----------------
  async function lerConfig(chave) {
    try { const { data } = await sb.from("painel_config").select("valor").eq("chave", chave).maybeSingle(); return data ? data.valor : null; } catch (e) { return null; }
  }
  async function carregarTudo(forcar) {
    if (cache.conta && !forcar) return cache;
    const [conta, videos, linha, metas] = await Promise.all([
      sb.from("tk_conta_diaria").select("*").order("dia", { ascending: true }),
      sb.from("tk_videos").select("*").order("publicado_em", { ascending: false }).limit(400),
      lerConfig("linha_editorial"),
      lerConfig("tk_estrategia"),
    ]);
    if (conta.error) throw conta.error;
    cache = {
      conta: conta.data || [],
      videos: (videos.data || []).map((v) => Object.assign(v, { engajamento: engaj(v) })),
      linha: linha || { etiquetas: [], slots: [], publi: { umaACada: 4 } },
      metas: Object.assign({}, METAS_PADRAO, metas || {}, { sugerida: !(metas && metas.seguidores) }),
    };
    return cache;
  }
  async function atualizarAgora(botao) {
    if (botao) { botao.disabled = true; botao.textContent = "Buscando no TikTok..."; }
    try {
      const { data, error } = await sb.functions.invoke("tk-coleta", { method: "POST", body: {} });
      let msg = data && data.erro;
      if (error && error.context) { const j = await error.context.json().catch(() => ({})); msg = j.erro || error.message; }
      if (error || !data || !data.ok) throw new Error(msg || "falhou");
      await carregarTudo(true);
      return true;
    } catch (e) {
      alert("Não consegui atualizar agora: " + e.message);
      return false;
    } finally {
      if (botao) { botao.disabled = false; botao.textContent = "Atualizar agora"; }
    }
  }

  const etiquetas = () => (cache.linha.etiquetas || []);
  const etiqueta = (id) => etiquetas().find((e) => e.id === id) || (id ? { id, nome: id, cor: 7, tipo: "serie" } : SEM);
  const chip = (id) => { const e = etiqueta(id); const c = CORES[(e.cor || 0) % CORES.length]; return '<span class="ige-chip" style="background:' + c[0] + ";color:" + (c[2] || c[1]) + '">' + esc(e.nome) + "</span>"; };

  function barraTopo(texto) {
    const ult = cache.conta.length ? cache.conta[cache.conta.length - 1].atualizado : null;
    return '<div class="ige-barra-topo"><p class="igp-dica">' + texto +
      (ult ? " · atualizado em <b>" + new Date(ult).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + "</b>" : "") +
      '</p><button type="button" class="lb-btn-sec" data-tke="atualizar">Atualizar agora</button></div>';
  }
  function ligarAtualizar(redesenhar) {
    const b = box.querySelector('[data-tke="atualizar"]');
    if (b) b.addEventListener("click", async () => { if (await atualizarAgora(b)) redesenhar(); });
  }
  async function preparar(redesenhar) {
    box.innerHTML = '<div class="cartao"><p class="igp-dica">Carregando os números...</p></div>';
    try { await carregarTudo(false); } catch (e) {
      box.innerHTML = '<div class="cartao"><p class="rot-aviso alerta">Falta rodar o js/tiktok-setup.sql no Supabase.</p></div>';
      return false;
    }
    if (!cache.conta.length) {
      box.innerHTML = '<div class="cartao"><p class="igp-dica">Buscando os números no TikTok pela primeira vez...</p></div>';
      if (!(await atualizarAgora(null)) || !cache.conta.length) {
        box.innerHTML = '<div class="cartao"><p class="rot-aviso alerta">Ainda não há números guardados. Confira se o TikTok está conectado na aba Publicação &gt; Contas (com as permissões de estatísticas) e tente de novo.</p>' +
          '<button type="button" class="lb-btn-sec" data-tke="atualizar">Tentar de novo</button></div>';
        ligarAtualizar(redesenhar);
        return false;
      }
    }
    return true;
  }

  // diferença dia a dia de um campo (dias sem retrato ficam de fora)
  function deltas(k) {
    const c = cache.conta, out = [];
    for (let i = 1; i < c.length; i++) {
      if (c[i][k] == null || c[i - 1][k] == null) continue;
      const gap = Math.max(1, diasEntre(c[i - 1].dia, c[i].dia));
      out.push({ dia: c[i].dia, v: (c[i][k] - c[i - 1][k]) / gap, buraco: gap > 1 });
    }
    return out;
  }
  // valor de N dias atrás (o retrato mais próximo antes disso)
  function valorEm(k, diasAtras) {
    const alvo = isoDe(new Date(Date.now() - diasAtras * 864e5));
    const antes = cache.conta.filter((d) => d.dia <= alvo && d[k] != null);
    return antes.length ? antes[antes.length - 1] : cache.conta.find((d) => d[k] != null) || null;
  }

  // =================================================================
  // VISÃO GERAL
  // =================================================================
  async function geral() {
    const minha = ++vez;
    if (!(await preparar(geral)) || minha !== vez) return;
    const { conta, metas, videos } = cache;
    const ult = conta[conta.length - 1];
    const atual = ult.seguidores || 0;
    if (!(metas.seguidores > 0)) metas.seguidores = Math.ceil((atual + 1) / 5000) * 5000;
    const base14 = valorEm("seguidores", 14);
    const dias14 = base14 ? Math.max(1, diasEntre(base14.dia, ult.dia)) : 0;
    const temHistorico = base14 && base14.dia < ult.dia;
    const ritmo = temHistorico ? (atual - base14.seguidores) / dias14 : 0;
    const restam = Math.max(1, diasEntre(hoje(), metas.seguidores_ate));
    const faltam = Math.max(0, metas.seguidores - atual);
    const precisa = faltam / restam;
    const projecao = Math.round(atual + ritmo * restam);
    const progresso = Math.min(100, Math.max(0, (atual / Math.max(1, metas.seguidores)) * 100));
    const status = faltam === 0 ? "verde" : !temHistorico ? "" : ritmo >= precisa ? "verde" : ritmo >= precisa * 0.7 ? "amarelo" : "vermelho";
    const fraseStatus = faltam === 0 ? "Meta batida! Hora de colocar a próxima."
      : !temHistorico ? "O histórico do TikTok começou em " + diaCurto(conta[0].dia) + ". Daqui a uns dias aparece o ritmo de crescimento e a projeção."
      : "No ritmo dos últimos " + dias14 + " dias (" + sinal(ritmo, 1) + " por dia), você chega em " + diaCurto(metas.seguidores_ate) + " com uns <b>" + nBR(projecao) + "</b>. " +
        (status === "verde" ? "Dá pra bater a meta." : "Pra chegar em " + nBR(metas.seguidores) + " precisa de <b>" + sinal(precisa, 1) + " por dia</b>.");

    const b30 = valorEm("seguidores", 30), v30 = valorEm("views_total", 30), c30 = valorEm("curtidas", 30);
    const desde = (b) => (b && b.dia < ult.dia ? "desde " + diaCurto(b.dia) : "o histórico começa hoje");
    const ganhoSeg = b30 ? atual - (b30.seguidores || 0) : 0;
    const ganhoViews = v30 ? (ult.views_total || 0) - (v30.views_total || 0) : 0;
    const ganhoCurt = c30 ? (ult.curtidas || 0) - (c30.curtidas || 0) : 0;
    const limite30 = new Date(Date.now() - 30 * 864e5).toISOString();
    const recentes = videos.filter((v) => v.publicado_em >= limite30);
    const eng = recentes.map((v) => v.engajamento).filter((x) => x != null);
    const engMedio = eng.length ? eng.reduce((a, b) => a + b, 0) / eng.length : null;
    const viewsMed = recentes.length ? recentes.reduce((s, v) => s + (v.views || 0), 0) / recentes.length : null;

    const cartao = (rot, valor, nota, i) =>
      '<div class="cartao-fluxo" style="--i:' + i + '"><span class="rotulo-cartao-fluxo">' + rot + '</span><span class="valor-cartao-fluxo">' + valor + '</span><span class="nota-cartao-fluxo">' + nota + "</span></div>";

    box.innerHTML =
      barraTopo("Direto do TikTok, guardado todo dia às 6h") +
      '<div class="cartao"><div class="ige-meta"><div>' +
        "<h2>Rumo a " + nBR(metas.seguidores) + ' seguidores</h2><p class="igp-dica">' + (metas.sugerida ? "Meta sugerida (o próximo número redondo) até " : "Meta do TikTok até ") + new Date(metas.seguidores_ate + "T12:00:00").toLocaleDateString("pt-BR") + "." + (metas.sugerida ? " Ajuste em Mudar a meta." : "") + "</p>" +
        '<div class="ige-meta-num" style="margin-top:14px">' + nBR(atual) + " <small>de " + nBR(metas.seguidores) + "</small></div>" +
        '<div class="ige-progresso" role="img" aria-label="' + Math.round(progresso) + '% do caminho"><i style="width:' + progresso + '%"></i></div>' +
        '<p class="igp-dica">Faltam ' + nBR(faltam) + " seguidores em " + restam + " dias.</p>" +
      "</div><div>" +
        '<div class="ige-ritmos"><div class="ige-ritmo"><span>Ritmo atual</span><strong>' + (temHistorico ? sinal(ritmo, 1) : "·") + "</strong>/dia</div>" +
        '<div class="ige-ritmo"><span>Ritmo necessário</span><strong>' + sinal(precisa, 1) + "</strong>/dia</div></div>" +
        '<div class="ige-status ' + status + '">' + fraseStatus + "</div>" +
        '<details><summary class="igp-dica" style="cursor:pointer;margin-top:10px">Mudar a meta</summary><div class="ige-editar">' +
          '<label>Seguidores<input type="number" min="1" data-meta="seguidores" value="' + metas.seguidores + '"></label>' +
          '<label>Até<input type="date" data-meta="seguidores_ate" value="' + metas.seguidores_ate + '"></label>' +
          '<button type="button" class="btn-salvar-quadro" data-tke="salvar-metas">Salvar</button></div></details>' +
      "</div></div></div>" +

      '<div class="cartoes-fluxo">' +
        cartao("Seguidores ganhos", sinal(ganhoSeg), desde(b30), 0) +
        cartao("Visualizações ganhas", sinal(ganhoViews), desde(v30) + " · soma dos vídeos", 1) +
        cartao("Curtidas no perfil", nBR(ult.curtidas), sinal(ganhoCurt) + " " + desde(c30), 2) +
        cartao("Engajamento médio", engMedio == null ? "Sem dados" : nBR(engMedio, 1) + "%",
          recentes.length + " vídeo" + (recentes.length === 1 ? "" : "s") + " em 30 dias" + (viewsMed != null ? " · " + nBR(viewsMed) + " views em média" : ""), 3) +
      "</div>" +
      '<p class="ige-linha-auto">Engajamento = (curtidas + comentários + compartilhamentos) ÷ views. O TikTok não entrega alcance, público nem salvos pela API da conta pessoal.</p>' +

      '<div class="igp-graficos">' +
        '<div class="cartao"><h2>Seguidores ganhos por dia</h2><p class="igp-dica">Diferença entre um dia e outro. Vermelho = perdeu mais do que ganhou.</p>' + grafico(deltas("seguidores").slice(-30), "seguidores") + "</div>" +
        '<div class="cartao"><h2>Visualizações por dia</h2><p class="igp-dica">Quanto as views somadas dos seus vídeos cresceram de um dia pro outro.</p>' + grafico(deltas("views_total").slice(-30), "views") + "</div>" +
      "</div>";

    ligarAtualizar(geral);
    const salvar = box.querySelector('[data-tke="salvar-metas"]');
    salvar.addEventListener("click", async () => {
      const nova = Object.assign({}, cache.metas); delete nova.sugerida;
      box.querySelectorAll("[data-meta]").forEach((i) => { nova[i.dataset.meta] = i.type === "number" ? Number(i.value) : i.value.trim(); });
      if (!(nova.seguidores > 0) || !nova.seguidores_ate) return alert("Preencha a meta de seguidores e a data.");
      salvar.disabled = true;
      const r = await sb.from("painel_config").upsert({ chave: "tk_estrategia", valor: nova });
      salvar.disabled = false;
      if (r.error) return alert("Não consegui salvar: " + r.error.message);
      cache.metas = Object.assign(nova, { sugerida: false });
      geral();
    });
  }

  function grafico(lista, unidade) {
    if (!lista.length) return '<p class="igp-dica">O gráfico aparece a partir do segundo dia de histórico.</p>';
    const max = Math.max(1, ...lista.map((d) => Math.abs(d.v)));
    return '<div class="ige-barras2">' + lista.map((d) => {
      const v = Math.round(d.v);
      return '<div class="ige-col"><div class="pos">' + (v > 0 ? '<i style="height:' + (v / max) * 100 + '%"></i>' : "") + '</div><div class="neg">' +
        (v < 0 ? '<i style="height:' + (-v / max) * 100 + '%"></i>' : "") + "</div><span>" + diaCurto(d.dia) + ": " + sinal(v) + " " + unidade + (d.buraco ? " (média por dia, faltou retrato)" : "") + "</span></div>";
    }).join("") + '</div><div class="igp-eixo"><span>' + diaCurto(lista[0].dia) + "</span><span>" + diaCurto(lista[lista.length - 1].dia) + "</span></div>";
  }

  // =================================================================
  // SÉRIES
  // =================================================================
  let periodoSeries = "mes";
  function periodo(qual) {
    const d = new Date();
    if (qual === "mes") return { de: isoDe(new Date(d.getFullYear(), d.getMonth(), 1)), ate: hoje(), nome: "este mês" };
    if (qual === "passado") return { de: isoDe(new Date(d.getFullYear(), d.getMonth() - 1, 1)), ate: isoDe(new Date(d.getFullYear(), d.getMonth(), 0)), nome: "o mês passado" };
    return { de: isoDe(new Date(Date.now() - 29 * 864e5)), ate: hoje(), nome: "os últimos 30 dias" };
  }
  const media = (lista, k) => { const v = lista.map((p) => p[k]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

  async function series() {
    const minha = ++vez;
    if (!(await preparar(series)) || minha !== vez) return;
    const per = periodo(periodoSeries);
    const linha = cache.linha;
    const doPeriodo = cache.videos.filter((p) => { const d = String(p.publicado_em).slice(0, 10); return d >= per.de && d <= per.ate; });
    const porSemana = {};
    (linha.slots || []).forEach((s) => { if (s.etiquetaId) porSemana[s.etiquetaId] = (porSemana[s.etiquetaId] || 0) + 1; });
    const proprias = etiquetas().filter((e) => e.tipo !== "publi");
    const publiId = (etiquetas().find((e) => e.tipo === "publi") || { id: "publi" }).id;
    const grupos = {};
    doPeriodo.forEach((p) => { const k = p.serie || ""; (grupos[k] = grupos[k] || []).push(p); });
    const nPubli = (grupos[publiId] || []).length, nSem = (grupos[""] || []).length;
    const total = doPeriodo.length, nSeries = total - nPubli - nSem;

    const linhas = proprias.map((e) => ({ e, lista: grupos[e.id] || [], alvo: Math.round((porSemana[e.id] || 0) * 4) }));
    linhas.push({ e: etiqueta(publiId), lista: grupos[publiId] || [], alvo: null, publi: true });
    if (nSem) linhas.push({ e: SEM, lista: grupos[""], alvo: null });
    const medias = linhas.map((l) => ({ views: media(l.lista, "views"), curt: media(l.lista, "curtidas"), comp: media(l.lista, "compartilhamentos"), eng: media(l.lista, "engajamento") }));
    const melhorDe = (k) => { let m = null, i = -1; linhas.forEach((l, j) => { if (l.e.id && !l.publi && l.lista.length && medias[j][k] != null && (m === null || medias[j][k] > m)) { m = medias[j][k]; i = j; } }); return i; };
    const top = { views: melhorDe("views"), curt: melhorDe("curt"), comp: melhorDe("comp"), eng: melhorDe("eng") };

    const alertas = [];
    if (total >= 4 && pct(nSeries, total) < 60) alertas.push(["alerta", "As séries são " + pct(nSeries, total) + "% dos vídeos em " + per.nome + ". O plano pede pelo menos 60%."]);
    if (nSem) alertas.push(["", nSem + " vídeo" + (nSem === 1 ? "" : "s") + " sem série. Escolha a série na vista Vídeos pra conta ficar certa."]);
    if (!alertas.length && total) alertas.push(["ok", "Tudo dentro do plano em " + per.nome + "."]);
    if (!total) alertas.push(["", "Nenhum vídeo no TikTok em " + per.nome + "."]);

    const fmt = (v, casas, suf) => (v == null ? '<span class="igp-dica">sem dados</span>' : nBR(v, casas) + (suf || ""));
    const corDe = (e) => CORES[(e.cor || 0) % CORES.length][1];

    box.innerHTML =
      barraTopo("Cada vídeo contado na série da sua Linha editorial") +
      '<div class="ige-filtros"><div class="alternador-visualizacao">' +
        [["mes", "Este mês"], ["30", "Últimos 30 dias"], ["passado", "Mês passado"]].map(([v, t]) => '<button type="button" class="btn-alternador' + (periodoSeries === v ? " ativo" : "") + '" data-per="' + v + '">' + t + "</button>").join("") +
      "</div></div>" +
      '<div class="cartao"><h2>Equilíbrio dos vídeos</h2><p class="igp-dica">' + total + " vídeos em " + per.nome + ": " + nSeries + " das séries, " + nPubli + " publi" + (nPubli === 1 ? "" : "s") + (nSem ? ", " + nSem + " sem série" : "") + ". A linha marca os 60% que o plano pede pras séries.</p>" +
        '<div class="ige-composicao">' + linhas.filter((l) => l.lista.length).map((l) => '<i title="' + esc(l.e.nome) + ": " + l.lista.length + '" style="width:' + (l.lista.length / Math.max(1, total)) * 100 + "%;background:" + (l.e.id ? corDe(l.e) : "#DDD6CC") + '"></i>').join("") + "<b></b></div>" +
        '<div class="ige-alertas" style="margin-top:14px">' + alertas.map(([t, txt]) => '<p class="rot-aviso ' + t + '">' + esc(txt) + "</p>").join("") + "</div>" +
      "</div>" +
      '<div class="cartao"><h2>Séries no TikTok</h2><p class="igp-dica">Alvo do mês = vagas da série na Linha editorial × 4 semanas. Verde é a melhor série em cada número.</p>' +
        '<div class="ige-tabela"><table><thead><tr><th>Série</th><th>Vídeos · alvo do mês</th><th>Views médias</th><th>Curtidas médias</th><th>Compart. médio</th><th>Engajamento</th><th>Melhor vídeo</th></tr></thead><tbody>' +
        linhas.map((l, j) => {
          const m = medias[j], n = l.lista.length;
          const barra = l.alvo ? '<div class="ige-mini"><div><i class="' + (n >= l.alvo ? "ok" : n < l.alvo * 0.5 ? "baixo" : "") + '" style="width:' + Math.min(100, (n / l.alvo) * 100) + '%"></i></div><span>' + n + " / " + l.alvo + "</span></div>"
            : '<div class="ige-mini"><span>' + n + "</span></div>";
          const melhor = l.lista.slice().sort((a, b) => (b.views || 0) - (a.views || 0))[0];
          const td = (k, casas, suf) => '<td class="num' + (top[k] === j ? " melhor" : "") + '">' + fmt(m[k], casas, suf) + "</td>";
          return "<tr><td>" + chip(l.e.id) + "</td><td>" + barra + "</td>" + td("views") + td("curt") + td("comp") + td("eng", 1, "%") +
            "<td>" + (melhor ? '<a href="' + esc(melhor.link) + '" target="_blank" rel="noopener" title="' + esc((melhor.legenda || "").slice(0, 80)) + '"><img class="ige-thumb" src="' + esc(melhor.capa || "") + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'"></a>' : "") + "</td></tr>";
        }).join("") +
        "</tbody></table></div></div>";

    ligarAtualizar(series);
    box.querySelectorAll("[data-per]").forEach((b) => b.addEventListener("click", () => { periodoSeries = b.dataset.per; series(); }));
  }

  // =================================================================
  // VÍDEOS
  // =================================================================
  const ORDENS = [
    ["recentes", "Recentes", null],
    ["views", "Views", "views"],
    ["curtidas", "Curtidas", "curtidas"],
    ["compartilhamentos", "Compartilhamentos", "compartilhamentos"],
    ["comentarios", "Comentários", "comentarios"],
    ["engajamento", "Engajamento", "engajamento"],
  ];
  let filtro = { ordem: "recentes", serie: "*", qtd: 24 };

  async function videos() {
    const minha = ++vez;
    if (!(await preparar(videos)) || minha !== vez) return;
    const campo = (ORDENS.find((o) => o[0] === filtro.ordem) || ORDENS[0])[2];
    let lista = cache.videos.filter((p) => filtro.serie === "*" || (p.serie || "") === filtro.serie);
    if (campo) lista = lista.filter((p) => p[campo] != null).sort((a, b) => (b[campo] || 0) - (a[campo] || 0));
    const opcoesSerie = ['<option value="">Sem série</option>'].concat(etiquetas().map((e) => '<option value="' + esc(e.id) + '">' + esc(e.nome) + "</option>")).join("");

    box.innerHTML =
      barraTopo("Os seus vídeos, com os números do TikTok") +
      '<div class="ige-filtros">' +
        '<div class="ige-ordem">' + ORDENS.map(([v, t]) => '<button type="button" class="btn-alternador' + (filtro.ordem === v ? " ativo" : "") + '" data-ordem="' + v + '">' + t + "</button>").join("") + "</div>" +
        '<select data-f="serie" aria-label="Filtrar por série"><option value="*">Todas as séries</option>' + opcoesSerie + "</select>" +
      "</div>" +
      (lista.length ? '<div class="ige-grade">' + lista.slice(0, filtro.qtd).map((p, i) => cartaoVideo(p, campo ? i + 1 : null, campo, opcoesSerie)).join("") + "</div>" : '<div class="lb-vazio">Nenhum vídeo com esse filtro.</div>') +
      (lista.length > filtro.qtd ? '<div class="ige-mais"><button type="button" class="lb-btn-sec" data-tke="mais">Mostrar mais</button></div>' : "");

    box.querySelector('[data-f="serie"]').value = filtro.serie;
    ligarAtualizar(videos);
    box.querySelectorAll("[data-ordem]").forEach((b) => b.addEventListener("click", () => { filtro.ordem = b.dataset.ordem; filtro.qtd = 24; videos(); }));
    box.querySelectorAll("[data-f]").forEach((s) => s.addEventListener("change", () => { filtro[s.dataset.f] = s.value; filtro.qtd = 24; videos(); }));
    const mais = box.querySelector('[data-tke="mais"]');
    if (mais) mais.addEventListener("click", () => { filtro.qtd += 24; videos(); });
    box.querySelectorAll("[data-trocar-serie]").forEach((s) => s.addEventListener("change", async () => {
      const id = s.dataset.trocarSerie, valor = s.value || null;
      s.disabled = true;
      const r = await sb.from("tk_videos").update({ serie: valor, serie_auto: false }).eq("video_id", id);
      s.disabled = false;
      if (r.error) return alert("Não consegui trocar a série: " + r.error.message);
      const p = cache.videos.find((x) => x.video_id === id); if (p) { p.serie = valor; p.serie_auto = false; }
      const e = etiqueta(valor); const c = CORES[(e.cor || 0) % CORES.length];
      s.style.background = c[0]; s.style.color = c[2] || c[1];
    }));
  }

  function cartaoVideo(p, pos, campo, opcoesSerie) {
    const e = etiqueta(p.serie); const c = CORES[(e.cor || 0) % CORES.length];
    const num = (rot, k, casas, suf) => '<div class="' + (campo === k ? "foco" : "") + '"><b>' + (p[k] == null ? "·" : nBR(p[k], casas) + (suf || "")) + "</b>" + rot + "</div>";
    return '<article class="ige-post">' +
      '<a class="ige-post-capa" href="' + esc(p.link) + '" target="_blank" rel="noopener" aria-label="Abrir o vídeo no TikTok">' +
        (p.capa ? '<img src="' + esc(p.capa) + '" alt="" loading="lazy" onerror="this.remove()">' : "") +
        '<span class="ige-formato">Vídeo · ' + diaCurto(p.publicado_em) + "</span>" +
        (pos ? '<span class="ige-pos">' + pos + "º</span>" : "") +
      "</a>" +
      '<div class="ige-post-corpo">' +
        '<select data-trocar-serie="' + esc(p.video_id) + '" aria-label="Série do vídeo" style="background:' + c[0] + ";color:" + (c[2] || c[1]) + '">' +
          opcoesSerie.replace('value="' + esc(p.serie || "") + '"', 'value="' + esc(p.serie || "") + '" selected') + "</select>" +
        '<div class="ige-post-num">' + num("views", "views") + num("curtidas", "curtidas") +
          (campo === "comentarios" ? num("coment.", "comentarios") : campo === "engajamento" ? num("engaj.", "engajamento", 1, "%") : num("compart.", "compartilhamentos")) + "</div>" +
        '<p class="ige-post-leg">' + esc((p.legenda || p.titulo || "").slice(0, 160)) + "</p>" +
      "</div></article>";
  }

  // =================================================================
  const DICAS = {
    geral: "O placar do TikTok: seguidores e visualizações rumo à meta.",
    series: "Cada série da Linha editorial no TikTok.",
    videos: "Qual vídeo entregou mais em cada número.",
  };
  function mostrar(v) {
    vista = v;
    aba.querySelectorAll("[data-tk-vista]").forEach((b) => b.classList.toggle("ativo", b.dataset.tkVista === v));
    document.getElementById("tkDica").textContent = DICAS[v] || "";
    ({ geral, series, videos }[v] || geral)();
  }
  aba.querySelectorAll("[data-tk-vista]").forEach((b) => b.addEventListener("click", () => mostrar(b.dataset.tkVista)));
  botaoNav.addEventListener("click", () => mostrar(vista));
  try { if (localStorage.getItem("painelAbaAtiva") === "cc-tiktok") mostrar(vista); } catch (e) {}

  window.TKE = { mostrar, limpar: () => { cache = { conta: null, videos: null, linha: null, metas: null }; } };
})();
