// =====================================================================
// ABA INSTAGRAM: ESTRATÉGIA (Visão geral, Séries, Posts)
// O placar do plano 2027 (meu-sistema/materiais/plano-2027.md):
//  - Visão geral: crescimento LÍQUIDO (quem entrou menos quem saiu) rumo à
//    meta de seguidores, alcance de quem não segue, visitas ao perfil e a
//    leads captados por qualquer automação.
//  - Séries: posts de cada etiqueta da Linha editorial contra o alvo do mês,
//    a média de cada série e os sinais de alerta do plano.
//  - Posts: ranking por objetivo (alcance, salvos, compartilhamentos,
//    seguidores ganhos) e troca de série com um clique.
// Dados: ig_conta_diaria e ig_posts (js/instagram-estrategia-setup.sql),
// que a Edge Function ig-coleta enche todo dia às 6h ou no "Atualizar agora".
// Metas: painel_config "ig_estrategia". Etiquetas: painel_config "linha_editorial".
// =====================================================================
(function () {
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
  // mesma paleta da Linha editorial (painel.html); [fundo, forte]
  const CORES = new Proxy([], { get: (o, k) => { const c = window.CORES_ETIQUETAS || CORES_PADRAO; return typeof c[k] === "function" ? c[k].bind(c) : c[k]; } });
  const SEM = { id: "", nome: "Sem série", cor: 7, tipo: "nenhum" };
  const METAS_PADRAO = { seguidores: 5000, seguidores_ate: "2027-03-31", lista: 300, lista_ate: "2027-01-31" };
  const FORMATO = { reel: "Reel", carrossel: "Carrossel", foto: "Foto", video: "Vídeo" };

  let cache = { conta: null, posts: null, linha: null, metas: null };
  let vez = 0; // troca de vista no meio da carga: só a última desenha

  // ---------------- dados ----------------
  async function lerConfig(chave) {
    try {
      const { data } = await sb.from("painel_config").select("valor").eq("chave", chave).maybeSingle();
      return data ? data.valor : null;
    } catch (e) { return null; }
  }
  async function carregarTudo(forcar) {
    if (cache.conta && !forcar) return cache;
    const [conta, posts, linha, metas] = await Promise.all([
      sb.from("ig_conta_diaria").select("*").order("dia", { ascending: true }),
      sb.from("ig_posts").select("*").order("publicado_em", { ascending: false }).limit(400),
      lerConfig("linha_editorial"),
      lerConfig("ig_estrategia"),
    ]);
    if (conta.error) throw conta.error;
    cache = {
      conta: conta.data || [],
      posts: posts.data || [],
      linha: linha || { etiquetas: [], slots: [], publi: { umaACada: 4 } },
      metas: Object.assign({}, METAS_PADRAO, metas || {}),
    };
    return cache;
  }
  async function atualizarAgora(botao) {
    if (botao) { botao.disabled = true; botao.textContent = "Buscando na Meta..."; }
    try {
      const { data, error } = await sb.functions.invoke("ig-coleta", { method: "POST", body: {} });
      if (error || !data || !data.ok) throw new Error((data && data.erro) || (error && error.message) || "falhou");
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
  const chip = (id) => {
    const e = etiqueta(id); const c = CORES[(e.cor || 0) % CORES.length];
    return '<span class="ige-chip" style="background:' + c[0] + ";color:" + (c[2] || c[1]) + '">' + esc(e.nome) + "</span>";
  };
  function barraTopo(texto) {
    const ult = cache.conta.length ? cache.conta[cache.conta.length - 1].atualizado : null;
    return '<div class="ige-barra-topo"><p class="igp-dica">' + texto +
      (ult ? " · atualizado em <b>" + new Date(ult).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + "</b>" : "") +
      '</p><button type="button" class="lb-btn-sec" data-ige="atualizar">Atualizar agora</button></div>';
  }
  function ligarAtualizar(box, redesenhar) {
    const b = box.querySelector('[data-ige="atualizar"]');
    if (b) b.addEventListener("click", async () => { if (await atualizarAgora(b)) redesenhar(box); });
  }
  async function preparar(box, redesenhar) {
    box.innerHTML = '<div class="cartao"><p class="igp-dica">Carregando os números...</p></div>';
    try { await carregarTudo(false); } catch (e) {
      box.innerHTML = '<div class="cartao"><p class="rot-aviso alerta">Falta rodar o js/instagram-estrategia-setup.sql no Supabase.</p></div>';
      return false;
    }
    if (!cache.conta.length) {
      box.innerHTML = '<div class="cartao"><p class="igp-dica">Buscando o histórico na Meta pela primeira vez (uns 20 segundos)...</p></div>';
      if (!(await atualizarAgora(null)) || !cache.conta.length) {
        box.innerHTML = '<div class="cartao"><p class="rot-aviso alerta">Ainda não há números guardados. Confira se o Instagram está conectado e tente de novo.</p>' +
          '<button type="button" class="lb-btn-sec" data-ige="atualizar">Tentar de novo</button></div>';
        ligarAtualizar(box, redesenhar);
        return false;
      }
    }
    return true;
  }

  // =================================================================
  // VISÃO GERAL
  // =================================================================
  async function geral(box) {
    const minha = ++vez;
    if (!(await preparar(box, geral)) || minha !== vez) return;
    const { conta, metas } = cache;
    const dias = conta.slice(-30);
    const ultimo = conta[conta.length - 1];
    const atual = ultimo.seguidores || 0;
    const somar = (lista, k) => lista.reduce((s, d) => s + (d[k] || 0), 0);

    // ritmo líquido dos últimos 14 dias completos (sem contar hoje, que está pela metade)
    const completos = conta.filter((d) => d.dia < hoje());
    const ult14 = completos.slice(-14);
    const liquido14 = somar(ult14, "entraram") - somar(ult14, "sairam");
    const ritmo = ult14.length ? liquido14 / ult14.length : 0;
    const restam = Math.max(1, diasEntre(hoje(), metas.seguidores_ate));
    const faltam = Math.max(0, metas.seguidores - atual);
    const precisa = faltam / restam;
    const projecao = Math.round(atual + ritmo * restam);
    const progresso = Math.min(100, Math.max(0, (atual / Math.max(1, metas.seguidores)) * 100));
    const status = faltam === 0 ? "verde" : ritmo >= precisa ? "verde" : ritmo >= precisa * 0.7 ? "amarelo" : "vermelho";
    const fraseStatus = faltam === 0
      ? "Meta batida! Hora de colocar a próxima."
      : "No ritmo dos últimos 14 dias (" + sinal(ritmo, 1) + " por dia), você chega em " + diaCurto(metas.seguidores_ate) + " com uns <b>" + nBR(projecao) + "</b>. " +
        (status === "verde" ? "Dá pra bater a meta." : "Pra chegar em " + nBR(metas.seguidores) + " precisa de <b>" + sinal(precisa, 1) + " por dia</b>, " +
          (ritmo > 0 ? "uns " + nBR(precisa / ritmo, 1) + " vezes o ritmo de hoje." : "e hoje o perfil não está crescendo."));

    // 30 dias
    const ent = somar(dias, "entraram"), sai = somar(dias, "sairam");
    const alc = somar(dias, "alcance"), alcNao = somar(dias, "alcance_nao_seg");
    const vis = somar(dias, "visitas_perfil");
    const [lista, leads7] = await Promise.all([contar("ig_leads"), contar("ig_deliveries", (q) => q.eq("status", "ok").gte("ts", new Date(Date.now() - 7 * 864e5).toISOString()))]);
    if (minha !== vez) return;

    const cartao = (rot, valor, nota, i) =>
      '<div class="cartao-fluxo" style="--i:' + i + '"><span class="rotulo-cartao-fluxo">' + rot + '</span><span class="valor-cartao-fluxo">' + valor + '</span><span class="nota-cartao-fluxo">' + nota + "</span></div>";

    box.innerHTML =
      barraTopo("Direto da Meta, guardado todo dia às 6h") +
      '<div class="cartao"><div class="ige-meta"><div>' +
        '<h2>Rumo a ' + nBR(metas.seguidores) + ' seguidores</h2><p class="igp-dica">Meta do plano até ' + new Date(metas.seguidores_ate + "T12:00:00").toLocaleDateString("pt-BR") + ', contando o crescimento líquido.</p>' +
        '<div class="ige-meta-num" style="margin-top:14px">' + nBR(atual) + " <small>de " + nBR(metas.seguidores) + "</small></div>" +
        '<div class="ige-progresso" role="img" aria-label="' + Math.round(progresso) + '% do caminho"><i style="width:' + progresso + '%"></i></div>' +
        '<p class="igp-dica">Faltam ' + nBR(faltam) + " seguidores em " + restam + " dias.</p>" +
      "</div><div>" +
        '<div class="ige-ritmos"><div class="ige-ritmo"><span>Ritmo atual</span><strong>' + sinal(ritmo, 1) + "</strong>/dia</div>" +
        '<div class="ige-ritmo"><span>Ritmo necessário</span><strong>' + sinal(precisa, 1) + "</strong>/dia</div></div>" +
        '<div class="ige-status ' + status + '">' + fraseStatus + "</div>" +
        '<details><summary class="igp-dica" style="cursor:pointer;margin-top:10px">Mudar as metas</summary><div class="ige-editar">' +
          '<label>Seguidores<input type="number" min="1" data-meta="seguidores" value="' + metas.seguidores + '"></label>' +
          '<label>Até<input type="date" data-meta="seguidores_ate" value="' + metas.seguidores_ate + '"></label>' +
          '<label>Leads das automações<input type="number" min="1" data-meta="lista" value="' + metas.lista + '"></label>' +
          '<label>Até<input type="date" data-meta="lista_ate" value="' + metas.lista_ate + '"></label>' +
          '<button type="button" class="btn-salvar-quadro" data-ige="salvar-metas">Salvar</button></div></details>' +
      "</div></div></div>" +

      '<div class="cartoes-fluxo">' +
        cartao("Ganho líquido", sinal(ent - sai), "30 dias · entraram " + nBR(ent) + ", saíram " + nBR(sai), 0) +
        cartao("Alcance", nBR(alc), "soma dos 30 dias · " + pct(alcNao, alc) + "% de quem não te segue", 1) +
        cartao("Visitas ao perfil", nBR(vis), vis ? pct(ent, vis) + "% das visitas viraram seguidor" : "30 dias", 2) +
        cartao("Leads das automações", lista === null ? "Sem dados" : nBR(lista) + " / " + nBR(metas.lista),
          "comentaram a palavra de qualquer automação · meta até " + diaCurto(metas.lista_ate), 3) +
      "</div>" +
      '<p class="ige-linha-auto">Automações: ' + (leads7 === null ? "sem dados" : nBR(leads7) + " DMs entregues nos últimos 7 dias") + ".</p>" +

      '<div class="igp-graficos">' +
        '<div class="cartao"><h2>Ganho líquido por dia</h2><p class="igp-dica">Quem começou a seguir menos quem deixou de seguir. Vermelho = perdeu mais do que ganhou.</p>' + graficoLiquido(dias) + "</div>" +
        '<div class="cartao"><h2>Alcance por dia</h2><p class="igp-dica">Rosa é quem ainda não te segue: é daí que vem seguidor novo.</p>' + graficoAlcance(dias) +
          '<div class="ige-legenda"><span><i style="background:#E4A2A8"></i>Não seguidores</span><span><i style="background:var(--grafite)"></i>Seguidores</span></div></div>' +
      "</div>";

    ligarAtualizar(box, geral);
    const salvarMetas = box.querySelector('[data-ige="salvar-metas"]');
    salvarMetas.addEventListener("click", async () => {
      const nova = Object.assign({}, cache.metas);
      box.querySelectorAll("[data-meta]").forEach((i) => { nova[i.dataset.meta] = i.type === "number" ? Number(i.value) : i.value.trim(); });
      if (!(nova.seguidores > 0) || !nova.seguidores_ate) return alert("Preencha a meta de seguidores e a data.");
      salvarMetas.disabled = true;
      const r = await sb.from("painel_config").upsert({ chave: "ig_estrategia", valor: nova });
      salvarMetas.disabled = false;
      if (r.error) return alert("Não consegui salvar: " + r.error.message);
      cache.metas = nova;
      geral(box);
    });
  }

  async function contar(tabela, filtro) {
    try {
      let q = sb.from(tabela).select("*", { count: "exact", head: true });
      if (filtro) q = filtro(q);
      const { count, error } = await q;
      if (error) throw error;
      return count || 0;
    } catch (e) { return null; }
  }

  function graficoLiquido(dias) {
    if (!dias.length) return '<p class="igp-dica">Sem dados.</p>';
    const liq = dias.map((d) => (d.entraram || 0) - (d.sairam || 0));
    const max = Math.max(1, ...liq.map(Math.abs));
    return '<div class="ige-barras2">' + dias.map((d, i) => {
      const v = liq[i];
      return '<div class="ige-col"><div class="pos">' + (v > 0 ? '<i style="height:' + (v / max) * 100 + '%"></i>' : "") + '</div><div class="neg">' +
        (v < 0 ? '<i style="height:' + (-v / max) * 100 + '%"></i>' : "") + "</div><span>" + diaCurto(d.dia) + ": " + sinal(v) + " (entraram " + (d.entraram || 0) + ", saíram " + (d.sairam || 0) + ")</span></div>";
    }).join("") + '</div><div class="igp-eixo"><span>' + diaCurto(dias[0].dia) + "</span><span>" + diaCurto(dias[dias.length - 1].dia) + "</span></div>";
  }
  function graficoAlcance(dias) {
    if (!dias.length) return '<p class="igp-dica">Sem dados.</p>';
    const max = Math.max(1, ...dias.map((d) => d.alcance || 0));
    return '<div class="ige-pilhas">' + dias.map((d) => {
      const s = d.alcance_seg || 0, n = d.alcance_nao_seg || 0, tot = d.alcance || s + n;
      const h = (tot / max) * 100;
      return '<div class="ige-pilha" style="height:' + Math.max(1, h) + '%"><i class="seg" style="flex:' + (s || 0.0001) + '"></i><i class="nao" style="flex:' + (n || 0.0001) + '"></i>' +
        "<span>" + diaCurto(d.dia) + ": " + nBR(tot) + " contas, " + pct(n, tot) + "% não seguidores</span></div>";
    }).join("") + '</div><div class="igp-eixo"><span>' + diaCurto(dias[0].dia) + "</span><span>" + diaCurto(dias[dias.length - 1].dia) + "</span></div>";
  }

  // =================================================================
  // SÉRIES
  // =================================================================
  let periodoSeries = "mes";

  function periodo(qual) {
    const d = new Date();
    if (qual === "mes") return { de: isoDe(new Date(d.getFullYear(), d.getMonth(), 1)), ate: hoje(), nome: "este mês", semanas: Math.max(1, d.getDate() / 7) };
    if (qual === "passado") return { de: isoDe(new Date(d.getFullYear(), d.getMonth() - 1, 1)), ate: isoDe(new Date(d.getFullYear(), d.getMonth(), 0)), nome: "o mês passado", semanas: 4.3 };
    return { de: isoDe(new Date(Date.now() - 29 * 864e5)), ate: hoje(), nome: "os últimos 30 dias", semanas: 30 / 7 };
  }
  const media = (lista, k) => { const v = lista.map((p) => p[k]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

  async function series(box) {
    const minha = ++vez;
    if (!(await preparar(box, series)) || minha !== vez) return;
    const per = periodo(periodoSeries);
    const linha = cache.linha;
    const noPeriodo = cache.posts.filter((p) => { const d = String(p.publicado_em).slice(0, 10); return d >= per.de && d <= per.ate; });
    const doPeriodo = noPeriodo.filter((p) => !p.teste); // Reel teste não aparece no feed: fica fora da conta
    const nTeste = noPeriodo.length - doPeriodo.length;

    // alvo por etiqueta: vagas por semana na linha editorial x semanas do período
    const porSemana = {};
    (linha.slots || []).forEach((s) => { if (s.etiquetaId) porSemana[s.etiquetaId] = (porSemana[s.etiquetaId] || 0) + 1; });
    const semanasCheias = 4; // alvo de um mês (como no plano: 2 vagas por semana = 8 no mês)
    const proprias = etiquetas().filter((e) => e.tipo !== "publi");
    const publiId = (etiquetas().find((e) => e.tipo === "publi") || { id: "publi" }).id;

    const grupos = {};
    doPeriodo.forEach((p) => { const k = p.serie || ""; (grupos[k] = grupos[k] || []).push(p); });
    const nPubli = (grupos[publiId] || []).length;
    const nSem = (grupos[""] || []).length;
    const nSeries = doPeriodo.length - nPubli - nSem;
    const total = doPeriodo.length;
    const umaACada = (linha.publi && linha.publi.umaACada) || 4;

    const linhas = proprias.map((e) => {
      const lista = grupos[e.id] || [];
      const alvo = Math.round((porSemana[e.id] || 0) * semanasCheias);
      return { e, lista, alvo };
    });
    linhas.push({ e: etiqueta(publiId), lista: grupos[publiId] || [], alvo: null, publi: true });
    if (nSem) linhas.push({ e: SEM, lista: grupos[""], alvo: null });

    const medias = linhas.map((l) => ({ alc: media(l.lista, "alcance"), salv: media(l.lista, "salvos"), comp: media(l.lista, "compartilhamentos"), seg: media(l.lista.filter((p) => p.formato !== "reel"), "seguidores_ganhos") }));
    const melhorDe = (k) => { let m = null, i = -1; linhas.forEach((l, j) => { if (l.e.id && !l.publi && l.lista.length && medias[j][k] != null && (m === null || medias[j][k] > m)) { m = medias[j][k]; i = j; } }); return i; };
    const top = { alc: melhorDe("alc"), salv: melhorDe("salv"), comp: melhorDe("comp"), seg: melhorDe("seg") };

    // alertas do plano
    const alertas = [];
    const cont = (id) => (grupos[id] || []).length;
    const vit = proprias.find((e) => e.id === "vitrine");
    if (vit && periodoSeries !== "30" && cont("vitrine") < 3) alertas.push(["alerta", "Vitrine pra marca com " + cont("vitrine") + " post" + (cont("vitrine") === 1 ? "" : "s") + " em " + per.nome + ". O plano pede pelo menos 3: é o tipo que mais traz marca sozinha."]);
    if (proprias.find((e) => e.id === "meu-sistema") && semanasSemSerie("meu-sistema") >= 2) alertas.push(["alerta", "Duas semanas seguidas sem Meu Sistema. É ele que vende o seu produto."]);
    const propriosN = total - nPubli;
    if (nPubli && nPubli > Math.floor(propriosN / umaACada)) alertas.push(["alerta", nPubli + " publis pra " + propriosN + " posts seus. O plano pede no máximo 1 publi a cada " + umaACada + " posts."]);
    if (total >= 4 && pct(nSeries, total) < 60) alertas.push(["alerta", "As séries são " + pct(nSeries, total) + "% do feed em " + per.nome + ". O plano pede pelo menos 60% pra publi solta não bagunçar o perfil."]);
    if (nSem) alertas.push(["", nSem + " post" + (nSem === 1 ? "" : "s") + " sem série. Escolha a série na vista Posts pra conta ficar certa."]);
    if (!alertas.length && total) alertas.push(["ok", "Tudo dentro do plano em " + per.nome + "."]);

    const fmt = (v, casas) => (v == null ? "<span class=\"igp-dica\">sem dados</span>" : nBR(v, casas));
    const corDe = (e) => CORES[(e.cor || 0) % CORES.length][1];

    box.innerHTML =
      barraTopo("Cada post contado na série da sua Linha editorial") +
      '<div class="ige-filtros"><div class="alternador-visualizacao">' +
        [["mes", "Este mês"], ["30", "Últimos 30 dias"], ["passado", "Mês passado"]].map(([v, t]) => '<button type="button" class="btn-alternador' + (periodoSeries === v ? " ativo" : "") + '" data-per="' + v + '">' + t + "</button>").join("") +
      "</div></div>" +

      '<div class="cartao"><h2>Equilíbrio do feed</h2><p class="igp-dica">' + total + " posts em " + per.nome + ": " + nSeries + " das séries, " + nPubli + " publi" + (nPubli === 1 ? "" : "s") + (nSem ? ", " + nSem + " sem série" : "") + (nTeste ? " (mais " + nTeste + " Reel" + (nTeste === 1 ? "" : "s") + " teste fora da conta)" : "") + ". A linha marca os 60% que o plano pede pras séries.</p>" +
        '<div class="ige-composicao">' + linhas.filter((l) => l.lista.length).map((l) => '<i title="' + esc(l.e.nome) + ": " + l.lista.length + '" style="width:' + (l.lista.length / Math.max(1, total)) * 100 + "%;background:" + (l.e.id ? corDe(l.e) : "#DDD6CC") + '"></i>').join("") + "<b></b></div>" +
        '<div class="ige-alertas" style="margin-top:14px">' + alertas.map(([t, txt]) => '<p class="rot-aviso ' + t + '">' + esc(txt) + "</p>").join("") + "</div>" +
      "</div>" +

      '<div class="cartao"><h2>Séries contra o plano</h2><p class="igp-dica">Alvo do mês = vagas da série na Linha editorial × semanas. Verde é a melhor série em cada número.</p>' +
        '<div class="ige-tabela"><table><thead><tr><th>Série</th><th>Posts · alvo do mês</th><th>Alcance médio</th><th>Salvos médio</th><th>Compart. médio</th><th>Seguidores por carrossel</th><th>Melhor post</th></tr></thead><tbody>' +
        linhas.map((l, j) => {
          const m = medias[j];
          const n = l.lista.length;
          const barra = l.alvo ? '<div class="ige-mini"><div><i class="' + (n >= l.alvo ? "ok" : n < l.alvo * 0.5 ? "baixo" : "") + '" style="width:' + Math.min(100, (n / l.alvo) * 100) + '%"></i></div><span>' + n + " / " + l.alvo + "</span></div>"
            : '<div class="ige-mini"><span>' + n + (l.publi ? " (máx. " + Math.floor(propriosN / umaACada) + ")" : "") + "</span></div>";
          const melhor = l.lista.slice().sort((a, b) => (b.alcance || 0) - (a.alcance || 0))[0];
          const td = (k, casas) => '<td class="num' + (top[k] === j ? " melhor" : "") + '">' + fmt(m[k], casas) + "</td>";
          return "<tr><td>" + chip(l.e.id) + "</td><td>" + barra + "</td>" + td("alc") + td("salv") + td("comp") + td("seg", 1) +
            "<td>" + (melhor ? '<a href="' + esc(melhor.link) + '" target="_blank" rel="noopener" title="' + esc((melhor.legenda || "").slice(0, 80)) + '"><img class="ige-thumb" src="' + esc(melhor.miniatura || "") + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'"></a>' : "") + "</td></tr>";
        }).join("") +
        "</tbody></table></div>" +
        '<p class="igp-dica" style="margin-top:10px">A Meta só informa seguidores ganhos por post em carrossel e foto. Em Reel, olhe o alcance e o ganho líquido do dia na Visão geral.</p>' +
      "</div>";

    ligarAtualizar(box, series);
    box.querySelectorAll("[data-per]").forEach((b) => b.addEventListener("click", () => { periodoSeries = b.dataset.per; series(box); }));
  }

  // semanas completas seguidas (de segunda a domingo), contando da última pra trás, sem post da série
  function semanasSemSerie(id) {
    const d = new Date(); const dow = (d.getDay() + 6) % 7; // 0 = segunda
    let fim = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow - 1); // último domingo
    let n = 0;
    for (let i = 0; i < 6; i++) {
      const ini = new Date(fim.getFullYear(), fim.getMonth(), fim.getDate() - 6);
      const a = isoDe(ini), b = isoDe(fim);
      const teve = cache.posts.some((p) => p.serie === id && String(p.publicado_em).slice(0, 10) >= a && String(p.publicado_em).slice(0, 10) <= b);
      if (teve) break;
      n++;
      fim = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() - 1);
    }
    return n;
  }

  // =================================================================
  // POSTS
  // =================================================================
  const ORDENS = [
    ["recentes", "Recentes", null],
    ["alcance", "Alcance", "alcance"],
    ["salvos", "Salvos", "salvos"],
    ["compartilhamentos", "Compartilhamentos", "compartilhamentos"],
    ["seguidores_ganhos", "Seguidores ganhos", "seguidores_ganhos"],
    ["comentarios", "Comentários", "comentarios"],
  ];
  let filtro = { ordem: "recentes", serie: "*", formato: "*", qtd: 24 };

  async function posts(box) {
    const minha = ++vez;
    if (!(await preparar(box, posts)) || minha !== vez) return;
    const campo = (ORDENS.find((o) => o[0] === filtro.ordem) || ORDENS[0])[2];
    let lista = cache.posts.filter((p) =>
      (filtro.serie === "*" || (p.serie || "") === filtro.serie) &&
      (filtro.formato === "*" || (filtro.formato === "teste" ? p.teste : p.formato === filtro.formato && (filtro.formato !== "reel" || !p.teste))));
    if (campo) lista = lista.filter((p) => p[campo] != null).sort((a, b) => (b[campo] || 0) - (a[campo] || 0));
    const opcoesSerie = ['<option value="">Sem série</option>'].concat(etiquetas().map((e) => '<option value="' + esc(e.id) + '">' + esc(e.nome) + "</option>")).join("");

    box.innerHTML =
      barraTopo("Os seus últimos posts, com os números da Meta") +
      '<div class="ige-filtros">' +
        '<div class="ige-ordem">' + ORDENS.map(([v, t]) => '<button type="button" class="btn-alternador' + (filtro.ordem === v ? " ativo" : "") + '" data-ordem="' + v + '">' + t + "</button>").join("") + "</div>" +
        '<select data-f="serie" aria-label="Filtrar por série"><option value="*">Todas as séries</option>' + opcoesSerie + "</select>" +
        '<select data-f="formato" aria-label="Filtrar por formato"><option value="*">Todos os formatos</option><option value="reel">Reels no feed</option><option value="teste">Reels teste</option><option value="carrossel">Carrosséis</option><option value="foto">Fotos</option></select>' +
      "</div>" +
      (filtro.ordem === "seguidores_ganhos" ? '<p class="rot-aviso alerta" style="margin:0 0 14px">A Meta só informa seguidores ganhos em carrossel e foto, então os Reels ficam fora deste ranking.</p>' : "") +
      (lista.length ? '<div class="ige-grade">' + lista.slice(0, filtro.qtd).map((p, i) => cartaoPost(p, campo ? i + 1 : null, campo, opcoesSerie)).join("") + "</div>" : '<div class="lb-vazio">Nenhum post com esse filtro.</div>') +
      (lista.length > filtro.qtd ? '<div class="ige-mais"><button type="button" class="lb-btn-sec" data-ige="mais">Mostrar mais</button></div>' : "");

    box.querySelector('[data-f="serie"]').value = filtro.serie;
    box.querySelector('[data-f="formato"]').value = filtro.formato;
    ligarAtualizar(box, posts);
    box.querySelectorAll("[data-ordem]").forEach((b) => b.addEventListener("click", () => { filtro.ordem = b.dataset.ordem; filtro.qtd = 24; posts(box); }));
    box.querySelectorAll("[data-f]").forEach((s) => s.addEventListener("change", () => { filtro[s.dataset.f] = s.value; filtro.qtd = 24; posts(box); }));
    const mais = box.querySelector('[data-ige="mais"]');
    if (mais) mais.addEventListener("click", () => { filtro.qtd += 24; posts(box); });
    box.querySelectorAll("[data-trocar-serie]").forEach((s) => s.addEventListener("change", async () => {
      const id = s.dataset.trocarSerie, valor = s.value || null;
      s.disabled = true;
      const r = await sb.from("ig_posts").update({ serie: valor, serie_auto: false }).eq("media_id", id);
      s.disabled = false;
      if (r.error) return alert("Não consegui trocar a série: " + r.error.message);
      const p = cache.posts.find((x) => x.media_id === id); if (p) { p.serie = valor; p.serie_auto = false; }
      pintarSelect(s, valor);
    }));
  }

  function pintarSelect(s, id) {
    const e = etiqueta(id); const c = CORES[(e.cor || 0) % CORES.length];
    s.style.background = c[0]; s.style.color = c[2] || c[1];
  }

  function cartaoPost(p, pos, campo, opcoesSerie) {
    const e = etiqueta(p.serie); const c = CORES[(e.cor || 0) % CORES.length];
    const num = (rot, k) => '<div class="' + (campo === k ? "foco" : "") + '"><b>' + (p[k] == null ? "·" : nBR(p[k])) + "</b>" + rot + "</div>";
    const terceiro = p.formato === "reel" ? num("compart.", "compartilhamentos") : num("seguiram", "seguidores_ganhos");
    return '<article class="ige-post">' +
      '<a class="ige-post-capa" href="' + esc(p.link) + '" target="_blank" rel="noopener" aria-label="Abrir o post no Instagram">' +
        (p.miniatura ? '<img src="' + esc(p.miniatura) + '" alt="" loading="lazy" onerror="this.remove()">' : "") +
        '<span class="ige-formato">' + esc(FORMATO[p.formato] || p.formato) + " · " + diaCurto(p.publicado_em) + "</span>" +
        (pos ? '<span class="ige-pos">' + pos + "º</span>" : "") +
        (p.teste ? '<span class="ige-teste" title="Reel fora do feed: só aparece pra quem não te segue">Reel teste</span>' : "") +
      "</a>" +
      '<div class="ige-post-corpo">' +
        '<select data-trocar-serie="' + esc(p.media_id) + '" aria-label="Série do post" style="background:' + c[0] + ";color:" + (c[2] || c[1]) + '">' +
          opcoesSerie.replace('value="' + esc(p.serie || "") + '"', 'value="' + esc(p.serie || "") + '" selected') + "</select>" +
        '<div class="ige-post-num">' + num("alcance", "alcance") + num("salvos", "salvos") + terceiro + "</div>" +
        '<p class="ige-post-leg">' + esc((p.legenda || "").slice(0, 160)) + "</p>" +
      "</div></article>";
  }

  window.IGE = { geral, series, posts, limpar: () => { cache = { conta: null, posts: null, linha: null, metas: null }; } };
})();
