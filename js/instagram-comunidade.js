// =====================================================================
// ABA INSTAGRAM: COMUNIDADE e PESSOAS (Fase 2 do plano)
//  - Comunidade: quem mais comenta, o que as pessoas pedem (vira ideia no
//    Brainstorm com um clique) e as marcas que te marcaram (vira
//    oportunidade no Comercial).
//  - Pessoas: todo mundo que interagiu (comentários + automações), com a
//    os leads de qualquer automação, contato e onde parou. Baixa em CSV.
// Dados: ig_comentarios, ig_marcacoes (ig-coleta), ig_leads, ig_deliveries,
// ig_automations, ig_posts. Brainstorm pela ponte window.brainstorm.
// =====================================================================
(function () {
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nBR = (n) => Number(n || 0).toLocaleString("pt-BR");
  const diaCurto = (iso) => { if (!iso) return ""; const d = new Date(iso); return String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0"); };
  const hojeIso = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const perfil = (u) => "https://www.instagram.com/" + encodeURIComponent(u || "") + "/";
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const EU = /leticia+calisto/i; // as suas contas (byleticiaacalisto, leticiacalisto...)

  // spam de código de convite, propaganda e link
  const SPAM_TXT = /c[oó]digo|use (o )?meu|meu link|link na (minha )?bio|https?:\/\/|www\.|ganhe |promo[cç][aã]o|segue de volta|sigam|me segue/i;
  const SPAM_COD = /\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{5,9}\b/;
  const ehSpam = (t) => SPAM_TXT.test(t || "") || SPAM_COD.test(t || "");
  const PERGUNTA = /^(como|qual|quais|onde|quanto|quando|por ?que|tem como|ensina|faz|fa[cç]a|fala|mostra|podia|poderia|queria|quero saber|me ajuda|me explica|dica|voc[eê] (usa|indica|recomenda|faz))/i;
  const PEDIDO = /\b(ensina|faz um|fa[cç]a um|fala sobre|fala mais|mostra como|tutorial|passo a passo|d[aá] uma dica|dica de|me explica|v[ií]deo sobre|conte[uú]do sobre|parte 2)\b/i;
  function ehPedido(t) {
    const s = String(t || "").trim();
    if (!s || ehSpam(s) || s.split(/\s+/).length < 3) return false;
    const semNe = s.replace(/,?\s*n[eé]\s*\?+/gi, " "); // "né?" é retórico
    return semNe.includes("?") || PERGUNTA.test(s) || PEDIDO.test(s);
  }

  let cache = null;
  let vez = 0;

  async function carregar(forcar) {
    if (cache && !forcar) return cache;
    const desde = new Date(Date.now() - 90 * 864e5).toISOString();
    const [com, marc, posts, leads, auts, entregas, empresas, linha] = await Promise.all([
      sb.from("ig_comentarios").select("*").gte("ts", desde).order("ts", { ascending: false }).limit(5000),
      sb.from("ig_marcacoes").select("*").order("ts", { ascending: false }).limit(200),
      sb.from("ig_posts").select("media_id, link, miniatura, serie, legenda, publicado_em").limit(400),
      sb.from("ig_leads").select("*").order("updated_at", { ascending: false }).limit(5000),
      sb.from("ig_automations").select("id, nome, keyword"),
      sb.from("ig_deliveries").select("ig_user_id, automation_id, status, ts").gte("ts", desde).limit(10000),
      sb.from("empresas").select("id, nome, instagram"),
      sb.from("painel_config").select("valor").eq("chave", "linha_editorial").maybeSingle(),
    ]);
    if (com.error) throw com.error;
    cache = {
      com: com.data || [], marc: marc.data || [], leads: leads.data || [], entregas: entregas.data || [],
      posts: new Map((posts.data || []).map((p) => [p.media_id, p])),
      auts: new Map((auts.data || []).map((a) => [a.id, a.nome])),
      kws: new Map((auts.data || []).map((a) => [a.id, String(a.keyword || "").split(",")[0].trim().toUpperCase()])),
      empresas: empresas.data || [],
      etiquetas: ((linha.data && linha.data.valor && linha.data.valor.etiquetas) || []),
    };
    return cache;
  }

  async function preparar(box) {
    box.innerHTML = '<div class="cartao"><p class="igp-dica">Carregando...</p></div>';
    try { await carregar(false); return true; } catch (e) {
      box.innerHTML = '<div class="cartao"><p class="rot-aviso alerta">Falta rodar o js/instagram-estrategia-setup.sql no Supabase (parte da Fase 2).</p></div>';
      return false;
    }
  }
  function topo(texto) {
    return '<div class="ige-barra-topo"><p class="igp-dica">' + texto + '</p><button type="button" class="lb-btn-sec" data-igc="atualizar">Atualizar agora</button></div>';
  }
  function ligarAtualizar(box, redesenhar) {
    const b = box.querySelector('[data-igc="atualizar"]');
    if (!b) return;
    b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "Buscando na Meta...";
      try {
        const { data, error } = await sb.functions.invoke("ig-coleta", { method: "POST", body: {} });
        if (error || !data || !data.ok) throw new Error((data && data.erro) || (error && error.message) || "falhou");
        cache = null; if (window.IGE) IGE.limpar();
        redesenhar(box);
      } catch (e) { alert("Não consegui atualizar agora: " + e.message); b.disabled = false; b.textContent = "Atualizar agora"; }
    });
  }

  // =================================================================
  // COMUNIDADE
  // =================================================================
  let janela = 30;
  let verPedidos = "abertos"; // abertos | todos

  async function comunidade(box) {
    const minha = ++vez;
    if (!(await preparar(box)) || minha !== vez) return;
    const c = cache;
    const limite = Date.now() - janela * 864e5;
    const doPeriodo = c.com.filter((x) => new Date(x.ts).getTime() >= limite && !EU.test(x.username || ""));
    const limpos = doPeriodo.filter((x) => !ehSpam(x.texto));
    const nSpam = doPeriodo.length - limpos.length;
    const semResp = limpos.filter((x) => !x.respondido).length;

    // quem mais comenta
    const porPessoa = new Map();
    limpos.forEach((x) => {
      const u = x.username || "?";
      const p = porPessoa.get(u) || { u, n: 0, resp: 0, posts: new Set(), ult: x.ts };
      p.n++; if (x.respondido) p.resp++; p.posts.add(x.media_id); if (x.ts > p.ult) p.ult = x.ts;
      porPessoa.set(u, p);
    });
    const fas = [...porPessoa.values()].sort((a, b) => b.n - a.n || b.posts.size - a.posts.size).slice(0, 12);
    const maxFa = Math.max(1, ...fas.map((f) => f.n));
    const voltaram = [...porPessoa.values()].filter((p) => p.posts.size >= 2).length;

    // pedidos
    const pedidosTodos = c.com.filter((x) => !EU.test(x.username || "") && ehPedido(x.texto));
    const pedidos = pedidosTodos.filter((x) => verPedidos === "todos" || (!x.ignorado && !x.ideia_salva)).slice(0, 40);

    // marcas
    const marcas = c.marc.filter((m) => !EU.test(m.username || ""));
    const empresaDe = (u) => c.empresas.find((e) => e.instagram && norm(e.instagram).replace(/\/+$/, "").split("/").pop().replace("@", "") === norm(u));
    const abertas = marcas.filter((m) => !m.ignorada && !m.empresa_id && !empresaDe(m.username));

    const cartao = (rot, valor, nota, i) =>
      '<div class="cartao-fluxo" style="--i:' + i + '"><span class="rotulo-cartao-fluxo">' + rot + '</span><span class="valor-cartao-fluxo">' + valor + '</span><span class="nota-cartao-fluxo">' + nota + "</span></div>";

    box.innerHTML =
      topo("Comentários dos posts dos últimos 30 dias e quem te marcou · spam de código de convite fica de fora") +
      '<div class="ige-filtros"><div class="alternador-visualizacao">' +
        [[7, "7 dias"], [30, "30 dias"], [90, "90 dias"]].map(([v, t]) => '<button type="button" class="btn-alternador' + (janela === v ? " ativo" : "") + '" data-janela="' + v + '">' + t + "</button>").join("") +
      "</div></div>" +
      '<div class="cartoes-fluxo">' +
        cartao("Comentários", nBR(limpos.length), nBR(nSpam) + " de spam ignorados", 0) +
        cartao("Pessoas", nBR(porPessoa.size), nBR(voltaram) + " comentaram em 2 posts ou mais", 1) +
        cartao("Sem resposta sua", nBR(semResp), limpos.length ? Math.round((semResp / limpos.length) * 100) + "% dos comentários" : "nenhum comentário", 2) +
        cartao("Marcas que te marcaram", nBR(marcas.length), abertas.length ? abertas.length + " ainda não estão no Comercial" : "todas já no Comercial", 3) +
      "</div>" +

      '<div class="igp-graficos">' +
        '<div class="cartao"><h2>Quem mais comenta</h2><p class="igp-dica">Essas pessoas são as suas primeiras leitoras da lista de espera. Responder elas faz o algoritmo te entregar mais.</p>' +
          (fas.length ? '<div class="igc-fas">' + fas.map((f) =>
            '<div class="igc-fa"><a href="' + perfil(f.u) + '" target="_blank" rel="noopener">@' + esc(f.u) + "</a>" +
            '<div class="ige-mini"><div><i style="width:' + (f.n / maxFa) * 100 + '%"></i></div><span>' + f.n + "</span></div>" +
            '<span class="igc-resp' + (f.resp < f.n ? " falta" : "") + '">' + (f.resp >= f.n ? "respondeu tudo" : f.n - f.resp + " sem resposta") + "</span></div>").join("") + "</div>"
            : '<p class="igp-dica" style="margin-top:14px">Sem comentários nesse período.</p>') +
        "</div>" +
        '<div class="cartao"><h2>Marcas que te marcaram</h2><p class="igp-dica">Marca que já te marcou é a abordagem mais quente que existe. Vire oportunidade e chame no direct.</p>' +
          (marcas.length ? '<div class="igc-marcas">' + marcas.map((m) => {
            const emp = empresaDe(m.username);
            const estado = m.empresa_id || emp ? '<span class="igc-tag ok">no Comercial</span>' : m.ignorada ? '<span class="igc-tag">ignorada</span>' :
              '<button type="button" class="lb-btn-sec" data-oport="' + esc(m.media_id) + '">Virar oportunidade</button><button type="button" class="igc-x" data-ignorar-marca="' + esc(m.media_id) + '" title="Ignorar">×</button>';
            return '<div class="igc-marca"><div><a href="' + perfil(m.username) + '" target="_blank" rel="noopener"><b>@' + esc(m.username) + "</b></a>" +
              '<p>' + esc((m.legenda || "").slice(0, 90)) + '</p><a class="igc-link" href="' + esc(m.link) + '" target="_blank" rel="noopener">' + esc((m.formato || "post")) + " de " + diaCurto(m.ts) + " ↗</a></div>" +
              '<div class="igc-acoes">' + estado + "</div></div>";
          }).join("") + "</div>" : '<p class="igp-dica" style="margin-top:14px">Nenhuma marca te marcou ainda.</p>') +
        "</div>" +
      "</div>" +

      '<div class="cartao"><div class="ige-barra-topo" style="margin:0"><div><h2>O que as pessoas pedem</h2><p class="igp-dica">Perguntas e pedidos nos comentários. Cada um pode virar um conteúdo: o melhor gancho é a pergunta de quem já te segue.</p></div>' +
        '<div class="alternador-visualizacao"><button type="button" class="btn-alternador' + (verPedidos === "abertos" ? " ativo" : "") + '" data-ped="abertos">Em aberto</button><button type="button" class="btn-alternador' + (verPedidos === "todos" ? " ativo" : "") + '" data-ped="todos">Todos</button></div></div>' +
        (pedidos.length ? '<div class="igc-pedidos">' + pedidos.map((x) => {
          const p = c.posts.get(x.media_id) || {};
          return '<div class="igc-pedido">' +
            (p.miniatura ? '<a href="' + esc(p.link) + '" target="_blank" rel="noopener"><img class="ige-thumb" src="' + esc(p.miniatura) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'"></a>' : '<span class="ige-thumb"></span>') +
            '<div class="igc-pedido-txt"><p>' + esc(x.texto) + '</p><span>@' + esc(x.username) + " · " + diaCurto(x.ts) + (x.respondido ? " · você respondeu" : ' · <b class="igc-falta">sem resposta</b>') + "</span></div>" +
            '<div class="igc-acoes">' + (x.ideia_salva ? '<span class="igc-tag ok">no Brainstorm</span>' : x.ignorado ? '<span class="igc-tag">ignorado</span>' :
              '<button type="button" class="lb-btn-sec" data-ideia="' + esc(x.comment_id) + '">Virar ideia</button><button type="button" class="igc-x" data-ignorar="' + esc(x.comment_id) + '" title="Tirar da lista">×</button>') + "</div></div>";
        }).join("") + "</div>" : '<p class="igp-dica" style="margin-top:14px">' + (verPedidos === "abertos" && pedidosTodos.length ? "Nada em aberto: todos os pedidos já viraram ideia ou foram tirados." : "Nenhum pedido nos comentários ainda.") + "</p>") +
      "</div>";

    ligarAtualizar(box, comunidade);
    box.querySelectorAll("[data-janela]").forEach((b) => b.addEventListener("click", () => { janela = +b.dataset.janela; comunidade(box); }));
    box.querySelectorAll("[data-ped]").forEach((b) => b.addEventListener("click", () => { verPedidos = b.dataset.ped; comunidade(box); }));
    box.querySelectorAll("[data-ignorar]").forEach((b) => b.addEventListener("click", () => marcarComentario(box, b.dataset.ignorar, { ignorado: true })));
    box.querySelectorAll("[data-ideia]").forEach((b) => b.addEventListener("click", () => virarIdeia(box, b)));
    box.querySelectorAll("[data-ignorar-marca]").forEach((b) => b.addEventListener("click", async () => {
      const id = b.dataset.ignorarMarca;
      const r = await sb.from("ig_marcacoes").update({ ignorada: true }).eq("media_id", id);
      if (r.error) return alert("Não consegui: " + r.error.message);
      const m = cache.marc.find((x) => x.media_id === id); if (m) m.ignorada = true;
      comunidade(box);
    }));
    box.querySelectorAll("[data-oport]").forEach((b) => b.addEventListener("click", () => virarOportunidade(box, b)));
  }

  async function marcarComentario(box, id, campos) {
    const r = await sb.from("ig_comentarios").update(campos).eq("comment_id", id);
    if (r.error) return alert("Não consegui: " + r.error.message);
    const x = cache.com.find((c) => c.comment_id === id); if (x) Object.assign(x, campos);
    comunidade(box);
  }

  async function virarIdeia(box, botao) {
    const x = cache.com.find((c) => c.comment_id === botao.dataset.ideia);
    if (!x) return;
    if (!window.brainstorm || !window.brainstorm.salvarPauta) return alert("O Brainstorm ainda está carregando. Tente de novo em alguns segundos.");
    const p = cache.posts.get(x.media_id) || {};
    const etq = cache.etiquetas.find((e) => e.id === p.serie);
    const titulo = String(x.texto).replace(/\s+/g, " ").trim();
    botao.disabled = true; botao.textContent = "Salvando...";
    try {
      await window.brainstorm.salvarPauta({
        id: "ig-comentario-" + x.comment_id,
        titulo: titulo.length > 90 ? titulo.slice(0, 88) + "..." : titulo,
        angulo: "@" + x.username + " comentou em " + diaCurto(x.ts) + ': "' + titulo + '"',
        etiqueta: etq ? etq.nome : "",
        origem: { fonte: "Comentário no Instagram", referencia: p.link || "" },
      }, "continuidade");
      if (window.brainstorm.redesenhar) window.brainstorm.redesenhar();
      await marcarComentario(box, x.comment_id, { ideia_salva: true });
    } catch (e) {
      alert("Não consegui salvar no Brainstorm: " + e.message);
      botao.disabled = false; botao.textContent = "Virar ideia";
    }
  }

  async function virarOportunidade(box, botao) {
    const m = cache.marc.find((x) => x.media_id === botao.dataset.oport);
    if (!m) return;
    if (!confirm("Criar @" + m.username + " como empresa e oportunidade (etapa Lead) no Comercial?")) return;
    botao.disabled = true; botao.textContent = "Criando...";
    try {
      const url = perfil(m.username);
      let emp = cache.empresas.find((e) => e.instagram && norm(e.instagram).includes(norm(m.username)));
      if (!emp) {
        const r = await sb.from("empresas").insert({ nome: m.username, instagram: url, status: "Lead" }).select("id, nome, instagram").single();
        if (r.error) throw r.error;
        emp = r.data; cache.empresas.push(emp);
      }
      const o = await sb.from("oportunidades").insert({
        empresa_id: emp.id, etapa: "Lead", origem_lead: "Instagram", canal_contato: "Direct Instagram", data_entrada: hojeIso(),
        observacoes: "Marcou você no Instagram em " + diaCurto(m.ts) + ": " + (m.link || ""),
      });
      if (o.error) throw o.error;
      await sb.from("ig_marcacoes").update({ empresa_id: emp.id }).eq("media_id", m.media_id);
      cache.marc.filter((x) => x.username === m.username).forEach((x) => { x.empresa_id = emp.id; });
      comunidade(box);
    } catch (e) {
      alert("Não consegui criar a oportunidade: " + (e.message || e));
      botao.disabled = false; botao.textContent = "Virar oportunidade";
    }
  }

  // =================================================================
  // PESSOAS (interações)
  // =================================================================
  let filtroP = { tipo: "todos", busca: "", qtd: 50 };

  function montarPessoas() {
    const c = cache;
    const mapa = new Map();
    const pegar = (u) => { const k = norm(u); if (!mapa.has(k)) mapa.set(k, { username: u, comentarios: 0, semResp: 0, ult: null, origens: new Set(), palavras: new Set(), lead: null, dms: 0, ultTexto: "" }); return mapa.get(k); };
    c.com.forEach((x) => {
      if (!x.username || EU.test(x.username) || ehSpam(x.texto)) return;
      const p = pegar(x.username);
      p.comentarios++; if (!x.respondido) p.semResp++;
      p.origens.add("Comentou");
      if (!p.ult || x.ts > p.ult) { p.ult = x.ts; p.ultTexto = x.texto; }
    });
    // cada pessoa pode ter passado por várias automações (ROTEIRO, SISTEMA...): junta todas
    const dmsPor = new Map(), autsPor = new Map();
    c.entregas.forEach((d) => {
      if (d.status !== "ok") return;
      dmsPor.set(d.ig_user_id, (dmsPor.get(d.ig_user_id) || 0) + 1);
      if (d.automation_id) { if (!autsPor.has(d.ig_user_id)) autsPor.set(d.ig_user_id, new Set()); autsPor.get(d.ig_user_id).add(d.automation_id); }
    });
    c.leads.forEach((l) => {
      const p = pegar(l.username || l.ig_user_id);
      p.lead = l; p.origens.add("Automação");
      if (l.last_keyword) String(l.last_keyword).split(",").forEach((k) => k.trim() && p.palavras.add(k.trim().toUpperCase()));
      p.dms = dmsPor.get(l.ig_user_id) || 0;
      p.automacoes = new Set([...(autsPor.get(l.ig_user_id) || []), ...(l.automation_id ? [l.automation_id] : [])]);
      p.automacoes.forEach((id) => { const k = c.kws.get(id); if (k) p.palavras.add(k); });
      if (!p.ult || l.updated_at > p.ult) p.ult = l.updated_at;
    });
    return [...mapa.values()].sort((a, b) => String(b.ult).localeCompare(String(a.ult)));
  }
  const ondeParou = (l) => !l ? "" : l.link_sent ? "recebeu o link" : l.expecting ? "falta mandar o dado" : l.flow_step ? "na mensagem " + l.flow_step : "recebeu a DM";
  const contato = (l) => !l ? "" : [l.email, l.telefone].filter(Boolean).join(" · ");

  async function pessoas(box) {
    const minha = ++vez;
    if (!(await preparar(box)) || minha !== vez) return;
    const metas = Object.assign({ lista: 300 }, (await lerMetas()) || {});
    if (minha !== vez) return;
    const todas = montarPessoas();
    const naLista = todas.filter((p) => p.lead);
    const porPalavra = new Map();
    naLista.forEach((p) => p.palavras.forEach((k) => porPalavra.set(k, (porPalavra.get(k) || 0) + 1)));
    const palavras = [...porPalavra.entries()].sort((a, b) => b[1] - a[1]);
    const comContato = todas.filter((p) => contato(p.lead));
    const busca = norm(filtroP.busca);
    let lista = todas.filter((p) =>
      (filtroP.tipo === "todos" || (filtroP.tipo === "lista" && p.lead) || (filtroP.tipo.startsWith("kw:") && p.palavras.has(filtroP.tipo.slice(3))) || (filtroP.tipo === "contato" && contato(p.lead)) ||
        (filtroP.tipo === "semresp" && p.semResp > 0) || (filtroP.tipo === "fas" && p.comentarios >= 2)) &&
      (!busca || norm(p.username).includes(busca)));
    const filtros = [["todos", "Todas", todas.length], ["lista", "Pelas automações", naLista.length], ["contato", "Com contato", comContato.length],
      ["semresp", "Sem resposta", todas.filter((p) => p.semResp > 0).length], ["fas", "Comentaram 2+", todas.filter((p) => p.comentarios >= 2).length]];

    box.innerHTML =
      topo("Todo mundo que comentou ou passou pelas automações nos últimos 90 dias") +
      '<div class="cartao"><div class="ige-meta"><div><h2>Leads das automações</h2>' +
        '<p class="igp-dica">Quem comentou a palavra de qualquer automação (ROTEIRO, SISTEMA, o que for) e recebeu a DM. Meta: ' + nBR(metas.lista) + " até " + diaCurto((metas.lista_ate || "2027-01-31") + "T12:00:00") + ".</p>" +
        '<div class="ige-meta-num" style="margin-top:14px">' + nBR(naLista.length) + " <small>de " + nBR(metas.lista) + "</small></div>" +
        '<div class="ige-progresso"><i style="width:' + Math.min(100, (naLista.length / Math.max(1, metas.lista)) * 100) + '%"></i></div></div>' +
        '<div>' + (naLista.length ? '<p class="igp-dica">' + nBR(naLista.filter((p) => contato(p.lead)).length) + " deixaram e-mail ou telefone. Por palavra:</p>" +
          '<div class="igc-palavras">' + palavras.map(([k, n]) => '<button type="button" class="igc-tag' + (filtroP.tipo === "kw:" + k ? " ok" : "") + '" data-tipo="kw:' + esc(k) + '">' + esc(k) + " · " + n + "</button>").join("") + "</div>"
          : '<p class="igp-dica">Ainda ninguém. Crie uma automação em Automações (ex.: palavra ROTEIRO) e use "Comenta ROTEIRO" no post: cada pessoa que comentar entra aqui.</p>') + "</div></div></div>" +
      '<div class="ige-filtros">' +
        '<div class="ige-ordem">' + filtros.map(([v, t, n]) => '<button type="button" class="btn-alternador' + (filtroP.tipo === v ? " ativo" : "") + '" data-tipo="' + v + '">' + t + " <small>" + n + "</small></button>").join("") + "</div>" +
        '<input type="search" class="igc-busca" placeholder="Buscar @" value="' + esc(filtroP.busca) + '" aria-label="Buscar pessoa">' +
        '<button type="button" class="lb-btn-sec" data-igc="csv">Baixar CSV</button>' +
      "</div>" +
      '<div class="cartao"><div class="ige-tabela"><table><thead><tr><th>Pessoa</th><th>Origem</th><th>Palavra</th><th>Automação</th><th>Onde parou</th><th>Contato</th><th>Comentários</th><th>Última vez</th></tr></thead><tbody>' +
        (lista.length ? lista.slice(0, filtroP.qtd).map((p) => {
          const l = p.lead;
          return '<tr><td><a href="' + perfil(p.username) + '" target="_blank" rel="noopener"><b>@' + esc(p.username) + "</b></a>" + (p.ultTexto ? '<div class="igc-ultimo">' + esc(p.ultTexto.slice(0, 60)) + "</div>" : "") + "</td>" +
            "<td>" + [...p.origens].join(" + ") + "</td>" +
            "<td>" + [...p.palavras].map((k) => '<span class="igc-tag">' + esc(k) + "</span>").join(" ") + "</td>" +
            "<td>" + esc(p.automacoes ? [...p.automacoes].map((id) => cache.auts.get(id) || "").filter(Boolean).join(", ") : "") + "</td>" +
            "<td>" + esc(ondeParou(l)) + "</td>" +
            "<td>" + esc(contato(l)) + "</td>" +
            '<td class="num">' + (p.comentarios || "") + (p.semResp ? ' <span class="igc-falta">(' + p.semResp + " sem resp.)</span>" : "") + "</td>" +
            "<td>" + diaCurto(p.ult) + "</td></tr>";
        }).join("") : '<tr><td colspan="8" class="igp-dica">Ninguém nesse filtro.</td></tr>') +
      "</tbody></table></div>" +
      (lista.length > filtroP.qtd ? '<div class="ige-mais"><button type="button" class="lb-btn-sec" data-igc="mais">Mostrar mais (' + (lista.length - filtroP.qtd) + ")</button></div>" : "") +
      "</div>";

    ligarAtualizar(box, pessoas);
    box.querySelectorAll("[data-tipo]").forEach((b) => b.addEventListener("click", () => { filtroP.tipo = b.dataset.tipo; filtroP.qtd = 50; pessoas(box); }));
    const campo = box.querySelector(".igc-busca");
    let t = null;
    campo.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { filtroP.busca = campo.value; pessoas(box).then(() => { const c2 = box.querySelector(".igc-busca"); c2.focus(); c2.setSelectionRange(c2.value.length, c2.value.length); }); }, 250); });
    const mais = box.querySelector('[data-igc="mais"]');
    if (mais) mais.addEventListener("click", () => { filtroP.qtd += 50; pessoas(box); });
    box.querySelector('[data-igc="csv"]').addEventListener("click", () => baixarCsv(lista));
  }

  async function lerMetas() {
    try { const { data } = await sb.from("painel_config").select("valor").eq("chave", "ig_estrategia").maybeSingle(); return data ? data.valor : null; } catch (e) { return null; }
  }

  function baixarCsv(lista) {
    const col = ["username", "perfil", "origem", "palavras", "lead_de_automacao", "automacao", "onde_parou", "email", "telefone", "comentarios", "sem_resposta", "ultima_vez", "ultimo_comentario"];
    const q = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    const linhas = lista.map((p) => {
      const l = p.lead || {};
      return [p.username, perfil(p.username), [...p.origens].join(" + "), [...p.palavras].join(", "), p.lead ? "sim" : "não",
        p.automacoes ? [...p.automacoes].map((id) => cache.auts.get(id) || "").filter(Boolean).join(", ") : "", ondeParou(p.lead), l.email || "", l.telefone || "", p.comentarios, p.semResp,
        p.ult ? new Date(p.ult).toLocaleString("pt-BR") : "", p.ultTexto].map(q).join(";");
    });
    const blob = new Blob(["﻿" + col.join(";") + "\n" + linhas.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "instagram-pessoas-" + hojeIso() + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  window.IGC = { comunidade, pessoas, limpar: () => { cache = null; } };
})();
