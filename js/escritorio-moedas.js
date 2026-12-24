// Camada de jogo do Escritório: moedas, lojinha, obras, visual da dona e tarefas do dia.
// Gerado por studio-fonte/meu/montar_meu.py. O progresso fica em painel_config, chave "escritorio_studio".
(function () {
  const $ = (s, el) => (el || document).querySelector(s), $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CHAVE = "escritorio_studio", agora = () => new Date().toISOString();
  const BASE = () => ({ nome: "Letícia", studio: "Letícia Calisto", dentro: true, dona: { cor: "#F3CDB0", cab: "#1F1715", tipo: "ondas", roupa: "camisa", pano: "#5F9470", brinco: "", sardas: "1", olho: "cilios" },
    sala: 4, moedas: 0, conta: {}, feitas: {}, avisou: {}, roupa: {}, feedbacks: [], areas: { tarefas: true, comercial: true, criadora: true, financeiro: true, producao: true }, mesaDona: true, porta: [], xpFila: [], ferias: false,
    // o que o escritório já tinha continua dela, sem custo
    itens: { planta: true, cores: true, "tema-rosinha": true, "tema-ceu": true, "tema-menta": true, "tema-madeira": true, "tema-noite": true } });
  const E = BASE();

  // ---------- dados do painel: só leitura, guardados na memória enquanto a página está aberta ----------
  const D = { painel_config: [] }, T = (t) => D[t] || (D[t] = []), cfg = (k) => { const r = T("painel_config").find((x) => x.chave === k); return r ? r.valor : null; };
  const PRECISA = { contratos: "id,marca,empresa_id,data_assinatura", empresas: "id,nome", oportunidades: "id,contato,empresa_id,proximo_followup,motivo_perda,etapa_id", oportunidades_etapas: "id,tipo", quadro_cards: "id,contrato_id,concluido_em", quadro_subtarefas: "id,status", financas_receitas: "*" };
  async function tabela(t, cols) {
    const L = []; for (let i = 0; ; i += 1000) { const { data, error } = await Auth.sb.from(t).select(cols).order("id").range(i, i + 999); if (error) throw error; L.push(...(data || [])); if (!data || data.length < 1000) return L; }
  }
  let podeGravar = false, sujo = false, tS, lendo = null;
  const salvar = () => { sujo = true; clearTimeout(tS); tS = setTimeout(gravar, 700); };
  async function gravar() {
    if (!podeGravar || !sujo) return; sujo = false;
    const { error } = await Auth.sb.from("painel_config").upsert({ chave: CHAVE, valor: E, updated_at: agora() }, { onConflict: "chave" });
    if (error) { sujo = true; console.warn(CHAVE, error); aviso("Não consegui guardar as moedas agora. Tento de novo daqui a pouco."); clearTimeout(tS); tS = setTimeout(gravar, 30000); }
  }
  // Só grava depois de conseguir ler: uma falha de internet nunca apaga o que já estava guardado.
  async function ler() {
    const s = await Auth.sb.auth.getSession(); if (!s.data || !s.data.session) return false;
    const nomes = Object.keys(PRECISA), [c, ...r] = await Promise.all([Auth.sb.from("painel_config").select("chave,valor").in("chave", [CHAVE, "tarefas", "brainstorm_ideias"]), ...nomes.map((t) => tabela(t, PRECISA[t]).catch((e) => { console.warn(t, e); return null; }))]);
    if (c.error) return false;
    D.painel_config = c.data || []; nomes.forEach((t, i) => { if (r[i]) D[t] = r[i]; });
    const v = cfg(CHAVE); if (v && typeof v === "object" && !sujo) Object.assign(E, BASE(), v);
    if (!E.desde) { E.desde = agora(); sujo = true; }
    podeGravar = true; if (sujo) salvar(); return true;
  }
  const carregar = () => lendo || (lendo = ler().catch((e) => { console.warn("jogo:", e); return false; }).then((ok) => { lendo = null; if (ok) conferir(); return ok; }));

  const SALAS = [null,
    { nome: "Quartinho", custo: 0, nivel: 1, d: "3 mesas, uma janelinha e uma caixa cheia de sonhos." },
    { nome: "Sala comercial", custo: 60, nivel: 2, d: "Mais uma mesa e o cantinho do café.", fala: [["mel", "Olha quanto espaço! E ainda tem um cantinho pro café."], ["luma", "Sua primeira obra ficou linda, @! Quem estava trabalhando de casa já pode vir escolher a mesa."]] },
    { nome: "Sala de reunião", custo: 160, nivel: 3, d: "A mesa redonda, o quadro de pauta e mais 3 mesas. Libera a reunião de segunda.", fala: [["bia", "Agora a gente tem onde sentar e planejar a semana juntas. Eu esperei tanto por essa mesa!"], ["luma", "Toda segunda a equipe se reúne aqui pra olhar os números e combinar o que vem pela frente. E quem conduz é você, @."]] },
    { nome: "Escritório completo", custo: 350, nivel: 4, d: "Janelão, espaço pra equipe inteira e canto pra sofá.", fala: [["luma", "Olha essa luz entrando pela janela! Agora cabe todo mundo."], ["nina", "E a obra ficou dentro do orçamento, @. Pode comemorar sem culpa."]] },
    { nome: "Estúdio de gravação", custo: 800, nivel: 6, d: "Fundo infinito, luz profissional, câmera no tripé e arara de figurino.", fala: [["rosa", "Um fundo infinito só nosso! Já estou imaginando os vídeos que vão sair daqui."], ["luma", "Um estúdio só teu, @. Agora dá pra gravar sem desmontar a sala de casa."]] },
    { nome: "Cobertura", custo: 1800, nivel: 8, d: "Terraço com deck, espreguiçadeiras e varal de luzinhas.", fala: [["faro", "Que vista! Aqui em cima as ideias vão chegar até mais rápido."], ["luma", "Chegamos na cobertura, @! Cada contrato, vídeo e pagamento teu pagou um pedacinho disto."]] },
  ];
  const contratos = () => T("contratos"), empDe = (c) => T("empresas").find((e) => e.id === c.empresa_id) || {}, EXEMPLO = null, BANCO = { agora };
  const PEDIDO = "Oi! Que bom que o vídeo foi aprovado 💛 Posso pedir um favor? Me conta em uma ou duas frases como foi trabalhar comigo e o que você achou do resultado. Se puder, eu coloco no meu portfólio com o nome da marca.";
  function feedback() {
    const ms = [...new Set(contratos().map((c) => c.marca || empDe(c).nome).filter(Boolean))].reverse(), treino = ms[0] === EXEMPLO;
    janela('<h2>Elogio de marca</h2>' + (E.feedbacks.length ? '<details class="port-fb"><summary>Guardados: ' + E.feedbacks.length + '</summary>' + E.feedbacks.slice().reverse().map((f) => "<p>“" + esc(f.txt) + "”<br><small>" + esc(f.marca) + (f.pode ? " · pode mostrar" : " · só pra você") + "</small></p>").join("") + '</details>' : "") + '<p>Mande esta mensagem logo depois da aprovação:</p><blockquote class="port-fb">' + PEDIDO + '</blockquote><button type="button" class="jogo-bt" data-copia>Copiar mensagem</button><label class="jogo-cp">Marca<select id="fbM">' + (ms.length ? ms : ["Outra marca"]).map((m) => "<option>" + esc(m) + "</option>").join("") + '</select></label><label class="jogo-cp">O que ela respondeu<textarea id="fbT" rows="3">' + (treino && !E.feedbacks.length ? "Amamos o vídeo! Ficou natural e chegou antes do prazo." : "") + '</textarea></label><label class="fb-pode"><input type="checkbox" id="fbP"' + (treino ? " checked" : "") + '> A marca autorizou mostrar no portfólio</label><p class="viz-nota" id="fbE" role="alert"></p><div class="jogo-pe"><button class="jogo-lnk" data-x>Agora não</button><button class="jogo-bt f" data-ok>Guardar</button></div>', (j) => {
      $("[data-copia]", j).onclick = () => navigator.clipboard.writeText(PEDIDO).then(() => aviso("Mensagem copiada."), () => aviso("Não deu pra copiar. Selecione o texto."));
      $("[data-ok]", j).onclick = () => { const txt = $("#fbT", j).value.trim(); if (!txt) return ($("#fbE", j).textContent = "Escreva o que a marca disse."); E.feedbacks.push({ marca: $("#fbM", j).value, txt, pode: $("#fbP", j).checked, em: BANCO.agora() }); salvar(); fechar(); aviso("Elogio guardado."); }; });
  }
  // ---------- renda: contrato novo, vídeo entregue e dinheiro que entrou, contando do mês em que o jogo começou ----------
  const REAIS = 50, limite = () => { const d = new Date(E.desde || Date.now()); d.setDate(d.getDate() - 31); return d.toISOString().slice(0, 10); };
  function renda() {
    const R = T("financas_receitas"), pais = new Set(R.map((r) => r.parent_id).filter(Boolean)), de = limite(), novo = (x) => x && String(x).slice(0, 10) >= de; let n = 0; const oq = [];
    const uma = (k, v, txt) => { if (E.conta[k]) return; E.conta[k] = 1; n += v; if (!oq.includes(txt)) oq.push(txt); };
    R.forEach((r) => { if (r.status === "Pago" && !pais.has(r.id) && Number(r.cache) > 0 && novo(r.pago_em || r.vencimento)) uma("r" + r.id, Math.floor(Number(r.cache) / REAIS), "pagamento"); });
    contratos().forEach((c) => { if (novo(c.data_assinatura)) uma("c" + c.id, 10, "contrato assinado"); });
    T("quadro_cards").forEach((c) => { if (c.contrato_id && novo(c.concluido_em)) uma("v" + c.id, 5, "vídeo entregue"); });
    if (n) { E.moedas += n; aviso("+" + n + (n === 1 ? " moeda: " : " moedas: ") + oq.join(", ") + "."); }
    return n;
  }

  // ---------- livro: as conquistas da página Início entram junto com os marcos do Escritório ----------
  const LIVRO = { faturamento: ["💰", "#B9D39A"], videos: ["🎬", "#B9B3E6"], marcas: ["🤝", "#EFE6DA"], intl: ["🌎", "#9FD3C7"], instagram: ["📸", "#E4A2A8"], tiktok: ["🎵", "#A9CBEB"], youtube: ["▶️", "#F3B5A5"], seuinfluencer: ["⭐", "#F4C84E"], metora: ["🎓", "#B9B3E6"], infoprodutora: ["🚀", "#F4C84E"] };
  const livro = () => { let L = []; try { L = (window.painelPonte && painelPonte.conquistas()) || []; } catch (e) { console.warn(e); } const cap = new Map(); L.forEach((c) => { if (!cap.has(c.cat)) cap.set(c.cat, []); cap.get(c.cat).push(c); });
    return [...cap].map(([cat, l]) => { const x = LIVRO[cat.id] || ["🏅", "#EFE6DA"]; return { cap: cat.titulo, ic: x[0], cor: x[1], lista: l.map((c) => ({ n: cat.nome(c.marco), d: (cat.apelido || {})[c.marco] || "", feito: c.desbloqueada ? true : cat.booleano ? false : [Math.round(c.atual), c.marco], em: c.data ? String(c.data).slice(0, 10).split("-").reverse().join("/") : "" })) }; }); };

  // ---------- motor ----------
  let fila = Promise.resolve();
  const naFila = (fn) => (fila = fila.then(() => new Promise(fn)).catch((e) => console.error(e)));
  function conferir() {
    if (!podeGravar) return;
    if (renda()) salvar(); JOGO.conferirDia(); pintar(); followups(); if (window.ESCRITORIO) ESCRITORIO.chegar();
    const p = podeObra(); if (p && !E.avisou["obra" + p] && abaAgora() === "escritorio" && ESCRITORIO.pronto()) { E.avisou["obra" + p] = 1; salvar(); naFila((ok) => falar([["luma", "@, notícia boa: você já tem nível e moedas pra abrir o próximo espaço, “" + SALAS[p].nome + "”. Quer ver a planta?"]], () => { ok(); obras(); }, "Ver a planta")); }
  }
  // Início: a caixinha de follow-ups mostra as conversas que pedem um lembrete
  function followups() {
    const c = $("#alertaFollowups"); if (!c) return; const d = new Date(), h = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), ab = new Set(T("oportunidades_etapas").filter((e) => e.tipo === "aberta").map((e) => e.id));
    const L = T("oportunidades").filter((o) => o.proximo_followup && !o.motivo_perda && ab.has(o.etapa_id) && String(o.proximo_followup).slice(0, 10) <= h).sort((a, b) => (a.proximo_followup < b.proximo_followup ? -1 : 1));
    c.innerHTML = L.length ? L.slice(0, 5).map((o) => "<p>" + esc((T("empresas").find((e) => e.id === o.empresa_id) || {}).nome || o.contato || "Oportunidade") + (String(o.proximo_followup).slice(0, 10) < h ? " · atrasado" : " · hoje") + "</p>").join("") + (L.length > 5 ? "<p>e mais " + (L.length - 5) + "</p>" : "") : '<p class="alerta-vazio">Nenhum follow-up pra hoje.</p>';
  }
  const nivel = () => (window.ESCRITORIO ? ESCRITORIO.nivel() : 1), podeObra = () => { const p = E.sala + 1, s = SALAS[p]; return s && E.moedas >= s.custo && nivel() >= s.nivel ? p : 0; };

  // ---------- desenho ----------
  const LE = { id: "luma", nome: "Luma", papel: "Guia da jornada" };
  function pintar() {
    const tp = $(".topo-acoes"); if (!tp) return; let mo = $(".jogo-moedas"); if (!mo) { tp.insertAdjacentHTML("afterbegin", '<button type="button" class="jogo-moedas" title="Abrir a lojinha"></button>'); mo = $(".jogo-moedas"); mo.onclick = () => loja(); }
    mo.innerHTML = "<i></i>" + E.moedas.toLocaleString("pt-BR") + (E.moedas === 1 ? " moeda" : " moedas"); JOGO.pintarTela();
  }
  const abaAgora = () => ($(".item-nav.ativo") || { dataset: {} }).dataset.tab, visivel = (e) => e && e.getClientRects().length > 0 && !e.disabled, espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
  function irPara(t) { const b = $('.item-nav[data-tab="' + t + '"]'); if (b && !b.classList.contains("ativo")) b.click(); }
  const fecharJanelas = () => {};
  const LIGA = { loja: () => loja(), obras: () => obras(), visual: () => visual(), feedback: () => feedback() };
  const ligar = (el) => { if (el) Object.keys(LIGA).forEach((k) => $$("[data-" + k + "]", el).forEach((b) => (b.onclick = LIGA[k]))); };
  const MOEDA = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#E0A92E"/><circle cx="10" cy="9.200" r="7.600" fill="#F9D562"/><path d="M10 5l1.300 2.700 3 .4-2.200 2 .6 2.900L10 11.600 7.300 13l.6-2.900-2.200-2 3-.4z" fill="#E0A92E"/></svg>', RAIO = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M11 1L4 11h4.500L8 19l8-11h-5z" fill="#7C6BD6"/></svg>', CAD = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 9V6.500a4 4 0 0 1 8 0V9" fill="none" stroke="#8C8176" stroke-width="2.200"/><rect x="4" y="8.500" width="12" height="9" rx="2.500" fill="#8C8176"/></svg>';
  // ---------- janelas ----------
  let fundo, aoSair;
  function janela(html, liga, classe) { if (fundo) fundo.remove(); document.body.insertAdjacentHTML("beforeend", '<div class="jogo-fundo ' + (classe || "") + '"><div class="jogo-janela" role="dialog" aria-modal="true">' + html + "</div></div>"); fundo = document.body.lastElementChild; $$("[data-x]", fundo).forEach((b) => (b.onclick = fechar)); if (liga) liga(fundo); const f = $("input,button.f,button", fundo); if (f) f.focus({ preventScroll: true }); return fundo; }
  function fechar() { if (fundo) fundo.remove(); fundo = null; }
  const calmo = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  // quem fala ganha o busto grande, mexe a boca enquanto o texto aparece e para quando termina
  function escrever(cx, p, txt, pronto) {
    let i = 0; clearInterval(cx._t); p.innerHTML = '<span class="sr">' + esc(txt) + '</span><span aria-hidden="true"></span>'; const v = p.lastElementChild;
    const fim = () => { clearInterval(cx._t); cx._t = 0; v.textContent = txt; cx.classList.remove("falando"); if (pronto) pronto(); };
    if (calmo()) return fim(); cx.classList.add("falando"); const t0 = performance.now();
    cx._t = setInterval(() => { i = Math.floor((performance.now() - t0) / 24); if (i >= txt.length || !cx.isConnected) return fim(); v.textContent = txt.slice(0, i); }, 30); cx._fim = fim;
  }
  function falar(falas, fim, botao, dois) {
    let i = 0, antes = ""; const L = falas.map((x) => (Array.isArray(x) ? x : ["luma", x])), f = janela('<div class="conversa"><div class="conv-quem"></div><div class="conv-balao"><strong></strong><p aria-live="polite"></p><div class="jogo-pe"><span class="jogo-pontos" aria-hidden="true">' + L.map(() => "<i></i>").join("") + '</span><button class="jogo-bt" data-dois hidden></button><button class="jogo-bt f"></button></div></div></div>', null, "jogo-conversa"), cx = $(".conversa", f);
    const mostra = () => { const [q, txt] = L[i], a = q === "luma" || !window.ESCRITORIO ? LE : typeof q === "object" ? q : Object.assign({}, ESCRITORIO.quem(q), { cg: ESCRITORIO.cargo(q) }), k = a.id + a.nome;
      if (k !== antes) { $(".conv-quem", f).innerHTML = GENTE.busto(a); antes = k; } $("strong", f).innerHTML = esc(a.nome) + " <small>" + esc(a.papel) + "</small>"; $$(".jogo-pontos i", f).forEach((x, n) => x.classList.toggle("on", n <= i)); $("[data-dois]", f).hidden = !(dois && i === L.length - 1); $(".jogo-pe .f", f).textContent = i === L.length - 1 ? botao || "Entendi" : "Continuar"; escrever(cx, $("p", f), txt.replace(/@/g, E.nome)); };
    if (dois) { $("[data-dois]", f).textContent = dois[0]; $("[data-dois]", f).onclick = (ev) => { ev.stopPropagation(); clearInterval(cx._t); fechar(); if (fim) fim(); dois[1](); }; }
    $(".jogo-pe .f", f).onclick = (ev) => { ev.stopPropagation(); if (++i < L.length) return mostra(); clearInterval(cx._t); fechar(); if (fim) fim(); }; $(".conv-balao", f).onclick = () => cx._t && cx._fim(); mostra();
  }
  let tA; function aviso(t) { let a = $("#jogoAviso"); if (!a) { document.body.insertAdjacentHTML("beforeend", '<div id="jogoAviso" role="status" style="position:fixed;left:50%;top:18px;transform:translateX(-50%);background:#3A3A3A;color:#fff;padding:11px 18px;border-radius:12px;z-index:9800;font:600 .9rem var(--fonte-sans);max-width:88vw"></div>'); a = $("#jogoAviso"); } a.textContent = t; a.hidden = false; clearTimeout(tA); tA = setTimeout(() => (a.hidden = true), 3800); }
  function confete() { const c = ["#E4A2A8", "#A9CBEB", "#F4C84E", "#B9D39A", "#B9B3E6"]; document.body.insertAdjacentHTML("beforeend", '<div class="jogo-confete">' + Array.from({ length: 60 }, (_, i) => '<i style="left:' + Math.random() * 100 + "%;background:" + c[i % 5] + ";animation-delay:" + (Math.random() * 0.5).toFixed(2) + 's"></i>').join("") + "</div>"); const x = document.body.lastElementChild; setTimeout(() => x.remove(), 3400); }

  // ---------- lojinha: [id, nome, preço, onde veste, tamanho mínimo da sala] ----------
  const LOJA = [["Pra sala", [["planta", "Mais plantinhas", 15], ["quadro", "Quadro da parede", 20], ["tapete", "Tapete redondo", 30], ["luminaria", "Luminária dourada", 35], ["ring", "Ring light", 60], ["estante", "Estante de recebidos", 70, "", 2], ["sofa", "Sofá azul", 90, "", 2], ["gato", "Gato do escritório", 120, "", 2], ["neon", "Letreiro neon", 180, "", 4]]],
    ["Cores do escritório", [["tema-rosinha", "Tema Rosinha", 50], ["tema-ceu", "Tema Céu", 50], ["tema-menta", "Tema Menta", 50], ["tema-madeira", "Tema Madeira", 90, "", 2], ["tema-noite", "Tema Noite", 90, "", 2], ["cores", "Pintar do seu jeito", 120, "", 3]]],
    ["Pra você vestir", [["cracha", "Crachá dourado", 20, "corpo"], ["oculos", "Óculos", 25, "rosto"], ["cachecol", "Cachecol", 30, "corpo"], ["fone", "Fone", 40, "cabeca"], ["coroa", "Coroa", 300, "cabeca", 4]]]];
  const item = (id) => LOJA.flatMap((g) => g[1]).find((x) => x[0] === id), falta = (it) => it[4] && E.sala < it[4];
  function comprar(id) { const it = item(id); if (E.itens[id]) return true; if (falta(it)) { aviso(it[1] + " chega com a obra “" + SALAS[it[4]].nome + "”."); return false; } if (E.moedas < it[2]) { aviso("Faltam " + (it[2] - E.moedas) + " moedas pra " + it[1] + "."); return false; } E.moedas -= it[2]; E.itens[id] = true; if (it[3]) E.roupa[it[3]] = id; salvar(); pintar(); aviso(it[1] + ": é seu!"); if (window.ESCRITORIO) ESCRITORIO.redesenhar(); return true; }
  const comoGanha = "Moeda vem de contrato assinado (+10), vídeo entregue (+5), dinheiro que entra (R$ " + REAIS + " = 1 moeda) e das 3 tarefas do dia (+2).";
  const ABAS_LOJA = ["Sala", "Cores", "Pra vestir"]; let abaLoja = 0;
  // cada cartão mostra o que vai aparecer: o móvel, a sala na cor, ou a sua personagem usando
  const VER = { cracha: ["32 128 140 112", "c"], cachecol: ["30 90 180 160"] };
  function desenhoItem([id, , , lug]) {
    if (lug) return GENTE.foto(Object.assign({}, E.dona, { id: "dona", visual: { [lug]: id } }), ...(VER[id] || []));
    return '<svg class="peca' + (id.startsWith("tema-") ? " cheia" : "") + '" aria-hidden="true">' + (window.ESCRITORIO ? ESCRITORIO.peca(id) : "") + "</svg>";
  }
  function cartaoLoja(it) {
    const [id, n, p, lug] = it, t = E.itens[id], u = lug && E.roupa[lug] === id, f = !t && falta(it), caro = !t && !f && E.moedas < p;
    const pe = t ? (lug ? (u ? "Vestindo · tirar" : "Vestir") : id.startsWith("tema") ? "Seu · usar" : "Já é seu") : MOEDA + p + '<i class="sr"> moedas</i>';
    const obs = f ? "Chega com: " + SALAS[it[4]].nome : caro ? "Faltam " + (p - E.moedas) : "";
    return '<button type="button" class="' + (t ? "tem " : f ? "falta " : caro ? "caro " : "") + (u ? "uso" : "") + '" data-it="' + id + '"><span class="loja-des">' + desenhoItem(it) + (t ? '<em class="loja-selo ok" aria-hidden="true">✓</em>' : f ? '<em class="loja-selo">' + CAD + "</em>" : "") + "</span><b>" + n + "</b><small>" + pe + "</small>" + (obs ? '<span class="loja-obs">' + obs + "</span>" : "") + "</button>";
  }
  function loja() {
    const topo = fundo && fundo.scrollTop;
    janela('<div class="loja-topo"><div><h2>Lojinha do escritório</h2><p>' + comoGanha + '</p></div><span class="loja-saldo">' + MOEDA + "<b>" + E.moedas.toLocaleString("pt-BR") + "</b> " + (E.moedas === 1 ? "moeda" : "moedas") + '</span></div><div class="loja-abas" role="tablist">' + ABAS_LOJA.map((n, i) => '<button type="button" role="tab" data-loja="' + i + '" aria-selected="' + (i === abaLoja) + '">' + n + "</button>").join("") + '</div><div class="jogo-loja" role="tabpanel">' + LOJA[abaLoja][1].map(cartaoLoja).join("") + '</div><div class="jogo-pe"><button class="jogo-bt" data-obras>Guardar pra próxima obra</button><button class="jogo-bt f" data-x>Fechar</button></div>', (j) => {
      ligar(j);
      $$("svg.peca", j).forEach((s) => { const b = s.getBBox(), m = s.matches(".cheia") ? -14 : 7; s.setAttribute("viewBox", [b.x - m, b.y - m, b.width + 2 * m, b.height + 2 * m].join(" ")); });
      $$("[data-loja]", j).forEach((b) => (b.onclick = () => { abaLoja = +b.dataset.loja; loja(); const n = $('[data-loja="' + abaLoja + '"]'); if (n) n.focus({ preventScroll: true }); }));
      $$("[data-it]", j).forEach((b) => (b.onclick = () => { const id = b.dataset.it, it = item(id), ja = E.itens[id]; if (!ja && !comprar(id)) return; if (ja && it[3]) E.roupa[it[3]] = E.roupa[it[3]] === id ? undefined : id; if (id.startsWith("tema-") && window.ESCRITORIO) ESCRITORIO.tema(id.slice(5)); salvar(); if (window.ESCRITORIO) ESCRITORIO.redesenhar(); loja(); }));
    }, "jogo-larga");
    if (topo) fundo.scrollTop = topo;
  }

  // ---------- obras ----------
  const dicaObra = () => { const p = SALAS[E.sala + 1]; if (!p) return "Você chegou na cobertura!"; const m = p.custo - E.moedas, n = p.nivel > nivel(); return "Próxima obra: " + p.nome + (m <= 0 && !n ? ". Já dá pra fazer!" : ". " + (n ? "Pede o nível " + p.nivel : "") + (n && m > 0 ? " e " : "") + (m > 0 ? (n ? "" : "Faltam ") + m + (n ? " moedas a mais" : " moedas") : "") + "."); };
  function faixaObra() { const p = SALAS[E.sala + 1]; if (!p) return '<button class="jogo-faixa" data-obras><b>Cobertura</b><small>O maior escritório de todos é seu.</small></button>'; const pct = Math.min(100, (E.moedas / p.custo) * 100); return '<button class="jogo-faixa ' + (podeObra() ? "pode" : "") + '" data-obras><small>Próxima obra</small><b>' + p.nome + '</b><div class="jg-barra jg-fina"><i style="width:' + pct + '%"></i></div><small>' + (podeObra() ? "Já dá pra fazer!" : Math.min(E.moedas, p.custo) + " de " + p.custo + " moedas · nível " + p.nivel + (nivel() >= p.nivel ? " ✓" : "")) + "</small></button>"; }
  function obras() {
    setTimeout(() => JOGO.passou("obras"), 400);
    const nv = nivel();
    janela("<h2>Obras do escritório</h2><p>Você tem <b>" + E.moedas.toLocaleString("pt-BR") + (E.moedas === 1 ? " moeda" : " moedas") + "</b> e está no <b>nível " + nv + "</b>. " + comoGanha + '</p><ol class="jogo-obras">' + SALAS.slice(1).map((s, k) => { const n = k + 1, feito = n < E.sala, aqui = n === E.sala, prox = n === E.sala + 1; return '<li class="' + (feito ? "feito" : aqui ? "aqui" : prox ? "prox" : "longe") + '"><div class="jogo-planta">' + ESCRITORIO.planta(n) + "</div><div><b>" + s.nome + "</b><p>" + s.d + "</p>" + (feito ? "<small>Já passou por aqui</small>" : aqui ? "<small>Você está aqui</small>" : '<small class="' + (nv >= s.nivel ? "ok" : "") + '">' + (nv >= s.nivel ? "✓ " : "") + "Nível " + s.nivel + '</small><small class="' + (E.moedas >= s.custo ? "ok" : "") + '">' + (E.moedas >= s.custo ? "✓ " : "") + s.custo.toLocaleString("pt-BR") + " moedas</small>" + (prox ? '<button class="jogo-bt f" data-obra ' + (podeObra() ? "" : "disabled") + ">Fazer a obra</button>" : "")) + "</div></li>"; }).join("") + '</ol><div class="jogo-pe"><button class="jogo-bt" data-x>Fechar</button></div>', (j) => {
      const b = $("[data-obra]", j); if (b) b.onclick = () => expandir();
    }, "jogo-larga");
  }
  async function expandir() {
    const p = podeObra(); if (!p) return; E.moedas -= SALAS[p].custo; E.sala = p; salvar(); fechar(); fecharJanelas(); irPara("escritorio"); pintar();
    for (let i = 0; i < 20 && !ESCRITORIO.pronto(); i++) await espera(200);
    JOGO.fecharPainel(); await ESCRITORIO.obra();
    naFila((ok) => falar(SALAS[p].fala, ok, "Adorei!"));
  }

  // ---------- meu visual: só a dona muda de aparência ----------
  const PELE = ["#FBE3D3", "#F3CDB0", "#E8BE9F", "#D6A07A", "#C08058", "#9A6245", "#744833", "#543224"], CAB = ["#1F1715", "#3B2219", "#5B3825", "#8A5230", "#C08A4E", "#E6C27E", "#B4513A", "#D98AA4", "#8E84CF", "#A9A4A0"];
  const OLHOS = [["cilios", "Com cílios"], ["simples", "Simples"]], SARDAS = [["", "Sem sardas"], ["1", "Com sardas"]];
  const IC_AB = { cabelo: '<path d="M5 19V11a7 7 0 0 1 14 0v8h-3v-7q-4 0-6-3-1 3-2 3v7z"/>', rosto: '<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14.500q3.500 3 7 0M9 10v.5M15 10v.5"/>', roupa: '<path d="M8 4l-5 3 2 4 2-1v10h10V10l2 1 2-4-5-3q-4 3.500-8 0z"/>', extra: '<circle cx="7.500" cy="13" r="3.500"/><circle cx="16.500" cy="13" r="3.500"/><path d="M11 12.500q1-1 2 0M4 12L3 9M20 12l1-3"/>' };
  let abaVis = "cabelo";
  function opcoesVisual(r, meus) {
    const cores = (k, L, n) => '<div class="vis-cores" role="group" aria-label="' + n + '">' + L.map((c, i) => '<button type="button" class="cor" data-k="' + k + '" data-v="' + c + '" aria-label="' + n + " " + (i + 1) + '" aria-pressed="' + (r[k] === c) + '" style="background:' + c + '"></button>').join("") + "</div>";
    const ops = (k, L) => '<div class="jogo-ops">' + L.map(([v, n]) => '<button type="button" data-k="' + k + '" data-v="' + v + '" aria-pressed="' + ((r[k] || "") === v) + '">' + n + "</button>").join("") + "</div>";
    const fotos = (k, L, pre) => '<div class="vis-fotos">' + L.map(([v, n]) => '<button type="button" data-k="' + k + '" data-v="' + v + '" aria-pressed="' + ((r[k] || "") === v) + '"><img src="imagens/gente/mini-' + pre + (v || "nada") + '.webp" alt="" width="84" height="84"><span>' + n + "</span></button>").join("") + "</div>";
    const abas = [["cabelo", "Cabelo", cores("cab", CAB, "Cor do cabelo") + fotos("tipo", GENTE.CABELOS, "cab-")], ["rosto", "Rosto", "<h4>Tom de pele</h4>" + cores("cor", PELE, "Tom de pele") + "<h4>Olhos</h4>" + ops("olho", OLHOS) + "<h4>Sardas</h4>" + ops("sardas", SARDAS)], ["roupa", "Roupa", cores("pano", GENTE.CORES, "Cor da roupa") + fotos("roupa", GENTE.ROUPAS, "roupa-")], ["extra", "Acessórios", "<h4>Brincos</h4>" + ops("brinco", GENTE.BRINCOS) + (meus || '<p class="viz-nota">Óculos, fone, cachecol e coroa chegam pela lojinha.</p>')]];
    return '<div class="vis"><div class="vis-abas" role="tablist">' + abas.map(([k, n]) => '<button type="button" role="tab" data-aba="' + k + '" aria-selected="' + (k === abaVis) + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + IC_AB[k] + "</svg><span>" + n + "</span></button>").join("") + "</div>" + abas.map(([k, , h]) => '<div class="vis-corpo" role="tabpanel" data-painel-vis="' + k + '"' + (k === abaVis ? "" : " hidden") + ">" + h + "</div>").join("") + "</div>";
  }
  const palco = '<div class="dona"><div class="dona-foto"></div><button type="button" class="jogo-bt" data-sorte>Sortear um visual</button></div>';
  function ligarVisual(f, r, p) {
    const marca = () => $$("[data-k]", f).forEach((x) => x.setAttribute("aria-pressed", (r[x.dataset.k] || "") === x.dataset.v));
    $$("[data-k]", f).forEach((b) => (b.onclick = () => { r[b.dataset.k] = b.dataset.v; marca(); p(); }));
    $$("[data-aba]", f).forEach((b) => (b.onclick = () => { abaVis = b.dataset.aba; $$("[data-aba]", f).forEach((x) => x.setAttribute("aria-selected", x === b)); $$("[data-painel-vis]", f).forEach((x) => (x.hidden = x.dataset.painelVis !== abaVis)); }));
    const um = (L) => L[Math.floor(Math.random() * L.length)]; $("[data-sorte]", f).onclick = () => { Object.assign(r, { tipo: um(GENTE.CABELOS)[0], cab: um(CAB), cor: um(PELE), roupa: um(GENTE.ROUPAS)[0], pano: um(GENTE.CORES), brinco: um(GENTE.BRINCOS)[0], sardas: um(["", "", "1"]) }); marca(); p(); };
  }
  // troca a foto só quando a nova está pronta, sem piscar
  function posa(f, a) { const alvo = $(".dona-foto", f), n = (alvo.vez = (alvo.vez || 0) + 1); GENTE.adianta(a).then(() => { if (alvo.vez === n) alvo.innerHTML = GENTE.busto(a); }); }
  function visual() {
    const r = E.dona, meus = LOJA[2][1].filter((x) => E.itens[x[0]]), eu = () => Object.assign({ id: "dona", visual: E.roupa }, r);
    const f = janela(palco + '<div><h2>Meu visual</h2><p>Esta é você no escritório. Mude quando quiser, é grátis.</p>' + opcoesVisual(r, '<h4>Da lojinha</h4>' + (meus.length ? '<div class="jogo-ops">' + meus.map((x) => '<button type="button" data-veste="' + x[0] + '" aria-pressed="' + (E.roupa[x[3]] === x[0]) + '">' + x[1] + "</button>").join("") + "</div>" : '<p class="viz-nota">Óculos, fone, cachecol e coroa ficam na lojinha.</p>')) + '<div class="jogo-pe"><button class="jogo-lnk" data-loja>Ver a lojinha</button><button class="jogo-bt f" data-x>Pronto</button></div></div>', null, "jogo-comeco jogo-visual");
    const p = () => { posa(f, eu()); salvar(); ESCRITORIO.vestir(); }; p(); ligar(f); ligarVisual(f, r, p);
    $$("[data-veste]", f).forEach((b) => (b.onclick = () => { const it = item(b.dataset.veste); E.roupa[it[3]] = E.roupa[it[3]] === it[0] ? undefined : it[0]; $$("[data-veste]", f).forEach((x) => { const y = item(x.dataset.veste); x.setAttribute("aria-pressed", E.roupa[y[3]] === y[0]); }); p(); }));
  }
  function ferias() {
    const vai = !E.ferias; janela("<h2>" + (vai ? "Entrar de férias?" : "Voltar das férias?") + "</h2><p>" + (vai ? "A equipe para de perder XP e a sua sequência de dias fica guardada até você voltar. Os prazos com as marcas continuam valendo." : "O escritório volta a contar os dias e os atrasos a partir de agora.") + '</p><div class="jogo-pe"><button class="jogo-lnk" data-x>Agora não</button><button class="jogo-bt f" data-ok>' + (vai ? "Entrar de férias" : "Voltar") + "</button></div>", (j) => ($("[data-ok]", j).onclick = () => { E.ferias = vai; salvar(); fechar(); rotFerias(); ESCRITORIO.atualizar(); }));
  }
  const rotFerias = () => $$("[data-ferias]").forEach((b) => (b.textContent = E.ferias ? "Voltar das férias" : "Entrar de férias"));
  document.addEventListener("click", (ev) => { if (ev.target.closest && ev.target.closest("[data-ferias]")) ferias(); });

  const COR_AG = { mel: "#FCE3C4", bia: "#E6E0F8", tati: "#D3EFE8", nina: "#DFEBCB", rosa: "#FADDE2", faro: "#D6E6F7", luma: "#FCEDBE" };
  window.JOGO = { E, T, LE, salvar, carregar, conferir, livro, ligar, obras, visual, espelho: visual, faixaObra, podeObra: () => podeObra(), podeTema: () => true, podeCores: () => true, rotFerias, corAg: (id) => COR_AG[id] || "#F3EDE4",
    tem: (x) => ["cafe", "reuniao", "mural", "radar"].includes(x) || !!E.itens[x], aberta: () => true, trancada: () => false, vaga: () => "", feitas: () => 0, lista: () => [], abertasDe: () => 0,
    missoesHtml: () => (window.ESCRITORIO ? ESCRITORIO.jornada() : ""), atual: () => (window.ESCRITORIO ? ESCRITORIO.passo() : null),
    conferirDia() {}, pintarTela() {}, passou() {}, painel() {}, fecharPainel() {}, vizinhanca() {}, ui: { $, $$, esc, janela, fechar, falar, aviso, SALAS, irPara, espera, naFila, confete, pintar } };
  document.addEventListener("DOMContentLoaded", () => setTimeout(carregar, 900));
})();
