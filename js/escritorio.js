// =====================================================================
// ABA ESCRITÓRIO
// Sala isométrica com um agente pra cada robô do painel. Cada um tem a
// sua mesa e passa a maior parte do tempo no computador; de vez em quando
// vai pro café (e papeia com quem estiver lá), olha o mural ou pensa na
// janela. Segunda das 9h às 9h40 é reunião de pauta.
// O que cada agente conta vem dos dados reais (ig_conta_diaria,
// yt_conta_diaria, tk_conta_diaria, central_conteudo, pub_posts,
// ig_bot_sends, ig_comentarios, ig_leads, oportunidades, disparo_envios,
// quadro_cards, entregas, ig_token_status). Nada é gravado nessas tabelas.
// Nome, cor, acessório, ativo/inativo e as cores da sala ficam em
// painel_config "escritorio" (sem tabela nova).
// JOGO (desde 16/12/2026): cada agente cuida de uma área, tem saúde,
// metas do mês, XP, cargo, itens e uma trilha do Plano 2027.
//   painel_config "escritorio_jogo"    XP, cargos, visual, progresso (só o navegador grava)
//   painel_config "escritorio_recados" recados pra reunião de segunda (o Claude marca "lido")
//   painel_config "escritorio_plano"   trilhas, jornada e alvos das metas (o Claude reescreve)
//   painel_config "tarefas"            a lista da Tati é a mesma da aba Tarefas (pela painelPonte)
// Pendência que some dos dados (parcela paga, vídeo entregue...) vira XP sozinha.
// =====================================================================
(function () {
  const botaoNav = document.querySelector('.item-nav[data-tab="escritorio"]');
  const aba = document.getElementById("painel-escritorio");
  if (!botaoNav || !aba) return;
  const box = document.getElementById("escConteudo");
  const NS = "http://www.w3.org/2000/svg";

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nBR = (n) => Number(n || 0).toLocaleString("pt-BR");
  const sinalN = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + nBR(Math.abs(n));
  const isoDe = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const hoje = () => isoDe(new Date());
  const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
  const diaCurto = (iso) => { const p = String(iso).slice(0, 10).split("-"); return p[2] + "/" + p[1]; };
  const hora = (ts) => new Date(ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const quando = (ts) => { const d = new Date(ts), iso = isoDe(d), h = hoje(); const dd = diasEntre(h, iso);
    return (dd === 0 ? "hoje" : dd === 1 ? "amanhã" : d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })) + " às " + hora(ts); };
  const plural = (n, um, varios) => nBR(n) + " " + (n === 1 ? um : varios);
  const irAba = (tab) => { const b = document.querySelector('.item-nav[data-tab="' + tab + '"]'); if (b) b.click(); };

  // ---------------- atividades e equipe ----------------
  const ATIV = {
    pc:       { nome: "No PC",    frase: "trabalhando no PC",         cor: "#3A3A3A" },
    reuniao:  { nome: "Reunião",  frase: "em reunião",                cor: "#7C8FD6" },
    mural:    { nome: "Mural",    frase: "olhando o mural",           cor: "#D9A441" },
    pensando: { nome: "Janela",   frase: "pensando perto da janela",  cor: "#7FA6CC" },
    cafe:     { nome: "Café",     frase: "no cafezinho",              cor: "#A98467" },
    dormindo: { nome: "Parado",   frase: "parado: não rodou hoje",    cor: "#B7B2AA" },
    fora:     { nome: "Inativo",  frase: "fora do escritório",        cor: "#B7B2AA" },
  };
  const CORES_AG = ["#A9CBEB", "#E4A2A8", "#EBCB86", "#7A5644", "#B9D39A", "#EFE6DA", "#C98463", "#B9B3E6", "#9FD3C7", "#C9C9CE"];
  const ACESS = { antena: "Antena", laco: "Laço", orelhas: "Orelhas", coque: "Coque", broto: "Broto", alta: "Topetinho", bone: "Boné", nenhum: "Nenhum" };
  // 5 áreas + a guia da jornada + a assistente das tarefas.
  const PADRAO = [
    { id: "faro", nome: "Faro", papel: "Conteúdo e estratégia", cor: "#A9CBEB", tipo: "antena", aba: "cc-brainstorm", rotAba: "Brainstorm", quando: "toda segunda, 7h30" },
    { id: "rosa", nome: "Rosa", papel: "Social media", cor: "#E4A2A8", tipo: "laco", aba: "cc-instagram", rotAba: "Instagram", quando: "todo dia de manhã" },
    { id: "mel",  nome: "Mel",  papel: "Comercial", cor: "#EFE6DA", tipo: "alta", aba: "comercial-oportunidades", rotAba: "Oportunidades", quando: "o dia todo" },
    { id: "bia",  nome: "Bia",  papel: "Produção", cor: "#B9B3E6", tipo: "coque", aba: "gp-quadro", rotAba: "Produção", quando: "o dia todo" },
    { id: "nina", nome: "Nina", papel: "Finanças", cor: "#B9D39A", tipo: "broto", aba: "fin-fluxo-caixa", rotAba: "Fluxo de Caixa", quando: "todo dia" },
    { id: "luma", nome: "Luma", papel: "Guia da jornada", cor: "#EBCB86", tipo: "orelhas", aba: null, rotAba: "", quando: "enquanto a jornada durar", guia: true },
    { id: "tati", nome: "Tati", papel: "Assistente", cor: "#9FD3C7", tipo: "bone", aba: "gp-tarefas", rotAba: "Tarefas", quando: "o dia todo", assistente: true },
  ];
  const TEMAS = {
    clean:   { nome: "Clean",   parede: "#F6F0E8", piso: "#DDBE98", mesa: "#FFFFFF", cadeira: "#F1E9DE", tapete: "#EFE4D6" },
    rosinha: { nome: "Rosinha", parede: "#F9E6E6", piso: "#E8CBB4", mesa: "#FFFFFF", cadeira: "#EFC4C8", tapete: "#F6DEDF" },
    ceu:     { nome: "Céu",     parede: "#E6EFF8", piso: "#DCC5A8", mesa: "#FFFFFF", cadeira: "#BCD5EC", tapete: "#DCE9F6" },
    menta:   { nome: "Menta",   parede: "#E8F1E6", piso: "#DCC29C", mesa: "#FFFFFF", cadeira: "#C4DBB4", tapete: "#E1ECD6" },
    madeira: { nome: "Madeira", parede: "#F1E6D8", piso: "#C4976A", mesa: "#D2B08E", cadeira: "#7A5644", tapete: "#EADCCB" },
    noite:   { nome: "Noite",   parede: "#3A3B45", piso: "#6A5243", mesa: "#55565F", cadeira: "#7C7E8C", tapete: "#50525F" },
  };
  const PARTES = [["parede", "Paredes"], ["piso", "Piso"], ["mesa", "Mesas e balcão"], ["cadeira", "Cadeiras"], ["tapete", "Tapete da reunião"]];
  const PALETA = ["#FFFFFF", "#F7F7F8", "#E6E7EA", "#FBEFF0", "#F3D3D6", "#EEF5FC", "#CFE4F7", "#EEF6EE", "#DDEBBE", "#F6F1EA", "#E9DCCB", "#D2B08E", "#7A5644", "#B9B3E6", "#3E3F47", "#3A3A3A"];
  const FALAS = ["viu os números de hoje?", "esse café tá bom", "bora que bora", "tô quase terminando", "que post lindo", "segunda tem reunião", "kkkkk", "a Lê vai amar", "me passa o açúcar?", "mais um dia produtivo"];

  let AG = [], TEMA = Object.assign({}, TEMAS.clean), DADOS = null, ITENS = [];
  let montado = false, carregando = false, aberto = null, reuniaoAte = 0;

  // ---------------- config (painel_config "escritorio") ----------------
  const cfgDe = async (chave) => { try { const { data, error } = await sb.from("painel_config").select("valor").eq("chave", chave).maybeSingle(); if (error) throw error; return data ? data.valor : null; } catch (e) { return undefined; } };
  const cfgPor = async (chave, valor) => { const r = await sb.from("painel_config").upsert({ chave, valor, updated_at: new Date().toISOString() }, { onConflict: "chave" }); if (r.error) throw r.error; };
  async function lerConfig() { const v = await cfgDe("escritorio"); return v || null; }
  let tGravar = null;
  const p0 = (a) => PADRAO.find((p) => p.id === a.id);
  function gravarConfig() {
    clearTimeout(tGravar);
    tGravar = setTimeout(async () => {
      const valor = { agentes: AG.map((a) => ({ id: a.id, nome: a.nome, cor: a.cor, tipo: a.tipo, ativo: a.ativo })), tema: TEMA };
      try { await cfgPor("escritorio", valor); } catch (e) { alert("Não consegui salvar o escritório: " + (e.message || e)); }
    }, 400);
  }
  function montarEquipe(cfg) {
    AG = PADRAO.map((p, i) => {
      const s = cfg && cfg.agentes ? cfg.agentes.find((x) => x.id === p.id) : null;
      return Object.assign({}, p, { ativo: true },
        { ativo: true, nome: (s && s.nome) || p.nome, cor: (s && s.cor) || p.cor, tipo: (s && s.tipo) || p.tipo, mesa: i, path: [], fila: null, ativ: "pc", badge: 0, update: "Chegando no escritório…", hoje: [], dormindo: false, volta: 0, fala: null });
    });
    AG.filter((a) => a.guia).forEach((a) => Object.assign(a, { nome: p0(a).nome, cor: p0(a).cor, tipo: p0(a).tipo }));
    criarDona();
    if (cfg && cfg.tema) TEMA = Object.assign({}, TEMAS.clean, cfg.tema);
  }

  // ---------------- dados reais ----------------
  const seguro = async (p) => { try { const r = await p; return r && !r.error ? r : null; } catch (e) { return null; } };
  const mesAtual = () => hoje().slice(0, 7);
  async function carregarDados() {
    const ini = new Date(); ini.setHours(0, 0, 0, 0);
    const iniHoje = ini.toISOString();
    const sete = new Date(Date.now() - 7 * 864e5).toISOString();
    const quinze = new Date(Date.now() - 15 * 864e5).toISOString();
    const h = hoje(), em3 = isoDe(new Date(Date.now() + 3 * 864e5));
    const iniMes = new Date(ini.getFullYear(), ini.getMonth(), 1).toISOString(), mesIso = mesAtual() + "-01";
    if (window.brainstorm) { try { await window.brainstorm.carregar(); } catch (e) {} }
    // etapas abertas do funil (a coluna texto "etapa" é antiga e fica "Lead": vale a etapa_id)
    const etapasR = await seguro(sb.from("oportunidades_etapas").select("id,nome,tipo"));
    const etapasAbertas = ((etapasR && etapasR.data) || []).filter((e) => e.tipo === "aberta");
    const idsAbertas = etapasAbertas.length ? etapasAbertas.map((e) => e.id) : ["00000000-0000-0000-0000-000000000000"];
    const nomeEtapa = Object.fromEntries(etapasAbertas.map((e) => [e.id, e.nome]));
    const [ig, yt, tk, central, pautas, fila, pubErros, pubFeitos, pubMes, bot, coment, leads, melhor, followups, emails, emailsMes, emailErros, prazos, entregas, token,
      feitosMes, oportAbertas, oportMes, receitasAbertas, receitasPagas] = await Promise.all([
      seguro(sb.from("ig_conta_diaria").select("dia,seguidores,entraram,sairam,alcance").order("dia", { ascending: false }).limit(40)),
      seguro(sb.from("yt_conta_diaria").select("dia,seguidores,views_total").order("dia", { ascending: false }).limit(10)),
      seguro(sb.from("tk_conta_diaria").select("dia,seguidores,views_total").order("dia", { ascending: false }).limit(10)),
      seguro(sb.from("central_conteudo").select("chave,updated_at").order("updated_at", { ascending: false }).limit(1)),
      seguro(sb.from("central_conteudo").select("dados,updated_at").eq("chave", "pautas").maybeSingle()),
      seguro(sb.from("pub_posts").select("id,titulo_interno,redes,agendado_para,status").in("status", ["agendado", "pendente", "publicando"]).order("agendado_para", { ascending: true }).limit(20)),
      seguro(sb.from("pub_posts").select("id,titulo_interno,status,updated_at").in("status", ["erro", "parcial"]).gte("updated_at", quinze).limit(20)),
      seguro(sb.from("pub_posts").select("id", { count: "exact", head: true }).eq("status", "publicado").gte("publicado_em", sete)),
      seguro(sb.from("pub_posts").select("id", { count: "exact", head: true }).eq("status", "publicado").gte("publicado_em", iniMes)),
      seguro(sb.from("ig_bot_sends").select("mid", { count: "exact", head: true }).gte("ts", iniHoje)),
      seguro(sb.from("ig_comentarios").select("comment_id", { count: "exact", head: true }).gte("ts", sete).or("respondido.is.null,respondido.eq.false").or("ignorado.is.null,ignorado.eq.false")),
      seguro(sb.from("ig_leads").select("ig_user_id", { count: "exact", head: true }).gte("created_at", sete)),
      seguro(sb.from("ig_posts").select("media_id,publicado_em,formato,alcance,legenda").gte("publicado_em", quinze).order("alcance", { ascending: false, nullsFirst: false }).limit(1)),
      seguro(sb.from("oportunidades").select("id,contato,proximo_followup,etapa_id").lte("proximo_followup", h).is("motivo_perda", null).in("etapa_id", idsAbertas).order("proximo_followup", { ascending: true }).limit(30)),
      seguro(sb.from("disparo_envios").select("id", { count: "exact", head: true }).eq("status", "enviado").gte("enviado_em", sete)),
      seguro(sb.from("disparo_envios").select("id", { count: "exact", head: true }).eq("status", "enviado").gte("enviado_em", iniMes)),
      seguro(sb.from("disparo_envios").select("id", { count: "exact", head: true }).not("erro", "is", null).gte("created_at", sete)),
      seguro(sb.from("quadro_cards").select("id,titulo,prazo").is("concluido_em", null).not("prazo", "is", null).lte("prazo", em3).order("prazo", { ascending: true }).limit(40)),
      seguro(sb.from("entregas").select("id", { count: "exact", head: true }).eq("status", "aguardando")),
      seguro(sb.from("ig_token_status").select("last_ok,last_error,expires_at").limit(1)),
      seguro(sb.from("quadro_cards").select("id,prazo,concluido_em").gte("concluido_em", iniMes).limit(300)),
      seguro(sb.from("oportunidades").select("id", { count: "exact", head: true }).is("motivo_perda", null).in("etapa_id", idsAbertas)),
      seguro(sb.from("oportunidades").select("id", { count: "exact", head: true }).gte("created_at", iniMes)),
      seguro(sb.from("financas_receitas").select("*").neq("status", "Pago").limit(400)),
      seguro(sb.from("financas_receitas").select("*").eq("status", "Pago").gte("pago_em", mesIso).limit(400)),
    ]);
    const d = (r) => (r && r.data) || [];
    const c = (r) => (r && typeof r.count === "number" ? r.count : 0);
    // receitas: parcela vence em "pagamento"; lançamento avulso em "vencimento". Pai de parcelas não conta.
    const pais = new Set(d(receitasAbertas).concat(d(receitasPagas)).map((r) => r.parent_id).filter(Boolean));
    const venceEm = (r) => (r.tipo === "parcela" ? r.pagamento : r.vencimento || r.pagamento) || "";
    const vencidas = d(receitasAbertas).filter((r) => !pais.has(r.id) && Number(r.cache) > 0 && venceEm(r) && venceEm(r) < h)
      .map((r) => ({ id: r.id, marca: r.marca || r.nome || "sem nome", valor: Number(r.cache) - (Number(r.valor_pago) || 0), venc: venceEm(r) }))
      .sort((x, y) => (x.venc < y.venc ? -1 : 1));
    const aReceber30 = d(receitasAbertas).filter((r) => !pais.has(r.id) && venceEm(r) >= h && venceEm(r) <= isoDe(new Date(Date.now() + 30 * 864e5))).reduce((s, r) => s + (Number(r.cache) || 0), 0);
    const recebidoMes = d(receitasPagas).filter((r) => !pais.has(r.id)).reduce((s, r) => s + (Number(r.cache) || 0), 0);
    const fm = d(feitosMes), noPrazo = fm.filter((x) => !x.prazo || String(x.concluido_em).slice(0, 10) <= x.prazo).length;
    const igRows = d(ig), igIniMes = igRows.filter((r) => r.dia < mesIso)[0] || igRows[igRows.length - 1];
    const ponte = window.painelPonte;
    let metaFat = 0; try { if (ponte && ponte.metaReceitaDoMes) metaFat = Number(ponte.metaReceitaDoMes(mesAtual())) || 0; } catch (e) {}
    DADOS = {
      ig: igRows, yt: d(yt), tk: d(tk), central: d(central)[0] || null, pautas: (pautas && pautas.data) || null, fila: d(fila), pubErros: d(pubErros), pubFeitos: c(pubFeitos), pubMes: c(pubMes),
      bot: c(bot), coment: c(coment), leads: c(leads), melhor: d(melhor)[0] || null, followups: d(followups).map((o) => ({ ...o, etapa: nomeEtapa[o.etapa_id] || "" })), emails: c(emails), emailsMes: c(emailsMes), emailErros: c(emailErros),
      prazos: d(prazos), entregas: c(entregas), token: d(token)[0] || null, lidoEm: new Date(),
      entreguesMes: fm.length, noPrazoPct: fm.length ? Math.round((noPrazo / fm.length) * 100) : null,
      oportAbertas: c(oportAbertas), oportMes: c(oportMes), vencidas, aReceber30, recebidoMes, metaFat,
      igMes: igRows.length && igIniMes ? (igRows[0].seguidores || 0) - (igIniMes.seguidores || 0) : 0,
      // fonte que não carregou: a pendência dela não vira XP (senão um erro de rede pareceria "resolvido")
      falhou: { card: !prazos, rec: !receitasAbertas, fup: !followups, puberro: !pubErros, coment: !coment, token: !token, coleta: !ig || !tk || !yt, tar: !(window.painelPonte && window.painelPonte.cfgLer) },
    };
    lerTarefas();
    montarPendencias();
    interpretar();
  }

  // Tarefas: a mesma lista da aba Tarefas e do widget (painel_config "tarefas").
  let TAREFAS = [];
  function lerTarefas() {
    const p = window.painelPonte;
    try { TAREFAS = (p && p.cfgLer ? p.cfgLer("tarefas", []) : []) || []; } catch (e) { TAREFAS = []; }
    if (!Array.isArray(TAREFAS)) TAREFAS = [];
  }
  async function gravarTarefas(lista) {
    TAREFAS = lista;
    const p = window.painelPonte;
    if (!p || !p.cfgGravar) { toast("O painel ainda está carregando. Tenta de novo em um instante."); return; }
    await p.cfgGravar("tarefas", lista);
    if (p.redesenharTarefas) p.redesenharTarefas();
  }
  const novoIdT = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  // Pautas do radar (central_conteudo "pautas"). Some da lista o que já foi pro
  // Brainstorm, o que foi descartado (a mesma lista da aba Radar de pautas) e o "pra depois".
  const CHAVE_DESCARTE = "insPautasDescartadas";
  const descartadas = () => { try { return JSON.parse(localStorage.getItem(CHAVE_DESCARTE) || "[]"); } catch (e) { return []; } };
  function todasPautas() {
    const P_ = (DADOS && DADOS.pautas && DADOS.pautas.dados) || {};
    return [].concat((P_.continuidade || []).map((p) => Object.assign({ tipo: "continuidade" }, p)), (P_.radarExterno || []).map((p) => Object.assign({ tipo: "radar" }, p)));
  }
  function statusPauta(p) {
    if (window.brainstorm && window.brainstorm.jaFoiSalva && window.brainstorm.jaFoiSalva(p.id)) return "ideia";
    if (descartadas().indexOf(p.id) !== -1) return "descartada";
    if ((G.pautaDepois || {})[p.id]) return "depois";
    return null;
  }

  // Pendências reais de cada agente. pena = XP que ela perde por dia; xp = o que ganha quando some.
  let PEND = {};
  function montarPendencias() {
    const D = DADOS, h = hoje();
    const P_ = { faro: [], rosa: [], mel: [], bia: [], nina: [] };
    // Bia: vídeos com prazo vencido ou vencendo
    const venc = D.prazos.filter((p) => p.prazo < h), logo = D.prazos.filter((p) => p.prazo >= h);
    venc.forEach((p) => P_.bia.push({ id: "card:" + p.id, t: "“" + (p.titulo || "Vídeo") + "” com prazo vencido", det: "Venceu em " + diaCurto(p.prazo) + ". Entregar ou combinar nova data com a marca.", pena: 5, xp: 20, aba: "gp-quadro" }));
    logo.forEach((p) => P_.bia.push({ id: "card:" + p.id, t: "“" + (p.titulo || "Vídeo") + "” vence " + (p.prazo === h ? "hoje" : diaCurto(p.prazo)), det: "Faltam " + plural(diasEntre(h, p.prazo), "dia", "dias") + ".", xp: 10, aba: "gp-quadro" }));
    // Nina: parcelas atrasadas
    D.vencidas.forEach((r) => P_.nina.push({ id: "rec:" + r.id, t: "Parcela da " + r.marca + " atrasada", det: "R$ " + nBR(Math.round(r.valor)) + ", venceu em " + diaCurto(r.venc) + ". Cobrar ou marcar como paga.", pena: 6, xp: 15, aba: "fin-fluxo-caixa" }));
    // Mel: follow-ups
    D.followups.forEach((o) => { const atr = o.proximo_followup < h;
      P_.mel.push({ id: "fup:" + o.id + ":" + o.proximo_followup, t: "Follow-up " + (o.contato ? "com " + o.contato : "de marca") + (atr ? " atrasado" : " pra hoje"), det: (atr ? "Era pra " + diaCurto(o.proximo_followup) + ". " : "") + "Etapa: " + (o.etapa || "sem etapa") + ".", pena: atr ? 3 : 0, xp: 10, aba: "comercial-oportunidades" }); });
    if (D.emailErros) P_.mel.push({ id: "mailerro:" + h, t: plural(D.emailErros, "e-mail de prospecção falhou", "e-mails de prospecção falharam"), det: "Na última semana. Confere na Prospecção.", xp: 0, aba: "comercial-disparos" });
    // Rosa: redes
    if (D.coment) P_.rosa.push({ id: "coment", t: plural(D.coment, "comentário da semana sem resposta", "comentários da semana sem resposta"), det: "Responder no Instagram.", xp: 10, aba: "cc-instagram" });
    D.pubErros.forEach((p) => P_.rosa.push({ id: "puberro:" + p.id, t: "Post com erro na publicação", det: "“" + (p.titulo_interno || "sem título") + "”. Republicar pela aba Publicação.", pena: 4, xp: 10, aba: "cc-publicacao" }));
    if (D.token && D.token.last_ok === false) P_.rosa.push({ id: "token", t: "Conexão com o Instagram deu erro", det: D.token.last_error || "Confere o token.", pena: 4, xp: 10, aba: "cc-instagram" });
    [["Instagram", D.ig], ["TikTok", D.tk], ["YouTube", D.yt]].forEach(([nome, rows]) => { if (rows.length && diasEntre(rows[0].dia, h) > 1) P_.rosa.push({ id: "coleta:" + nome, t: "A coleta do " + nome + " parou", det: "Último número de " + diaCurto(rows[0].dia) + ".", xp: 5, aba: nome === "Instagram" ? "cc-instagram" : nome === "TikTok" ? "cc-tiktok" : "cc-youtube" }); });
    // Faro: radar
    if (pautasNovas().length) P_.faro.push({ id: "radar", t: "Pautas novas no radar", det: "Decidir o que vira ideia.", xp: 0, radar: true });
    if (D.central) { const dia = isoDe(new Date(D.central.updated_at));
      if (radarAtrasado(dia)) P_.faro.push({ id: "radar-parado:" + h, t: "O radar não rodou esta semana", det: "O último foi em " + diaCurto(dia) + ". Ele roda na segunda às 7h30, com o computador ligado.", xp: 0, aba: "cc-insights" }); }
    // teto: no máximo 20 XP por dia por agente
    Object.values(P_).forEach((L) => { let soma = 0; L.forEach((p) => { if (!p.pena) return; const sobra = Math.max(0, 20 - soma); p.pena = Math.min(p.pena, sobra); soma += p.pena; }); });
    PEND = P_;
  }

  // ================= CAMADA DE JOGO =================
  const NIVEIS = [0, 150, 350, 600, 900, 1300, 1800, 2400, 3100, 4000];
  const TITULOS = ["Criadora estreante", "Criadora estreante", "Criadora contratada", "Criadora contratada", "Criadora recorrente", "Criadora recorrente", "Criadora destaque", "Criadora destaque", "Criadora referência", "Criadora referência"];
  const CARGOS = [["Estágio", 0], ["Júnior", 100], ["Pleno", 300], ["Sênior", 600], ["Direção", 1000]];
  const ITENS_SKIN = [
    { id: "oculos", nome: "Óculos", lugar: "rosto", cargo: 1 },
    { id: "fone", nome: "Fone", lugar: "cabeca", cargo: 1 },
    { id: "caneca", nome: "Caneca na mesa", lugar: "mesa", cargo: 1 },
    { id: "cachecol", nome: "Cachecol", lugar: "corpo", cargo: 2 },
    { id: "luminaria", nome: "Luminária na mesa", lugar: "mesa", cargo: 2 },
    { id: "cracha", nome: "Crachá dourado", lugar: "corpo", cargo: 3 },
    { id: "coroa", nome: "Coroa", lugar: "cabeca", cargo: 4 },
  ];
  const LUGARES = [["cabeca", "Cabeça"], ["rosto", "Rosto"], ["corpo", "Roupa"], ["mesa", "Mesa"]];

  // Trilhas tiradas do Plano 2027 (meu-sistema/materiais/plano-2027.md).
  // medir: mostra o número de agora tirado dos dados do painel (MEDIDAS). auto: texto livre do plano.
  let TRILHAS = {
    faro: [
      { t: "Trocar a bio", pq: "Deixar as três frentes claras numa linha. A sugestão pronta está no plano.", aba: "Link da bio" },
      { t: "Criar os destaques Marcas, AP da Lê e Meu Sistema", pq: "Hoje 6 de 7 destaques falam só com criadora. A marca não acha os cases." },
      { t: "Organizar a aba Séries", pq: "Meu Sistema, AP da Lê e UGC do zero, cada uma no seu lugar." },
      { t: "4 semanas com 3 Reels + 2 carrosséis", pq: "Começar menor antes dos 9 posts, pra não atrasar as marcas.", medir: "postsSemana" },
      { t: "Teste da dobradinha", pq: "Comparar o alcance do Reel em dia de dobradinha com dia de post único." },
      { t: "Subir pros 9 posts por semana", pq: "5 Reels e 4 carrosséis, com as séries em pelo menos 60% do feed." },
    ],
    rosa: [
      { t: "Ligar a palavra-chave SISTEMA nos Reels de segunda", pq: "Cada comentário vira uma pessoa na lista de espera do produto.", aba: "Automações" },
      { t: "TikTok com legenda e gancho próprios", pq: "Lá a UGC do zero viralizou com 63% a 95% de quem não te segue. Repost com legenda do Instagram não serve." },
      { t: "Publi sempre a 5 horas ou mais de outro post", pq: "A marca ganha o horário só pra ela." },
      { t: "Vitrine pra marca: 3 ou mais no mês", pq: "É o tipo que tu mais pula e o que mais traz marca sozinha." },
      { t: "5 mil seguidores no Instagram até 31/03", pq: "Era 3.408 quando o plano foi feito.", medir: "seguidoresIg" },
    ],
    mel: [
      { t: "Reativar 10 marcas antigas", pq: "Reativação foi o teu melhor canal no fim de 2026." },
      { t: "Prospectar o episódio do office com closet", pq: "Pitch de série: a marca entra num episódio com antes e depois. É a ponte entre casa e tech.", aba: "Oportunidades" },
      { t: "Mandar o Media Kit pra 5 marcas tech ou gringas", pq: "Todos os contratos em dólar vieram de tech. Ticket médio de ~R$ 725." },
      { t: "1 marca por mês chegando sozinha", pq: "A partir de março, de casa ou tech." },
    ],
    bia: [
      { t: "Bloquear os dias fixos de produção", pq: "Primeiro as marcas, depois o teu conteúdo. É o que segura o prazo." },
      { t: "Zerar os briefings pendentes", pq: "Vídeo parado em briefing pendente é prazo que escorrega depois." },
      { t: "Pedir o resultado pra cada marca entregue", pq: "Views, vendas, CTR. Vira case com número e post de bastidor." },
      { t: "Chegar a 90% de entregas no prazo", pq: "Eram 62% quando o plano foi feito. Prazo é o que mais pesa no \"valeu a pena\" e na reativação.", medir: "noPrazo" },
    ],
    nina: [
      { t: "Conferir as parcelas vencidas", pq: "Pagamento de UGC demora 30 a 60 dias. Parcela esquecida vira dinheiro perdido." },
      { t: "Cobrar as parcelas atrasadas", pq: "Parcela esquecida vira dinheiro perdido. A Nina lista cada uma nas pendências dela.", aba: "Fluxo de Caixa", medir: "vencidas" },
      { t: "Separar o imposto de cada recebimento", pq: "A alíquota já está no painel. É só não gastar o que não é teu." },
      { t: "Tech com 30% do faturamento até 30/06", pq: "Era 22% em 2026. Tech é o nicho de ticket maior e do dólar." },
    ],
  };
  // Jornada da Luma: fases do produto, como o plano recomenda.
  let JORNADA = {
    nome: "Lançar meu 1º infoproduto",
    premio: "Placa na parede: 1º infoproduto lançado",
    fases: [
      { nome: "Lista de espera", ate: "até 31/01", passos: [
        { t: "Página leticiacalisto.com/sistema no ar", pq: "É onde a lista de espera nasce." },
        { t: "Palavra SISTEMA nos Reels de segunda", pq: "A Rosa liga isso pra ti.", ajuda: "rosa" },
        { t: "300 pessoas na lista", pq: "A meta do plano até 31/01." },
      ] },
      { nome: "Turma fundadora", ate: "janeiro", passos: [
        { t: "Definir vagas e preço de fundadora", pq: "Poucas vagas, preço de quem chega primeiro." },
        { t: "Página de venda com o Claude pago explicado", pq: "Deixar claro que precisa e quanto custa. Resultado como experiência tua, nunca promessa." },
        { t: "Abrir pra lista e chegar a 20 alunas", pq: "A meta do plano." },
      ] },
      { nome: "Gravar o produto", ate: "fev e mar", passos: [
        { t: "Anotar onde as alunas travaram", pq: "O produto final nasce do que a turma precisou." },
        { t: "Roteiro das aulas", pq: "O Faro ajuda a organizar.", ajuda: "faro" },
        { t: "Gravar e editar", pq: "A Bia encaixa nos dias de produção sem atrasar marca.", ajuda: "bia" },
      ] },
      { nome: "Lançamento", ate: "abril", passos: [
        { t: "Juntar os depoimentos", pq: "Prova da turma fundadora." },
        { t: "Aquecimento", pq: "Faro e Rosa ganham missões de conteúdo.", ajuda: "rosa" },
        { t: "Abrir o carrinho", pq: "Com lista aquecida e depoimentos." },
        { t: "Fechar e olhar os números", pq: "A Nina faz a conta.", ajuda: "nina" },
      ] },
    ],
  };
  const passosJornada = () => JORNADA.fases.flatMap((f, fi) => f.passos.map((p) => Object.assign({ fase: fi }, p)));
  // Metas do mês: [nome, feito, alvo, formato]. Os alvos podem vir do plano (a reunião de segunda ajusta).
  const ALVOS_PADRAO = { pautas: 20, passosFaro: 2, postsMes: 20, igMes: 150, emailsMes: 40, oportMes: 8, entreguesMes: 15, noPrazo: 90, faturamento: 7500, tarefasMes: 40, diasZerados: 12, lista: 300, alunas: 20 };
  let PLANO = null;
  const alvo = (k) => Number(((PLANO && PLANO.alvos) || {})[k]) || ALVOS_PADRAO[k];
  const doMes = (k) => (((G.mesStats || {})[mesAtual()] || {})[k] || 0);
  function somaMes(k, n) { const m = (G.mesStats = G.mesStats || {}), x = (m[mesAtual()] = m[mesAtual()] || {}); x[k] = (x[k] || 0) + n; }
  function metasDe(id) {
    const D = DADOS || {}, tarMes = TAREFAS.filter((t) => t.feita && String(t.feitaEm || "").slice(0, 7) === mesAtual()).length;
    const M = {
      faro: [["Pautas do radar decididas", doMes("pautas"), alvo("pautas")], ["Passos da trilha no mês", doMes("passos:faro"), alvo("passosFaro")]],
      rosa: [["Posts publicados no mês", D.pubMes || 0, alvo("postsMes")], ["Seguidores novos no Instagram", D.igMes || 0, alvo("igMes")]],
      mel: [["E-mails de prospecção no mês", D.emailsMes || 0, alvo("emailsMes")], ["Oportunidades novas no mês", D.oportMes || 0, alvo("oportMes")]],
      bia: [["Entregas no prazo", D.noPrazoPct == null ? 0 : D.noPrazoPct, alvo("noPrazo"), "%"], ["Vídeos entregues no mês", D.entreguesMes || 0, alvo("entreguesMes")]],
      nina: [["Recebido no mês", Math.round(D.recebidoMes || 0), D.metaFat || alvo("faturamento"), "R$"], ["Parcelas atrasadas zeradas", (D.vencidas || []).length ? 0 : 1, 1, "ok"]],
      luma: [["Passos da jornada", G.trilha.luma || 0, passosJornada().length]],
      tati: [["Tarefas resolvidas no mês", tarMes, alvo("tarefasMes")], ["Dias com a lista zerada", Object.keys(G.zerados || {}).filter((d) => d.slice(0, 7) === mesAtual()).length, alvo("diasZerados")]],
    };
    return M[id] || [];
  }
  // Saúde da área: começa em 100, cai com o que está atrasado e com as metas longe.
  function saudeDe(id) {
    if (id === "tati") return Math.max(15, 100 - atrasadas().length * 15 - Math.max(0, pendentes().length - 5) * 3);
    const M = metasDe(id), ritmo = M.length ? M.reduce((s, m) => s + Math.min(1, m[2] ? m[1] / m[2] : 1), 0) / M.length : 1;
    const diaMes = new Date().getDate() / 30, atras = Math.max(0, diaMes - ritmo); // atrás do ritmo do mês
    return Math.round(Math.max(15, Math.min(100, 100 - penaDia(id) * 2 - pendsDe(id).length * 4 - atras * 40)));
  }
  const SAUDE = new Proxy({}, { get: (o, k) => saudeDe(k) });
  const diaRel = (n) => isoDe(new Date(Date.now() + n * 864e5));
  // Começo: todas contratadas como Júnior com folga (160 XP), pra já usar o provador e não cair no 1º atraso.
  const INICIAL = () => ({
    xp: 0, sequencia: 1, folgas: 2, ultimoDia: hoje(), mes: mesAtual(), inicio: hoje(),
    ag: Object.fromEntries(PADRAO.map((p) => [p.id, { xp: 160, mes: 0, vezes: 0, visual: {} }])),
    trilha: {}, planoVer: 0, vistas: {}, pautaDepois: {}, zerados: {}, mesStats: {}, xpDia: {}, conq: {},
  });
  let G = null, RECADOS = {}, jogoOk = false;
  async function lerJogo() {
    const [j, r, p] = await Promise.all([cfgDe("escritorio_jogo"), cfgDe("escritorio_recados"), cfgDe("escritorio_plano")]);
    jogoOk = j !== undefined;
    G = j && typeof j === "object" ? j : null;
    if (!G) { try { G = JSON.parse(localStorage.getItem("escJogoCopia") || "null"); } catch (e) { G = null; } }
    if (!G) G = INICIAL();
    const base = INICIAL();
    Object.keys(base).forEach((k) => { if (G[k] === undefined) G[k] = base[k]; });
    PADRAO.forEach((p) => { if (!G.ag[p.id]) G.ag[p.id] = base.ag[p.id]; });
    RECADOS = r && typeof r === "object" ? r : {};
    PLANO = p && typeof p === "object" ? p : null;
    aplicarPlano();
  }
  // O plano que a reunião de segunda escreve troca as trilhas, a jornada e os alvos.
  // Passos com feito:true já contam como concluídos quando o plano muda.
  function aplicarPlano() {
    if (!PLANO) return;
    if (PLANO.trilhas) Object.keys(PLANO.trilhas).forEach((id) => { if (Array.isArray(PLANO.trilhas[id]) && PLANO.trilhas[id].length) TRILHAS[id] = PLANO.trilhas[id]; });
    if (PLANO.jornada && Array.isArray(PLANO.jornada.fases)) JORNADA = PLANO.jornada;
    const ver = Number(PLANO.versao) || 0;
    if (ver && ver !== G.planoVer) {
      Object.keys(TRILHAS).forEach((id) => { const L = TRILHAS[id]; let n = 0; while (n < L.length && L[n].feito) n++; if ((PLANO.trilhas || {})[id]) G.trilha[id] = n; });
      if (PLANO.jornada) { const L = passosJornada(); let n = 0; while (n < L.length && L[n].feito) n++; G.trilha.luma = n; }
      G.planoVer = ver;
    }
  }
  let tJogo = null;
  function gravarJogo() {
    G.resumo = resumoPraReuniao();
    try { localStorage.setItem("escJogoCopia", JSON.stringify(G)); } catch (e) {}
    if (!jogoOk) return;
    clearTimeout(tJogo);
    tJogo = setTimeout(async () => { try { await cfgPor("escritorio_jogo", G); } catch (e) { console.warn("escritorio_jogo:", e); } }, 600);
  }
  // O que a rotina de segunda lê junto com os recados.
  function resumoPraReuniao() {
    if (!AG.length || !DADOS) return G.resumo || null;
    return { em: new Date().toISOString(), xp: G.xp, nivel: nivelDe(G.xp) + 1,
      agentes: AG.map((a) => ({ id: a.id, nome: a.nome, papel: a.papel, cargo: CARGOS[cargoAg(a.id)][0], xp: ga(a.id).xp, xpMes: ga(a.id).mes, saude: a.guia ? null : SAUDE[a.id],
        passo: (G.trilha[a.id] || 0) + "/" + trilhaDe(a).length, metas: metasDe(a.id).map((m) => m[0] + ": " + fmtMeta(m[1], m[3]) + " de " + fmtMeta(m[2], m[3])),
        pendencias: pendsDe(a.id).map((p) => p.t) })) };
  }
  async function deixarRecado(id, txt) {
    const atual = await cfgDe("escritorio_recados");
    RECADOS = atual && typeof atual === "object" ? atual : RECADOS;
    (RECADOS[id] = RECADOS[id] || []).push({ id: novoIdT(), txt, em: hoje() });
    await cfgPor("escritorio_recados", RECADOS);
  }
  const nivelDe = (xp) => { let n = 0; NIVEIS.forEach((v, i) => { if (xp >= v) n = i; }); return n; };
  const cargoDe = (est) => { let c = 0; CARGOS.forEach(([, v], i) => { if (est >= v) c = i; }); return c; };
  const ga = (id) => G.ag[id] || (G.ag[id] = { xp: 0, mes: 0, vezes: 0, visual: {} });
  const cargoAg = (id) => cargoDe(ga(id).xp);
  // o radar roda 1 vez por semana (segunda cedo): só está atrasado depois de 7 dias
  const radarAtrasado = (dia) => new Date(hoje() + "T12:00:00") - new Date(dia + "T12:00:00") > 7.5 * 864e5;
  const pautasNovas = () => todasPautas().filter((p) => !statusPauta(p));
  const pendsDe = (id) => (id === "tati" || !JOGO.aberta(id) ? [] : (PEND[id] || []).filter((p) => !(p.radar && !pautasNovas().length)));
  const atrasadas = () => TAREFAS.filter((t) => !t.feita && t.data && t.data < hoje());
  const pendentes = () => TAREFAS.filter((t) => !t.feita);
  const qtdPend = (id) => (id === "tati" ? pendentes().length : pendsDe(id).length);
  // O que está fazendo cada agente perder XP todo dia
  function penas(id) {
    if (JOGO.E.ferias) return [];
    const L = pendsDe(id).filter((p) => p.pena).map((p) => [p.t, p.pena]);
    if (id === "tati" && JOGO.aberta(id) && atrasadas().length) L.push([plural(atrasadas().length, "tarefa atrasada", "tarefas atrasadas"), Math.min(20, atrasadas().length * 4)]);
    return L;
  }
  const penaDia = (id) => penas(id).reduce((s, p) => s + p[1], 0);
  function risco(id) { // dias até cair de cargo, ou null
    const g = ga(id), cg = cargoDe(g.xp), p = penaDia(id);
    if (!p || cg === 0) return null;
    return Math.max(1, Math.ceil((g.xp - CARGOS[cg][1] + 1) / p));
  }
  const funcDoMes = () => AG.filter((a) => !a.guia && a.ativo).sort((x, y) => ga(y.id).mes - ga(x.id).mes)[0] || AG[0];
  const trilhaDe = (a) => (a.guia ? passosJornada() : a.assistente ? [] : TRILHAS[a.id] || []);
  const fmtMeta = (v, f) => (f === "R$" ? "R$ " + nBR(v) : f === "%" ? v + "%" : f === "ok" ? (v ? "sim" : "não") : nBR(v));
  const metaOk = (m) => m[1] >= m[2];
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const nomeMes = (ym) => MESES[Number(String(ym).slice(5, 7)) - 1] || "";

  // ---------- o dia que passou ----------
  // Ao abrir: cobra os dias sem abrir (até 7) pelo que está atrasado agora, conta a
  // sequência, fecha o mês (funcionária do mês) e dá XP do que foi resolvido fora daqui.
  function processarDia() {
    const h = hoje(), aviso = [];
    // 1. o que sumiu dos dados desde a última vez = resolvido
    const agora = {};
    AG.forEach((a) => {
      if (a.assistente) pendentes().forEach((t) => (agora["tar:" + t.id] = { a: a.id, xp: 5, t: t.titulo }));
      else pendsDe(a.id).forEach((p) => { if (p.xp && !p.radar) agora[p.id] = { a: a.id, xp: p.xp, t: p.t }; });
    });
    const ganhos = {};
    const falhou = (DADOS && DADOS.falhou) || {};
    Object.keys(G.vistas || {}).forEach((k) => {
      if (agora[k]) return;
      const v = G.vistas[k], pre = k.split(":")[0];
      if (falhou[pre]) { agora[k] = v; return; } // não deu pra conferir agora: fica pra próxima
      if (pre === "tar" && !TAREFAS.some((x) => "tar:" + x.id === k && x.feita)) return; // tarefa apagada não vale XP
      const a = ag(v.a); if (a) { ganharXP(a, v.xp, true); ganhos[a.nome] = (ganhos[a.nome] || 0) + v.xp; }
    });
    G.vistas = agora;
    if (Object.keys(ganhos).length) aviso.push("Resolvido no painel: " + Object.entries(ganhos).map(([n, x]) => n + " +" + x + " XP").join(", ") + ".");
    // 2. dias que passaram
    const dias = G.ultimoDia ? diasEntre(G.ultimoDia, h) : 0;
    if (dias > 0) {
      const cobrar = Math.min(dias, 7), caiu = [];
      AG.forEach((a) => { const p = penaDia(a.id) * cobrar; if (!p) return;
        const g = ga(a.id), antes = cargoDe(g.xp); g.xp = Math.max(0, g.xp - p); g.mes -= p; G.xp = Math.max(0, G.xp - p);
        const depois = cargoDe(g.xp);
        if (depois < antes) { caiu.push(a.nome + " caiu pra " + CARGOS[depois][0]);
          Object.keys(g.visual).forEach((lug) => { const it = ITENS_SKIN.find((i) => i.id === g.visual[lug]); if (it && it.cargo > depois) delete g.visual[lug]; }); }
      });
      if (caiu.length) aviso.push(caiu.join(" · ") + ".");
      if (JOGO.E.ferias) {}
      else if (dias === 1) G.sequencia = (G.sequencia || 0) + 1;
      else if (dias - 1 <= (G.folgas || 0)) { G.folgas -= dias - 1; G.sequencia = (G.sequencia || 0) + 1; }
      else { G.sequencia = 1; }
      if (G.sequencia % 7 === 0 && G.folgas < 3) G.folgas++;
      G.ultimoDia = h;
    }
    // 3. virou o mês: funcionária do mês leva o troféu e +100 XP
    if (G.mes && G.mes !== mesAtual()) {
      const f = AG.filter((a) => !a.guia).sort((x, y) => ga(y.id).mes - ga(x.id).mes)[0];
      if (f && ga(f.id).mes > 0) { const g = ga(f.id); g.vezes = (g.vezes || 0) + 1; g.xp += 100; G.xp += 100; G.ultimaFunc = { id: f.id, mes: G.mes };
        aviso.push(f.nome + " foi a funcionária de " + nomeMes(G.mes) + "! Troféu e +100 XP."); }
      AG.forEach((a) => (ga(a.id).mes = 0));
      G.mes = mesAtual();
    }
    if (!pendentes().length && TAREFAS.length) G.zerados[h] = 1;
    gravarJogo();
    if (aviso.length) setTimeout(() => toast(aviso.join(" ")), 1200);
  }

  // Transforma os dados no que cada agente conta, nos chamados e nos insights do mural.
  function interpretar() {
    const D = DADOS, h = hoje(), agora = new Date();
    ITENS = [];
    const ag = (id) => AG.find((a) => a.id === id);
    const add = (tipo, quem, texto, abaAlvo) => (!quem || JOGO.aberta(quem)) && ITENS.push({ tipo, quem, texto, aba: abaAlvo || (quem && ag(quem) ? ag(quem).aba : null) });
    const set = (id, update, hj, dorm) => { const a = ag(id); if (a) { a.update = update; a.hoje = hj; a.dormindo = !!dorm; } };
    const conta = (rows) => {
      if (!rows.length) return null;
      const u = rows[0], ant = rows[1] || null, sem = rows.find((r) => diasEntre(r.dia, u.dia) >= 7) || rows[rows.length - 1];
      return { u, dia: ant ? (u.seguidores || 0) - (ant.seguidores || 0) : 0, semana: (u.seguidores || 0) - (sem.seguidores || 0),
        views: u.views_total != null && sem.views_total != null ? Number(u.views_total) - Number(sem.views_total) : null };
    };
    const ig = conta(D.ig), tk = conta(D.tk), yt = conta(D.yt);
    D.redes = { ig, tk, yt };

    // Faro: radar de pautas
    const nov = pautasNovas().length;
    if (D.central) {
      const dia = isoDe(new Date(D.central.updated_at));
      set("faro", (dia === h ? "Rodei o radar hoje às " + hora(D.central.updated_at) + "." : "A última vez que rodei foi em " + diaCurto(dia) + ".") + (nov ? " Tem " + plural(nov, "pauta nova", "pautas novas") + " pra tu decidir." : " Nenhuma pauta esperando decisão."),
        dia === h ? ["Li as criadoras da lista", "Atualizei as pautas às " + hora(D.central.updated_at)] : [], radarAtrasado(dia));
    } else set("faro", "Ainda não encontrei a Central.", []);
    if (nov) add("insight", "faro", plural(nov, "pauta nova", "pautas novas") + " no radar. Clica no radar da parede pra decidir.");

    // Rosa: as três redes, a fila de publicação e os comentários
    const prox = D.fila.find((p) => p.agendado_para && new Date(p.agendado_para) > new Date(Date.now() - 36e5));
    set("rosa", (ig ? "Instagram com " + nBR(ig.u.seguidores) + " (" + sinalN(ig.semana) + " na semana)" : "Sem números do Instagram") + (tk ? ", TikTok com " + nBR(tk.u.seguidores) + " (" + sinalN(tk.semana) + ")" : "") + (yt ? ", YouTube com " + nBR(yt.u.seguidores) + "" : "") + ". " +
      (prox ? "Próximo post: “" + (prox.titulo_interno || "sem título") + "” " + quando(prox.agendado_para) + "." : "A fila de publicação está vazia."),
      [ig ? "Coletei os números de " + diaCurto(ig.u.dia) : "Sem coleta do Instagram", plural(D.fila.length, "post na fila", "posts na fila"), plural(D.pubFeitos, "post publicado na semana", "posts publicados na semana"), plural(D.bot, "DM automática hoje", "DMs automáticas hoje")],
      ig && diasEntre(ig.u.dia, h) > 1);
    if (ig && ig.semana) add("insight", "rosa", "Instagram: " + sinalN(ig.semana) + " seguidores na semana" + (ig.views ? ", " + nBR(ig.views) + " views novas" : "") + ".");
    if (D.melhor && D.melhor.alcance) { const leg = String(D.melhor.legenda || "").split("\n")[0].slice(0, 60);
      add("insight", "rosa", "Melhor post das últimas 2 semanas: " + nBR(D.melhor.alcance) + " de alcance" + (leg ? " (“" + leg + (leg.length >= 60 ? "…" : "") + "”)" : "") + "."); }
    if (D.leads) add("insight", "rosa", plural(D.leads, "contato novo", "contatos novos") + " pelas automações na semana.");

    // Mel: comercial
    set("mel", (D.emailsMes ? "Mandei " + plural(D.emailsMes, "e-mail de prospecção", "e-mails de prospecção") + " este mês." : "Nenhum disparo de prospecção este mês.") +
      " Tem " + plural(D.oportAbertas, "oportunidade aberta", "oportunidades abertas") + (D.followups.length ? " e " + plural(D.followups.length, "follow-up", "follow-ups") + " pra hoje ou atrasado." : "."),
      [plural(D.emails, "e-mail na semana", "e-mails na semana"), plural(D.oportMes, "oportunidade nova no mês", "oportunidades novas no mês")]);
    if (D.emails) add("insight", "mel", plural(D.emails, "e-mail de prospecção enviado", "e-mails de prospecção enviados") + " na semana.");

    // Bia: produção
    const venc = D.prazos.filter((p) => p.prazo < h).length;
    set("bia", (D.prazos.length ? plural(D.prazos.length - venc, "vídeo vence", "vídeos vencem") + " nos próximos 3 dias" + (venc ? " e " + plural(venc, "está atrasado", "estão atrasados") : "") + "." : "Nenhum vídeo vencendo nos próximos 3 dias.") +
      (D.noPrazoPct != null ? " Este mês, " + D.noPrazoPct + "% das entregas saíram no prazo." : ""),
      ["Conferi os prazos da Produção", plural(D.entregas, "entrega esperando aprovação", "entregas esperando aprovação")]);
    if (D.entregas) add("insight", "bia", plural(D.entregas, "entrega esperando", "entregas esperando") + " aprovação da marca.", "gp-quadro");

    // Nina: finanças
    const totVenc = D.vencidas.reduce((s, r) => s + r.valor, 0);
    set("nina", "Entraram R$ " + nBR(Math.round(D.recebidoMes)) + " em " + nomeMes(mesAtual()) + (D.metaFat ? " (meta: R$ " + nBR(D.metaFat) + ")" : "") + "." +
      (D.vencidas.length ? " Tem " + plural(D.vencidas.length, "parcela atrasada", "parcelas atrasadas") + ", R$ " + nBR(Math.round(totVenc)) + " no total." : " Nenhuma parcela atrasada."),
      ["Conferi as receitas do mês", "R$ " + nBR(Math.round(D.aReceber30)) + " a receber nos próximos 30 dias"]);
    if (D.aReceber30) add("insight", "nina", "R$ " + nBR(Math.round(D.aReceber30)) + " a receber nos próximos 30 dias.");

    // Luma: jornada
    const pj = passosJornada(), at = pj[G.trilha.luma || 0];
    set("luma", at ? "Estamos na fase " + (at.fase + 1) + ", " + JORNADA.fases[at.fase].nome.toLowerCase() + ". Próximo passo: " + at.t + "." : "Jornada completa!", []);

    // Tati: tarefas
    const pend = pendentes(), atr = atrasadas();
    set("tati", pend.length ? "Tenho " + plural(pend.length, "tarefa", "tarefas") + " na lista" + (atr.length ? ", " + plural(atr.length, "atrasada", "atrasadas") : "") + ". Me joga o que aparecer que eu cuido." : "Lista zerada! Pode me jogar o que aparecer.",
      [plural(TAREFAS.filter((t) => t.feita && String(t.feitaEm || "").slice(0, 10) === h).length, "tarefa resolvida hoje", "tarefas resolvidas hoje")]);
    if (atr.length) add("atencao", "tati", plural(atr.length, "tarefa atrasada", "tarefas atrasadas") + ": " + atr.slice(0, 2).map((t) => "“" + t.titulo + "”").join(", ") + ".");

    // chamados: as pendências de cada uma
    AG.forEach((a) => pendsDe(a.id).forEach((p) => add("atencao", a.id, (p.radar ? plural(nov, "pauta nova", "pautas novas") + " no radar pra decidir" : p.t) + (p.pena ? " (−" + p.pena + " XP/dia)" : "") + ".", p.aba)));
    AG.forEach((a) => { a.badge = a.ativo ? qtdPend(a.id) : 0; if (!a.ativo) a.dormindo = false; });
  }

  // ---------------- isometria ----------------
  const S = 34, C = Math.cos(Math.PI / 6);
  const P = (x, y, z = 0) => [(x - y) * C * S, (x + y) * 0.5 * S - z * S];
  const pts = (a) => a.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
  const ED = 'stroke="rgba(20,17,13,.07)" stroke-width=".7" stroke-linejoin="round"';
  const poly = (a, fill, extra = ED) => '<polygon points="' + pts(a) + '" fill="' + fill + '" ' + extra + "/>";
  const planoY = (x0, y, zt, inner, cls) => { const e = P(x0, y, zt); return '<g ' + (cls ? 'class="' + cls + '" ' : "") + 'transform="matrix(' + C + ',0.5,0,1,' + e[0] + "," + e[1] + ')">' + inner + "</g>"; };
  const planoX = (x, y0, zt, inner) => { const e = P(x, y0, zt); return '<g transform="matrix(' + C + ',-0.5,0,1,' + e[0] + "," + e[1] + ')">' + inner + "</g>"; };
  const circ = (cx, cy, r, z, n = 28) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return P(cx + Math.cos(t) * r, cy + Math.sin(t) * r, z); });
  function tom(hex, p) {
    let n = parseInt(String(hex).slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; const t = p < 0 ? 0 : 255, a = Math.abs(p);
    r = Math.round((t - r) * a + r); g = Math.round((t - g) * a + g); b = Math.round((t - b) * a + b); return "rgb(" + r + "," + g + "," + b + ")";
  }
  const faces = (c) => [c, tom(c, -0.08), tom(c, -0.19)];
  const escuro = (c) => { const n = parseInt(String(c).slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 110; };

  // ---------------- planta da sala ----------------
  const H = 4.6, CORREDOR = 5.2, FUNDO = 2.2;
  // tamanho da sala: 1 quartinho, 2 sala comercial, 3 com reunião, 4 escritório completo, 5 com estúdio, 6 cobertura
  let W, D, DP, K = {};
  const MESAS = [], MURAL = [[1.7, 1.45], [2.9, 1.6], [4.1, 1.45]], JANELA = [[0, 0], [0, 0], [0, 0]], CAFE = [[0, 1.75], [0, 1.95], [0, 1.7]];
  const PORTA = { tipo: "porta", p: [0.45, 9.05], acc: [], sentado: false };
  function medir(n) {
    const g = n > 3;
    [W, D] = [[9.4, 7.2], [12, 7.2], [12, 10], [14, 10], [19, 10], [19, 13.6]][n - 1]; DP = Math.min(D, 10);
    // na ordem da equipe: Faro, Rosa, Mel, Bia, Nina, Lê, Tati e a dona do studio
    // (a Lê não tem mesa: ela aparece só no balão)
    const F = 3.4, B = 6.8, M = g ? [[4.7, F], [7.1, F], [9.5, F], [11.9, F], [9.4, B], null, [11.9, B], [5.6, B]]
      : [null, n > 2 ? [9.8, B] : null, [7.15, F], [4.8, F], n > 2 ? [7.5, B] : null, null, n > 1 ? [9.5, F] : null, [1.35, F]];
    M.forEach((m, i) => (MESAS[i] = m));
    K = { n, jx: g ? 7.6 : n === 1 ? 7.35 : 7.5, jl: g ? 3.4 : n === 1 ? 1.75 : 2.3, relogio: g ? 13 : n === 1 ? 6.4 : W - 0.55, relogioZ: n === 1 ? 4.3 : 3.7, porta: DP - 0.25, cafe: g ? 12.1 : W - 1.9, vaoM: g ? 0 : 1.55, vaoJ: g ? 8.95 : 8.75, vaoC: g ? 11.35 : 11.15,
      onde: g ? { tapete: [2.4, 4.1, 1.7], sofa: [1.1, 2.9], ring: [11.2, 9.2], luminaria: [0.5, 2.7], estante: [0, 0.95], gato: [3.4, 4.6] }
        : n === 3 ? { tapete: [6.4, 9.0, 0.9], sofa: [8.4, 8.6], ring: [7.8, 9.4], luminaria: [0.5, 3.6], estante: [0, 0.95], gato: [6.4, 9.1] }
          : { tapete: [5.5, 6.25, 0.9], sofa: n > 1 ? [8.4, 5.75] : null, ring: [7.5, 6.6], luminaria: [0.5, 3.6], estante: n > 1 ? [0, 0.95] : null, gato: [3.2, 6.4] } };
    // onde a visita para e onde a dona da casa recebe
    K.visita = n < 3 ? { p: [1.6, 5.9], acc: [[1.6, CORREDOR]] } : { p: [5.6, 8.9], acc: [[4.4, 8.9], [4.4, CORREDOR]] }; K.recebe = n < 3 ? [2.8, 5.7] : n === 3 ? [4.4, 8.4] : [6.8, 8.9];
    const jc = K.jx + K.jl / 2, pj = g ? 1.1 : 0.62; JANELA.forEach((p, i) => { p[0] = jc + (i - 1) * pj; p[1] = i === 1 ? 1.6 : 1.4; });
    [-0.4, 0.6, 1.5].forEach((v, i) => (CAFE[i][0] = K.cafe + v));
    const py = K.porta - 0.7; PORTA.p = [0.45, py]; PORTA.acc = [[0.9, py], [0.9, CORREDOR]];
    K.vb = [-(D * 29.45 + 30), -176, (W + D) * 29.45 + 56, (W + D) * 17 + 212].map((v) => v.toFixed(0)).join(" ");
  }
  medir(JOGO.E.sala);
  const REUNIAO = [
    { p: [2.0, 5.75], acc: [[2.0, 5.2]] }, { p: [3.2, 5.75], acc: [[3.2, 5.2]] }, { p: [1.2, 7.0], acc: [[0.9, 5.2]] }, { p: [4.0, 7.0], acc: [[4.4, 5.2]] },
    { p: [1.75, 8.25], acc: [[0.9, 8.25], [0.9, 5.2]] }, { p: [3.45, 8.25], acc: [[4.4, 8.25], [4.4, 5.2]] }, { p: [2.6, 8.6], acc: [[2.6, 9.2], [4.4, 9.2], [4.4, 5.2]] },
  ];
  const TIPO_DE = { pc: "mesa", dormindo: "mesa", mural: "mural", pensando: "janela", cafe: "cafe", reuniao: "reuniao" };
  const LISTA = { mural: MURAL, janela: JANELA, cafe: CAFE, reuniao: REUNIAO };
  function lugar(tipo, i, a) {
    if (tipo === "mesa" && a.visita) return { tipo, i, p: K.visita.p, sentado: false, acc: K.visita.acc };
    if (tipo === "mesa" && semMesa(a)) { const p = a.dona ? [6.2, 6.2] : [4.9, 6.3]; return { tipo, i, p, sentado: false, acc: [[p[0], CORREDOR]] }; }
    if (tipo === "mesa") { const [dx, dy] = MESAS[a.mesa], p = [dx + (a.dona ? 1.05 : 0.75), dy - 0.55];
      return { tipo, i, p, sentado: true, acc: dy < 5 ? [[dx - 0.45, p[1]], [dx - 0.45, CORREDOR]] : [[p[0], CORREDOR]] }; }
    if (tipo === "mural") { const p = MURAL[i]; return { tipo, i, p, acc: K.vaoM ? [[p[0], FUNDO], [K.vaoM, FUNDO], [K.vaoM, CORREDOR]] : [[p[0], CORREDOR]] }; }
    if (tipo === "janela") { const p = JANELA[i]; return { tipo, i, p, acc: [[p[0], FUNDO], [K.vaoJ, FUNDO], [K.vaoJ, CORREDOR]] }; }
    if (tipo === "cafe") { const p = CAFE[i]; return { tipo, i, p, acc: [[p[0], FUNDO], [K.vaoC, FUNDO], [K.vaoC, CORREDOR]] }; }
    if (tipo === "reuniao") { const r = REUNIAO[i]; return { tipo, i, p: r.p, acc: r.acc }; }
    return PORTA;
  }
  function escolher(tipo, a, evitar) {
    if (tipo === "mesa") return a.mesa;
    const n = LISTA[tipo].length, livres = [];
    for (let i = 0; i < n; i++) { if (i === evitar) continue; if (!TODOS().some((b) => b !== a && b.ativo && b.alvo && b.alvo.tipo === tipo && b.alvo.i === i)) livres.push(i); }
    return livres.length ? livres[Math.floor(Math.random() * livres.length)] : Math.floor(Math.random() * n);
  }

  // ---------------- bonequinho ----------------
  let nf = 0;
  // ================= STUDIO: pessoas (a Lê e a dona do studio), decoração e vagas =================
  let DONA = null;
  let VIS = null; // quem está de visita na sala
  const TODOS = () => (DONA ? AG.concat(DONA, VIS || []) : AG);
  let espiando = false;
  const semMesa = (a) => a.visita || a.guia || a.dona && (!JOGO.E.mesaDona || !MESAS[a.mesa]);
  const emCasa = (a) => !a.visita && !a.dona && !a.guia && a.ativo && !MESAS[a.mesa];
  const temMesa = (i) => !!MESAS[i] && (espiando || TODOS().some((a) => a.mesa === i && a.ativo && !semMesa(a)));
  function criarDona() {
    const d = JOGO.E.dona;
    DONA = { id: "dona", dona: true, nome: JOGO.E.nome || "Você", papel: "Dona do studio", cor: d.cor, tipo: d.tipo, cab: d.cab, roupa: d.roupa, pano: d.pano, olho: d.olho, brinco: d.brinco, sardas: d.sardas, visual: JOGO.E.roupa, ativo: true, mesa: 7, path: [], fila: null, ativ: "pc", badge: 0, volta: 0, fala: null };
  }
  // a mesa da chefe: maior, de madeira, com tapete próprio e poltrona
  const MADEIRA = ["#B98558", "#A5734A", "#8F623E"];
  function cadeiraChefe() { const [x, y] = MESAS[7]; return cil(x + 1.05, y - 0.62, 0, 0.3, 0.06, "#C9A64A") + cil(x + 1.05, y - 0.62, 0.06, 0.06, 0.3, "#C9A64A") + macio(x + 0.66, y - 1.05, 0.42, 0.78, 0.14, 1.0, "#D98A94", 9) + macio(x + 0.66, y - 0.88, 0.36, 0.78, 0.54, 0.12, "#D98A94", 8); }
  function mesaChefe() {
    const [x, y] = MESAS[7], nome = (JOGO.E.nome || "Você").toUpperCase().slice(0, 12); let s = bloco3(x, y, 0, 0.5, 0.95, 0.84, MADEIRA) + bloco3(x + 1.6, y, 0, 0.5, 0.95, 0.84, MADEIRA) + bloco3(x + 0.5, y + 0.82, 0.16, 1.1, 0.05, 0.68, MADEIRA);
    s += planoY(x + 0.55, y + 0.88, 0.74, '<rect width="' + S + '" height="' + 0.42 * S + '" rx="2" fill="#F4D77E" stroke="#C9A64A" stroke-width=".8"/><text x="' + 0.5 * S + '" y="' + 0.2 * S + '" text-anchor="middle" font-family="Poppins" font-weight="700" font-size="6" fill="#5a4310">' + esc(((DONA && DONA.nome) || nome).toUpperCase().slice(0, 12)) + '</text><text x="' + 0.5 * S + '" y="' + 0.35 * S + '" text-anchor="middle" font-family="Mulish" font-weight="700" font-size="4" fill="#7A5644">CRIADORA UGC</text>');
    s += bloco3(x - 0.06, y - 0.04, 0.84, 2.22, 1.04, 0.08, ["#CB9767", "#A5734A", "#8F623E"]); const t = P(x + 1.05, y + 0.45, 1.25);
    s += '<ellipse data-brilho="7" cx="' + t[0] + '" cy="' + (t[1] - 2) + '" rx="19" ry="9" fill="#EAF4FF" opacity="0" style="transition:opacity .6s"/>' + bloco3(x + 0.75, y + 0.2, 0.92, 0.6, 0.42, 0.03, ["#E1E2E5", "#CFD0D4", "#C4C5CA"]) + bloco3(x + 0.75, y + 0.6, 0.95, 0.6, 0.035, 0.4, ["#F4F4F5", "#E3E4E7", "#D7D8DC"]);
    const f = P(x + 1.82, y + 0.45, 0.92); s += '<path d="M' + (f[0] - 5) + " " + (f[1] - 9) + "h10l-2 10h-6z" + '" fill="#A9CBEB"/>' + [[-6, -15, "#E4A2A8"], [0, -19, "#F4C84E"], [6, -15, "#E4A2A8"]].map((q) => '<path d="M' + f[0] + " " + (f[1] - 8) + "L" + (f[0] + q[0]) + " " + (f[1] + q[1]) + '" stroke="#7FA85E" stroke-width="1.4"/><circle cx="' + (f[0] + q[0]) + '" cy="' + (f[1] + q[1]) + '" r="3.6" fill="' + q[2] + '"/>').join("");
    return s + bloco3(x + 0.2, y + 0.4, 0.92, 0.15, 0.15, 0.17, ["#fff", "#EDEEF0", "#E2E3E6"]);
  }
  const tapeteChefe = () => { const m = MESAS[7]; if (!m || !(espiando || JOGO.E.mesaDona)) return ""; const [x, y] = m, q = (g, c) => poly([P(x - g, y - 1.35 - g), P(x + 2.1 + g, y - 1.35 - g), P(x + 2.1 + g, y + 1.25 + g), P(x - g, y + 1.25 + g)], c, ""); return q(0.3, "#E9BFC3") + q(0.18, "#FBF1EE") + q(0.1, "#F3D3D6"); };
  // decoração comprada na lojinha: o lugar de cada coisa depende do tamanho da sala (K.onde)
  const DECOR = {
    sofa: { d: 1.9, svg: (x, y) => { const c = "#A9C3DF", b = "#BFD4EA"; return bloco3(x + 0.1, y + 0.1, 0, 2.4, 0.85, 0.12, faces("#8F623E")) + macio(x, y, 0.12, 2.6, 0.26, 0.82, c, 9) + macio(x, y + 0.26, 0.12, 0.24, 0.78, 0.46, c, 8) + macio(x + 0.3, y + 0.32, 0.2, 0.96, 0.7, 0.2, b, 8) + macio(x + 1.34, y + 0.32, 0.2, 0.96, 0.7, 0.2, b, 8) + macio(x + 0.4, y + 0.34, 0.42, 0.42, 0.12, 0.34, "#E9A9A4", 7) + macio(x + 1.86, y + 0.34, 0.42, 0.4, 0.12, 0.34, "#F4D77E", 7) + macio(x + 2.36, y + 0.26, 0.12, 0.24, 0.78, 0.46, c, 8); } },
    ring: { d: 0, svg: (x, y) => { const a = P(x, y), b = P(x, y, 1.9); return '<path d="M' + a[0] + " " + a[1] + "V" + (b[1] + 14) + "M" + (a[0] - 11) + " " + (a[1] + 4) + "L" + a[0] + " " + (a[1] - 9) + "L" + (a[0] + 11) + " " + (a[1] + 4) + '" stroke="#3A3A3A" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="' + b[0] + '" cy="' + b[1] + '" r="14" fill="#FFF6D6" stroke="#fff" stroke-width="6"/><circle cx="' + b[0] + '" cy="' + b[1] + '" r="17.3" fill="none" stroke="#D8CDBF"/><rect x="' + (b[0] - 4) + '" y="' + (b[1] - 7) + '" width="8" height="14" rx="2" fill="#3A3A3A"/>'; } },
    luminaria: { d: 0, svg: (x, y) => { const a = P(x, y), b = P(x, y, 1.55); return sombraR(x, y, 0.32) + '<path d="M' + b[0] + " " + b[1] + "L" + (a[0] - 12) + " " + (a[1] + 2) + "M" + b[0] + " " + b[1] + "L" + (a[0] + 12) + " " + (a[1] + 2) + "M" + b[0] + " " + b[1] + "L" + (a[0] + 1) + " " + (a[1] - 7) + '" stroke="#8F623E" stroke-width="3" stroke-linecap="round"/><circle cx="' + b[0] + '" cy="' + (b[1] - 6) + '" r="46" fill="url(#j3l)"/>' + cil(x, y, 1.6, 0.27, 0.46, "#FFE9B0", 0.36); } },
    estante: { d: 0.9, svg: (x, y) => { let s = bloco3(x, y, 0, 0.5, 1.7, 2.0, faces("#D2B08E")); [0.15, 0.78, 1.4].forEach((z, k) => { const q = (a, w, h, c) => { s += poly([P(x + 0.5, y + a, z), P(x + 0.5, y + a + w, z), P(x + 0.5, y + a + w, z + h), P(x + 0.5, y + a, z + h)], c); }; q(0.1, 1.5, 0.5, "#8A6A4E"); [["#E4A2A8", "#F4C84E", "#A9CBEB"], ["#B9D39A", "#fff", "#E4A2A8"], ["#A9CBEB", "#B9B3E6", "#F4C84E"]][k].forEach((c, i) => q(0.2 + i * 0.47, 0.3, 0.36 - (i % 2) * 0.08, c)); }); return s; } },
    gato: { d: 0, svg: (x, y) => { const p = P(x, y); return '<g transform="translate(' + p[0] + " " + p[1] + ')"><title>O gato do escritório</title><ellipse cx="0" cy="1" rx="20" ry="6" fill="#14110D" opacity=".08"/><path d="M15 -4q12 -2 9 -13" stroke="#D98F4E" stroke-width="4.6" fill="none" stroke-linecap="round"/><ellipse cx="3" cy="-8" rx="16" ry="9.5" fill="#EDA864"/><path d="M4 -17q2 5 0 9M10 -16q2 4 0 8" stroke="#D98F4E" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M-19 -19l1.5 -9 6 5zM-3 -19l-1.5 -9 -6 5z" fill="#EDA864"/><circle cx="-11" cy="-16" r="8.8" fill="#EDA864"/><path d="M-16.5 -16q2 2 4 0M-9.5 -16q2 2 4 0" stroke="#2a1d17" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M-12 -12.6h2.2l-1.1 1.4z" fill="#C9707A"/></g>'; } },
  };
  const vidro = (a, b, h) => poly([P(...a, 0), P(...b, 0), P(...b, h), P(...a, h)], "#CFE4F7", 'opacity=".22"') + poly([P(...a, 0), P(...b, 0), P(...b, h), P(...a, h)], "url(#j3v)", "") + '<line x1="' + P(...a, h)[0] + '" y1="' + P(...a, h)[1] + '" x2="' + P(...b, h)[0] + '" y2="' + P(...b, h)[1] + '" stroke="#6E6660" stroke-width="2.4" stroke-linecap="round"/>';
  // chão e parede que só existem nos espaços maiores
  function pisoExtra(T) {
    let s = tapeteChefe();
    if (K.n > 4) {
      const c = "#EFBCC3"; s += poly([P(14.3, 0), P(W, 0), P(W, 10), P(14.3, 10)], "#D9D3CC", "") + poly([P(14.3, 0), P(W, 0), P(W, 10), P(14.3, 10)], "url(#j3t)", "");
      // fundo infinito: a parede desce em curva até o chão
      s += planoY(15.2, 0, 3.75, '<rect x="4" y="4" width="' + 3.1 * S + '" height="' + 3.7 * S + '" fill="#2A1B10" opacity=".1"/><rect width="' + 3.1 * S + '" height="' + 3.75 * S + '" fill="' + c + '"/><rect width="' + 3.1 * S + '" height="' + 3.75 * S + '" fill="url(#j3d)"/>') + poly([P(15.2, 0), P(18.3, 0), P(18.3, 3.2), P(15.2, 3.2)], tom(c, 0.16), "");
      for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, q = (k) => [0.7 * (1 - Math.cos((k * Math.PI) / 2)), 0.7 * (1 - Math.sin((k * Math.PI) / 2))], A = q(a), B = q(b); s += poly([P(15.2, A[0], A[1]), P(18.3, A[0], A[1]), P(18.3, B[0], B[1]), P(15.2, B[0], B[1])], tom(c, 0.03 + b * 0.13), 'stroke="' + tom(c, 0.03 + b * 0.13) + '"'); }
      s += bloco3(15.1, 0, 3.75, 3.3, 0.16, 0.14, ["#4A4644", "#3A3634", "#2F2B2A"]) + [[14.9, 2.2], [18.55, 2.9], [16.7, 4.3]].map(([x, y]) => sombraR(x, y, 0.32)).join("") + sombra(16.3, 1.2, 0.9, 0.9) + sombra(15.95, 7.6, 2.3, 0.35);
    }
    if (K.n > 5) s += tabuas(0, 10, W, D, "#C99A6C", 0.4) + poly([P(0, 10), P(W, 10), P(W, 10.18), P(0, 10.18)], "#EFE7DC", "") + sombra(3.4, 11.2, 0.95, 2) + sombra(5, 11.2, 0.95, 2) + sombraR(10.6, 12, 1.5);
    return s;
  }
  function moveisExtra(T) {
    const L = [], pf = K.n === 1 ? null : [W - 0.6, DP - 0.6];
    if (pf) L.push({ d: pf[0] + pf[1] + 0.2, svg: planta(pf[0], pf[1], K.n > 3 ? 1.1 : 0.9) });
    if (K.n === 1) { const cx = faces("#D8B48A"); L.push({ d: 14.7, svg: bloco3(8.1, 5.4, 0, 0.95, 0.95, 0.7, cx) + bloco3(8.25, 5.5, 0.7, 0.7, 0.7, 0.5, faces("#E3C49F")) + planoY(8.25, 6.36, 0.55, '<text x="0" y="8" font-family="Poppins" font-weight="700" font-size="8" fill="#7A5644">SONHOS</text>') }); }
    if (K.n > 4) {
      const luz = (x, y) => { const a = P(x, y), b = P(x, y, 2.5); return '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="44" fill="url(#j3l)"/><path d="M' + a[0] + " " + a[1] + "V" + b[1] + "M" + (a[0] - 10) + " " + (a[1] + 4) + "L" + a[0] + " " + (a[1] - 8) + "L" + (a[0] + 10) + " " + (a[1] + 4) + '" stroke="#3A3A3A" stroke-width="2.4" fill="none" stroke-linecap="round"/><rect x="' + (b[0] - 17) + '" y="' + (b[1] - 15) + '" width="34" height="30" rx="4" fill="#FFF8E4" stroke="#3A3A3A" stroke-width="3"/>'; };
      L.push({ d: 14.9 + 2.2, svg: luz(14.9, 2.2) }, { d: 18.5 + 2.9, svg: luz(18.55, 2.9) });
      L.push({ d: 18.6, svg: bloco3(16.3, 1.2, 0, 0.9, 0.9, 0.75, faces("#FFFFFF")) + bloco3(16.6, 1.5, 0.75, 0.28, 0.28, 0.5, faces("#7FA6CC")) + bloco3(16.66, 1.56, 1.25, 0.16, 0.16, 0.13, faces("#3A3A3A")) });
      const a = P(16.7, 4.3), b = P(16.7, 4.3, 1.55); L.push({ d: 21, svg: '<path d="M' + a[0] + " " + (a[1] - 8) + "V" + b[1] + "M" + (a[0] - 12) + " " + (a[1] + 4) + "L" + a[0] + " " + (a[1] - 14) + "L" + (a[0] + 12) + " " + (a[1] + 4) + '" stroke="#3A3A3A" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="' + (b[0] - 13) + '" y="' + (b[1] - 16) + '" width="26" height="18" rx="4" fill="#2F2F31"/><circle cx="' + (b[0] - 1) + '" cy="' + (b[1] - 7) + '" r="5" fill="#7FA6CC"/><circle cx="' + (b[0] + 9) + '" cy="' + (b[1] - 12) + '" r="1.8" fill="#C4453C"/>' });
      // arara de figurinos
      const r1 = P(16, 7.8), r2 = P(18.2, 7.8), r3 = P(16, 7.8, 1.9), r4 = P(18.2, 7.8, 1.9); let ar = '<path d="M' + r1 + "L" + r3 + "L" + r4 + "L" + r2 + '" stroke="#3A3A3A" stroke-width="2.6" fill="none" stroke-linejoin="round"/>';
      ["#E4A2A8", "#A9CBEB", "#F4C84E", "#B9D39A", "#B9B3E6"].forEach((c, i) => { const x = 16.25 + i * 0.37; ar += poly([P(x, 7.8, 1.85), P(x + 0.27, 7.8, 1.85), P(x + 0.3, 7.8, 0.75), P(x - 0.04, 7.8, 0.75)], c); }); L.push({ d: 25, svg: ar });
      L.push({ d: 14.3 + 1.7, svg: vidro([14.3, 0], [14.3, 3.4], 2.6) });
    }
    if (K.n > 5) {
      const deita = (x) => bloco3(x, 11.2, 0.05, 0.95, 2.0, 0.14, faces("#8F623E")) + macio(x + 0.06, 11.35, 0.19, 0.83, 1.8, 0.12, "#FBF6EE", 7) + macio(x + 0.06, 11.2, 0.24, 0.83, 0.2, 0.6, "#F4C84E", 8);
      L.push({ d: 16.3, svg: deita(3.4) }, { d: 17.9, svg: deita(5.0) });
      const p = P(10.6, 12, 0), q = P(10.6, 12, 2.9); L.push({ d: 22.8, svg: '<path d="M' + p + "L" + q + '" stroke="#fff" stroke-width="4"/>' + cil(10.6, 12, 0.68, 0.85, 0.08, "#FFFFFF") + '<path d="M' + (q[0] - 58) + " " + (q[1] + 22) + "Q" + q[0] + " " + (q[1] - 34) + " " + (q[0] + 58) + " " + (q[1] + 22) + "Q" + q[0] + " " + (q[1] + 44) + " " + (q[0] - 58) + " " + (q[1] + 22) + '" fill="#E4A2A8"/><path d="M' + (q[0] - 20) + " " + (q[1] + 32) + "Q" + (q[0] - 12) + " " + (q[1] - 6) + " " + q[0] + " " + (q[1] - 6) + "Q" + (q[0] + 12) + " " + (q[1] - 6) + " " + (q[0] + 20) + " " + (q[1] + 32) + '" fill="#F7E1E3"/>' });
      [[0.7, 11], [12.2, 12.6], [18.3, 11.2]].forEach(([x, y]) => L.push({ d: x + y, svg: planta(x, y, 1.1) }));
      // varal de luzinhas e guarda-corpo
      let v = ""; const N = 24, zz = (k) => 2.7 - Math.abs(Math.sin((k / N) * Math.PI * 4)) * 0.45, pt = (k) => P((k / N) * W, D, zz(k));
      [0, 12, 24].forEach((k) => { const a = P((k / N) * W, D), b = P((k / N) * W, D, 2.75); v += '<path d="M' + a + "L" + b + '" stroke="#8A5B43" stroke-width="3"/>'; });
      v += '<polyline points="' + pts(Array.from({ length: N + 1 }, (_, k) => [(k / N) * W, D, zz(k)]).map((q) => P(...q))) + '" fill="none" stroke="#6b5a4d" stroke-width="1.2"/>'; for (let k = 1; k < N; k++) { const c = pt(k); v += '<circle cx="' + c[0] + '" cy="' + (c[1] + 4) + '" r="6.5" fill="#FFE9A3" opacity=".5"/><circle cx="' + c[0] + '" cy="' + (c[1] + 4) + '" r="3" fill="#F4C84E"/>'; }
      L.push({ d: 60, svg: vidro([W, 10], [W, D], 0.95) + vidro([0, D], [W, D], 0.95) + v });
    }
    return L;
  }
  // desenho de cada item da lojinha: o mesmo móvel que aparece na sala (a lojinha ajusta o enquadramento)
  const QUADRO = '<rect width="46" height="56" rx="3" fill="#8A5B43"/><rect x="4" y="4" width="38" height="48" fill="#F8EFC2"/><circle cx="23" cy="22" r="10" fill="#E4A2A8"/><path d="M4 52V38q11-11 20-3t18-5v22z" fill="#7FA6CC"/>';
  const NEON = '<rect x="-4" y="-5" width="86" height="25" rx="8" fill="#3A3A3A"/><text x="39" y="13" text-anchor="middle" font-family="Poppins" font-weight="700" font-size="14" fill="#FFB9C6" stroke="#FF8FA6" stroke-width=".5">no ar</text>';
  const TAPETE = (x, y, r) => poly(circ(x, y, r, 0, 36), "#EBC3C3") + poly(circ(x, y, r * 0.76, 0, 36), "#F8E4E3");
  function peca(id) {
    if (id === "planta") return planta(1, 0, 0.95, 1) + planta(0, 1, 0.8, 2);
    if (id === "quadro") return QUADRO;
    if (id === "neon") return NEON;
    if (id === "tapete") return TAPETE(0, 0, 1.2);
    if (DECOR[id]) return DECOR[id].svg(0, 0);
    if (id === "cores") return [["#E4A2A8", 0, 44], ["#F4C84E", 24, 58], ["#A9CBEB", 48, 38], ["#B9D39A", 72, 50]].map(([c, x, h]) => '<path d="M' + x + " 14h22v" + h + 'a11 11 0 0 1 -22 0z" fill="' + c + '"/>').join("") + '<g transform="translate(20 -8)"><rect width="62" height="22" rx="8" fill="#F6F1EA" stroke="#D8CDBF"/><path d="M62 11h9v18H34v9" fill="none" stroke="#6E6660" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><rect x="28" y="38" width="12" height="30" rx="5" fill="#B98A5C"/></g>';
    if (id.startsWith("tema-")) {
      const E = JOGO.E, antes = E.sala, T = TEMAS[id.slice(5)]; E.sala = 1; espiando = true; medir(1);
      try { return fixo(T) + estaticos(T).sort((a, b) => a.d - b.d).map((q) => q.svg).join(""); } finally { E.sala = antes; espiando = false; medir(antes); }
    }
    return "";
  }
  function parede(T) {
    const n = JOGO.E.studio || "Meu Studio", E = JOGO.E;
    let s = planoX(0, 4.55, 3.8, '<rect width="' + 2.5 * S + '" height="38" rx="6" fill="#3A3A3A"/><text x="' + 1.25 * S + '" y="23" text-anchor="middle" font-family="Poppins" font-weight="700" font-size="11" fill="#fff" ' + (n.length > 11 ? 'textLength="' + 2.1 * S + '" lengthAdjust="spacingAndGlyphs"' : "") + ">" + esc(n) + "</text>");
    if (JOGO.tem("quadro")) s += planoX(0, 1.95, 3.9, QUADRO);
    if (G && passosJornada().length && (G.trilha.luma || 0) >= passosJornada().length) s += planoX(0, 4.0, 2.55, '<rect width="42" height="30" rx="3" fill="#F4C84E" stroke="#C9A64A"/><g text-anchor="middle" font-family="Poppins" font-weight="700" font-size="6.5" fill="#5a4310"><text x="21" y="13">1º INFO</text><text x="21" y="22">LANÇADO</text></g>');
    if (JOGO.tem("tapete")) { const [x, y, r] = K.onde.tapete; s += TAPETE(x, y, r); }
    if (JOGO.tem("neon")) s += planoY(K.n > 4 ? 15.4 : 10.4, 0, 4.42, NEON);
    return s;
  }
  function boneco(a) { return GENTE.corpo(Object.assign({ cg: G && !a.dona && !a.visita && !a.guia ? cargoAg(a.id) : 1 }, a)); }
  // Upgrades de skin por cima do bonequinho
  const altura = () => -84;
  const mini = (a, vb) => '<svg viewBox="' + (vb || "-40 -100 80 106") + '" xmlns="' + NS + '">' + boneco(a, "-m" + nf++) + "</svg>";
  function sinal(a) {
    if (!a.ativo || a.path.length) return "";
    const y = altura(a) - 6; let s = "";
    if (a.ativ === "dormindo") s += '<g font-family="Mulish" font-weight="800" fill="#9a8b80"><text class="esc-zz" x="14" y="' + (y + 8) + '" font-size="15">z</text><text class="esc-zz" style="animation-delay:1.2s" x="22" y="' + y + '" font-size="11">z</text></g>';
    if (a.ativ === "pensando") s += '<g><rect x="4" y="' + (y - 6) + '" width="34" height="17" rx="8.5" fill="#fff" stroke="rgba(20,17,13,.12)"/><g fill="#7FA6CC"><circle class="esc-ponto" cx="13" cy="' + (y + 2.5) + '" r="2.3"/><circle class="esc-ponto" cx="21" cy="' + (y + 2.5) + '" r="2.3"/><circle class="esc-ponto" cx="29" cy="' + (y + 2.5) + '" r="2.3"/></g></g>';
    if (a.ativ === "cafe") {
      if (a.fala) { const w = a.fala.length * 6.1 + 18;
        s += '<g class="esc-fala"><rect x="2" y="' + (y - 10) + '" width="' + w + '" height="22" rx="11" fill="#fff" stroke="rgba(20,17,13,.14)"/><path d="M10 ' + (y + 11) + ' l-4 7 l10 -7z" fill="#fff" stroke="rgba(20,17,13,.14)"/><rect x="8" y="' + (y + 9) + '" width="10" height="3" fill="#fff"/><text x="' + (2 + w / 2) + '" y="' + (y + 5) + '" text-anchor="middle" font-size="11" font-weight="600" fill="#14110D" font-family="Mulish">' + esc(a.fala) + "</text></g>";
      } else s += '<g transform="translate(20 ' + (y + 4) + ')"><path class="esc-vapor" d="M2 -4 q3 -4 0 -8 M7 -4 q3 -4 0 -8" stroke="#B7B2AA" stroke-width="1.6" fill="none" stroke-linecap="round"/><rect x="-1" y="-2" width="12" height="10" rx="2" fill="#fff" stroke="#B7B2AA" stroke-width="1.4"/></g>';
    }
    if (a.guia && !a.badge && !(a.ativ === "cafe" && a.fala)) s += '<g class="esc-pulso"><path d="M22 ' + (y - 15) + " l11 13 l-11 13 l-11 -13 z" + '" fill="#F4C84E" stroke="#C9A64A" stroke-width="1.2"/><text x="22" y="' + (y + 2.5) + '" text-anchor="middle" font-size="13" font-weight="800" fill="#5a4310" font-family="Mulish">!</text></g>';
    if (a.festa) s += '<g class="esc-xp-sobe"><text x="0" y="' + (y - 14) + '" text-anchor="middle" font-size="15" font-weight="800" fill="#2D7A4F" font-family="Mulish" stroke="#fff" stroke-width="3" paint-order="stroke">+' + a.festa + ' XP</text></g>';
    if (a.badge && !(a.ativ === "cafe" && a.fala)) s += '<g class="esc-pulso"><circle cx="22" cy="' + (y - 2) + '" r="10" fill="#C4453C"/><text x="22" y="' + (y + 2.2) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#fff" font-family="Mulish">' + a.badge + "</text></g>";
    return s;
  }

  // ---------------- sala ----------------
  let svg = null, itens = [], ordemAtual = "";
  // ================= SALA EM 3D: luz da janela, sombra macia, madeira e cantos arredondados =================
  const LUZ = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<linearGradient id="j3s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".4" stop-color="#2A1B10" stop-opacity="0"/><stop offset="1" stop-color="#2A1B10" stop-opacity=".16"/></linearGradient>' +
    '<linearGradient id="j3t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
    '<linearGradient id="j3c" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#2A1B10" stop-opacity="0"/><stop offset="1" stop-color="#2A1B10" stop-opacity=".26"/></linearGradient>' +
    '<linearGradient id="j3e" x1="0" x2="1"><stop offset="0" stop-color="#2A1B10" stop-opacity="0"/><stop offset=".7" stop-color="#2A1B10" stop-opacity=".02"/><stop offset="1" stop-color="#2A1B10" stop-opacity=".12"/></linearGradient>' +
    '<linearGradient id="j3d" x1="0" x2="1"><stop offset="0" stop-color="#2A1B10" stop-opacity=".1"/><stop offset=".25" stop-color="#2A1B10" stop-opacity="0"/><stop offset="1" stop-color="#2A1B10" stop-opacity=".03"/></linearGradient>' +
    '<linearGradient id="j3b" x1="0" y1="0" x2="0" y2="1"><stop offset=".72" stop-color="#2A1B10" stop-opacity="0"/><stop offset="1" stop-color="#2A1B10" stop-opacity=".09"/></linearGradient>' +
    '<linearGradient id="j3a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#BFDDF4"/><stop offset="1" stop-color="#F4F8F6"/></linearGradient>' +
    '<linearGradient id="j3n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1F2A47"/><stop offset="1" stop-color="#4A5478"/></linearGradient>' +
    '<linearGradient id="j3v" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity=".22"/></linearGradient>' +
    '<radialGradient id="j3l"><stop offset="0" stop-color="#FFF0C2" stop-opacity=".85"/><stop offset="1" stop-color="#FFF0C2" stop-opacity="0"/></radialGradient>' +
    [["1", "#A9C97E", "#5F8B4C"], ["2", "#86B068", "#43703F"], ["3", "#6C9A5B", "#2F5A38"]].map(([k, a, b]) => '<linearGradient id="j3f' + k + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>').join("") + "</defs></svg>";
  document.body.insertAdjacentHTML("afterbegin", LUZ);
  const liso = (c, l = 0.7) => 'stroke="' + c + '" stroke-width="' + l + '" stroke-linejoin="round"';
  function bloco3(x, y, z, w, d, h, [top, esq, dir], l) {
    const A = [P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], B = [P(x + w, y + d, z), P(x + w, y, z), P(x + w, y, z + h), P(x + w, y + d, z + h)], C3 = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)];
    return poly(A, esq, liso(esq, l)) + poly(B, dir, liso(dir, l)) + (h > 0.12 ? poly(A, "url(#j3s)", "") + poly(B, "url(#j3s)", "") : "") + poly(C3, top, liso(top, l)) + (w * d > 0.08 ? poly(C3, "url(#j3t)", "") : "") +
      (l > 1 ? "" : '<polyline points="' + pts([C3[3], C3[2], C3[1]]) + '" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".7"/>');
  }
  const macio = (x, y, z, w, d, h, c, r = 6) => bloco3(x, y, z, w, d, h, faces(c), r);
  // cilindro: vasos, banquinhos, tampos
  function cil(x, y, z, r, h, c, rb = r) {
    const a = P(x, y, z), b = P(x, y, z + h), R = r * S * 1.2247, Rb = rb * S * 1.2247, d = "M" + (a[0] - Rb) + " " + a[1] + "A" + Rb + " " + Rb * 0.577 + " 0 0 0 " + (a[0] + Rb) + " " + a[1] + "L" + (b[0] + R) + " " + b[1] + "H" + (b[0] - R) + "Z";
    return '<path d="' + d + '" fill="' + c + '"/><path d="' + d + '" fill="url(#j3c)"/><ellipse cx="' + b[0] + '" cy="' + b[1] + '" rx="' + R + '" ry="' + R * 0.577 + '" fill="' + tom(c, 0.25) + '"/>';
  }
  // sombra macia no chão, sem filtro pesado: camadas que se somam
  const sombra = (x, y, w, d, f = 1) => [18, 13, 9, 5, 2].map((g) => poly([P(x + 0.05, y + 0.1), P(x + w + 0.12, y + 0.1), P(x + w + 0.12, y + d + 0.32), P(x + 0.05, y + d + 0.32)], "#3B2616", 'stroke="#3B2616" stroke-width="' + g + '" stroke-linejoin="round" opacity="' + 0.032 * f + '"')).join("");
  const sombraR = (x, y, r) => [1.35, 1.15, 0.95].map((k) => poly(circ(x + 0.05, y + 0.12, r * k, 0, 24), "#3B2616", 'opacity=".06"')).join("");
  const MAD = "#D3A877", MADE = "#B98A5C";
  function tabuas(x0, y0, x1, y1, c, passo = 0.5) {
    let s = poly([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], c, "");
    for (let j = 0, y = y0; y < y1 - 0.01; y += passo, j++) {
      const f = Math.min(y1, y + passo); let x = x0, k = 0;
      while (x < x1 - 0.01) { const L = k ? 2.7 : [1.1, 2.3, 0.6, 1.8][j % 4], n = Math.min(x1, x + L), v = ((j * 7 + k * 5) % 9 - 4) / 90; s += poly([P(x, y), P(n, y), P(n, f), P(x, f)], tom(c, v), 'stroke="' + tom(c, -0.13) + '" stroke-width=".6"'); x = n; k++; }
    }
    return s;
  }
  function janelaSvg(T, noite) {
    const w = K.jl * S, h = 2.05 * S, n = Math.max(2, Math.round(K.jl / 1.1)), v = [];
    let s = '<rect x="-4" y="-4" width="' + (w + 8) + '" height="' + (h + 8) + '" rx="2" fill="#fff"/><rect x="-4" y="-4" width="' + (w + 8) + '" height="' + (h + 8) + '" rx="2" fill="none" stroke="#2A1B10" stroke-opacity=".14"/><rect width="' + w + '" height="' + h + '" fill="url(#' + (noite ? "j3n" : "j3a") + ')"/>';
    for (let i = 0, x = 0; x < w; i++) { const l = [13, 9, 16, 11, 14, 8][i % 6], a = [30, 18, 38, 24, 44, 20][i % 6], q = Math.min(l, w - x); v.push('<rect x="' + x + '" y="' + (h - a) + '" width="' + q + '" height="' + a + '" fill="' + (noite ? ["#33406A", "#2B3659"] : ["#C3D3E0", "#D3DEE6"])[i % 2] + '"/>'); for (let yy = h - a + 4; yy < h - 6; yy += 6) v.push('<rect x="' + (x + 2) + '" y="' + yy + '" width="' + Math.max(0, q - 4) + '" height="2" fill="' + (noite ? "#F4D77E" : "#fff") + '" opacity="' + (noite ? 0.55 : 0.7) + '"/>'); x += l; }
    s += v.join("") + (noite ? '<circle cx="' + w * 0.78 + '" cy="14" r="6" fill="#F4E7B8"/>' : '<g fill="#fff" opacity=".9"><ellipse cx="' + w * 0.25 + '" cy="14" rx="11" ry="4"/><ellipse cx="' + w * 0.32 + '" cy="11" rx="7" ry="4.500"/></g>');
    for (let x = -4; x < w; x += 9) s += '<circle cx="' + Math.min(w - 6, Math.max(6, x + 6)) + '" cy="' + (h - 1) + '" r="' + (6 + (x % 2 ? 1 : 0)) + '" fill="' + (noite ? "#25403A" : x % 2 ? "#9CBF86" : "#86AD74") + '"/>';
    s = '<g>' + s + '</g><rect y="' + (h) + '" width="' + w + '" height="8" fill="#fff"/><rect width="' + w + '" height="' + h + '" fill="url(#j3v)" opacity=".6"/><path d="M0 0H' + w + 'V4H4V' + h + 'H0Z" fill="#2A1B10" opacity=".13"/>';
    for (let i = 1; i < n; i++) s += '<rect x="' + ((w * i) / n - 1.8) + '" width="3.600" height="' + h + '" fill="#fff"/><rect x="' + ((w * i) / n + 1.8) + '" width="1" height="' + h + '" fill="#2A1B10" opacity=".14"/>';
    return s + '<rect y="' + h * 0.36 + '" width="' + w + '" height="3" fill="#fff"/>';
  }
  function cortina(x, c) {
    const l = 0.34 * S, h = 3.75 * S; let s = '<rect width="' + l + '" height="' + h + '" rx="2" fill="' + c + '"/>';
    for (let i = 0; i < 3; i++) s += '<rect x="' + (l * (0.12 + i * 0.32)) + '" width="' + l * 0.12 + '" height="' + h + '" fill="#2A1B10" opacity=".09"/><rect x="' + (l * (0.26 + i * 0.32)) + '" width="' + l * 0.08 + '" height="' + h + '" fill="#fff" opacity=".35"/>';
    return planoY(x, 0.04, 4.12, s);
  }
  function fixo(T) {
    const par = T.parede, pis = T.piso, noite = escuro(par), esq = tom(par, -0.07), rod = noite ? "#4F515E" : "#FFFFFF"; let s = "";
    // sombra embaixo da sala e base
    s += [60, 52, 44, 36, 28, 20, 12, 5].map((g) => poly([P(0, 0.4, -0.45), P(W, 0.4, -0.45), P(W, D, -0.45), P(0, D, -0.45)], "#3B2616", 'stroke="#3B2616" stroke-width="' + g + '" stroke-linejoin="round" opacity=".016"')).join("");
    const base = noite ? "#3A3634" : "#EFE7DC";
    s += bloco3(-0.3, -0.3, -0.45, W + 0.3, D + 0.3, 0.45, [base, tom(base, -0.07), tom(base, -0.17)]);
    s += tabuas(0, 0, W, DP, pis);
    // paredes
    s += bloco3(-0.3, -0.3, 0, 0.3, DP + 0.3, H, [tom(par, 0.6), tom(par, -0.13), esq]) + bloco3(0, -0.3, 0, W, 0.3, H, [tom(par, 0.6), par, tom(par, -0.17)]);
    const lam = (L, inv) => { const n = Math.max(3, Math.round(L / 1.6)), l = (L * S) / n; let m = '<rect width="' + L * S + '" height="' + H * S + '" fill="url(#' + (inv ? "j3e" : "j3d") + ')"/><rect width="' + L * S + '" height="' + H * S + '" fill="url(#j3b)"/><rect y="' + 3.28 * S + '" width="' + L * S + '" height="2.600" fill="' + rod + '"/><rect y="' + (3.28 * S + 2.6) + '" width="' + L * S + '" height="1" fill="#2A1B10" opacity=".12"/>';
      for (let i = 0; i < n; i++) m += '<rect x="' + (i * l + 7) + '" y="' + (3.28 * S + 9) + '" width="' + (l - 14) + '" height="' + (1.32 * S - 23) + '" fill="none" stroke="#2A1B10" stroke-opacity=".1" stroke-width="1.200"/><path d="M' + (i * l + 8) + " " + (H * S - 13.5) + "h" + (l - 16) + "v-" + (1.32 * S - 25) + '" fill="none" stroke="#fff" stroke-opacity=".6"/>'; return m; };
    s += planoY(0, 0, H, lam(W)) + planoX(0, DP, H, lam(DP, true));
    s += bloco3(0, 0, 0, W, 0.06, 0.2, [rod, tom(rod, -0.04), tom(rod, -0.12)]) + bloco3(0, 0, 0, 0.06, DP, 0.2, [rod, tom(rod, -0.1), tom(rod, -0.08)]);
    // luz da janela no chão
    if (!noite) { const n = Math.max(2, Math.round(K.jl / 1.1)), l = K.jl / n, lz = Math.min(1.25, W - 0.1 - K.jx - K.jl); for (let i = 0; i < n; i++) [8, 0].forEach((g) => (s += poly([P(K.jx + i * l + lz * 0.3, 0.35), P(K.jx + (i + 1) * l + lz * 0.3 - 0.1, 0.35), P(K.jx + (i + 1) * l + lz - 0.1, 3.1), P(K.jx + i * l + lz, 3.1)], "#FFF4D6", 'opacity=".2" stroke="#FFF4D6" stroke-width="' + g + '" stroke-linejoin="round"'))); }
    s += pisoExtra(T);
    const at = ITENS.filter((i) => i.tipo === "atencao").length, ins = ITENS.filter((i) => i.tipo === "insight").length;
    let m = '<rect x="3" y="4" width="' + 4.6 * S + '" height="' + 2.4 * S + '" rx="4" fill="#2A1B10" opacity=".12"/><rect width="' + 4.6 * S + '" height="' + 2.4 * S + '" rx="4" fill="' + MAD + '"/><rect x="4" y="4" width="' + (4.6 * S - 8) + '" height="' + (2.4 * S - 8) + '" rx="2" fill="#FFFDF8"/><text x="11" y="17" font-family="Poppins" font-weight="600" font-size="7.500" letter-spacing=".6" fill="#14110D">MURAL DO ESCRITÓRIO</text>' +
      '<text x="11" y="28" font-size="5" font-weight="700" fill="#B53A32" font-family="Mulish">ATENÇÃO</text><text x="84" y="28" font-size="5" font-weight="700" fill="#4F7FAE" font-family="Mulish">INSIGHTS</text>';
    const papel = (x, y, c) => '<rect x="' + (x + 1) + '" y="' + (y + 1.5) + '" width="30" height="9" rx="1.500" fill="#2A1B10" opacity=".12"/><rect x="' + x + '" y="' + y + '" width="30" height="9" rx="1.500" fill="' + c + '"/><circle cx="' + (x + 15) + '" cy="' + (y + 1) + '" r="1.300" fill="#C4453C"/>';
    for (let k = 0; k < Math.min(at, 8); k++) m += papel(11 + (k % 2) * 34, 32 + Math.floor(k / 2) * 11.5, "#F5CDD1");
    for (let k = 0; k < Math.min(ins, 8); k++) m += papel(84 + (k % 2) * 34, 32 + Math.floor(k / 2) * 11.5, "#CFE2F4");
    s += parede(T);
    if (JOGO.tem("mural")) s += planoY(0.8, 0, 3.9, m, "esc-quadro-mural jg-obj");
    const cc = noite ? "#5B5D6B" : T.cortina || "#EAD9CB";
    s += planoY(K.jx, 0, 3.95, janelaSvg(T, noite)) + bloco3(K.jx - 0.12, 0, 1.75, K.jl + 0.24, 0.2, 0.07, faces("#FFFFFF")) + cortina(K.jx - 0.44, cc) + cortina(K.jx + K.jl + (K.n === 1 ? -0.06 : 0.1), cc) + planoY(K.jx - 0.5, 0.05, 4.18, '<rect width="' + (K.jl + 1) * S * (K.n === 1 ? 0.93 : 1) + '" height="2.600" rx="1.300" fill="' + MADE + '"/>');
    s += planoY(K.relogio, 0, K.relogioZ, '<circle cx="1.500" cy="2" r="12" fill="#2A1B10" opacity=".14"/><circle r="11.500" fill="' + MADE + '"/><circle r="9.300" fill="#FFFDF8"/><path d="M0 0V-6.500M0 0L4.500 2" stroke="#3A3A3A" stroke-width="1.700" stroke-linecap="round"/>');
    if (JOGO.tem("reuniao")) { let r = ""; for (let i = 0; i < 17; i++) r += '<rect x="' + (-7 + i * 6.35) + '" y="-9" width="5.600" height="' + 2.35 * S + '" fill="' + tom(MAD, i % 3 ? 0.04 : -0.05) + '"/>';
      s += planoX(0, 7.6, 3.4, '<rect x="-8" y="-10" width="' + (2.9 * S + 11) + '" height="' + (2.35 * S + 2) + '" fill="' + MADE + '"/>' + r + '<rect x="2" y="3" width="' + 2.9 * S + '" height="' + 1.6 * S + '" rx="3" fill="#2A1B10" opacity=".25"/><rect width="' + 2.9 * S + '" height="' + 1.6 * S + '" rx="3" fill="#26262A"/><text x="9" y="15" font-family="Poppins" font-weight="600" font-size="7" fill="#fff" letter-spacing=".4">REUNIÃO DE PAUTA</text><text x="9" y="25" font-family="Mulish" font-size="5.500" fill="#CFCAC2">toda segunda, 9h</text><rect x="9" y="33" width="40" height="3" rx="1.500" fill="#E4A2A8"/><rect x="9" y="39" width="58" height="3" rx="1.500" fill="#A9CBEB"/><rect x="9" y="45" width="30" height="3" rx="1.500" fill="#B9D39A"/><path d="M' + 1.7 * S + " 0H" + 2.5 * S + "L" + 1.7 * S + " " + 1.6 * S + "H" + 0.9 * S + 'Z" fill="#fff" opacity=".06"/>').replace("<g ", '<g class="jg-obj jg-obj-reuniao" '); }
    const pw = 1.4 * S, ph = 2.9 * S, pc = noite ? "#6B5445" : MAD;
    s += planoX(0, K.porta, 2.9, '<rect x="-5" y="-5" width="' + (pw + 10) + '" height="' + (ph + 5) + '" fill="' + rod + '"/><rect x="-5" y="-5" width="' + (pw + 10) + '" height="' + (ph + 5) + '" fill="none" stroke="#2A1B10" stroke-opacity=".12"/><rect width="' + pw + '" height="' + ph + '" fill="' + pc + '"/>' + [[6, 6, 1.25], [6, 1.45 * S + 4, 1.25]].map(([x, y, h]) => '<rect x="' + x + '" y="' + y + '" width="' + (pw - 12) + '" height="' + h * S + '" rx="1.500" fill="' + tom(pc, 0.12) + '" stroke="#2A1B10" stroke-opacity=".2"/>').join("") + '<circle cx="' + (pw - 6) + '" cy="' + 1.47 * S + '" r="2.600" fill="#3A3A3A"/>');
    if (JOGO.tem("reuniao")) s += poly(circ(2.6, 7.0, 1.98, 0, 36), tom(T.tapete, -0.1), "") + poly(circ(2.6, 7.0, 1.86, 0, 36), T.tapete, "") + poly(circ(2.6, 7.0, 1.7, 0, 36), "none", 'stroke="' + tom(T.tapete, -0.12) + '" stroke-dasharray="3 3"');
    // sombras dos móveis
    MESAS.forEach((q, i) => { if (temMesa(i)) s += sombra(q[0], q[1] - 0.1, i === 7 ? 2.1 : 1.5, 1); if (temMesa(i)) s += sombraR(q[0] + (i === 7 ? 1.05 : 0.75), q[1] - 0.75, 0.42); });
    if (JOGO.tem("reuniao")) s += sombraR(2.6, 7.0, 1.0) + BANCOS.map(([x, y]) => sombraR(x, y, 0.32)).join("");
    if (JOGO.tem("cafe")) s += sombra(K.cafe, 0.15, 1.75, 0.8);
    if (JOGO.tem("sofa") && K.onde.sofa) s += sombra(K.onde.sofa[0], K.onde.sofa[1], 2.6, 1.05);
    if (JOGO.tem("estante") && K.onde.estante) s += sombra(0, 0.95, 0.5, 1.7);
    return s;
  }
  const BANCOS = [[2.0, 5.75], [3.2, 5.75], [1.2, 7.0], [4.0, 7.0]];
  function cadeira3(x, y, c) {
    const a = P(x, y), b = P(x, y, 0.38), g = "#8E8A86"; let s = "";
    [[-9, -2], [9, -2], [-6, 5], [6, 5], [0, -5]].forEach(([p, q]) => (s += '<path d="M' + a[0] + " " + (a[1] - 4) + "L" + (a[0] + p) + " " + (a[1] + q) + '" stroke="' + g + '" stroke-width="2" stroke-linecap="round"/><circle cx="' + (a[0] + p) + '" cy="' + (a[1] + q + 1) + '" r="1.700" fill="#4A4644"/>'));
    return s + '<path d="M' + a + "L" + b + '" stroke="' + g + '" stroke-width="3"/>' + macio(x - 0.24, y - 0.34, 0.62, 0.48, 0.05, 0.52, c, 8) + macio(x - 0.25, y - 0.24, 0.38, 0.5, 0.48, 0.06, c, 7);
  }
  function mesa(i, T) {
    if (i === 7) return mesaChefe();
    if (i === 7) return mesaChefe();
    const [x, y] = MESAS[i], dono = TODOS().find((a) => a.mesa === i), on = dono && dono.ativo, perna = T.mesa === "#FFFFFF" ? MAD : T.mesa, fp = faces(perna);
    let s = bloco3(x + 0.04, y + 0.06, 0, 0.1, 0.78, 0.82, fp) + bloco3(x + 1.36, y + 0.06, 0, 0.1, 0.78, 0.82, fp) + bloco3(x + 0.14, y + 0.76, 0.27, 1.22, 0.05, 0.55, fp);
    s += planoY(x + 0.14, y + 0.815, 0.82, '<rect x="' + 0.2 * S + '" y="5" width="' + 0.82 * S + '" height="10" rx="2" fill="#FFFDF8"/><text x="' + 0.61 * S + '" y="12.500" text-anchor="middle" font-family="Poppins" font-weight="600" font-size="6.500" letter-spacing=".5" fill="' + (on ? "#14110D" : "#7A726A") + '">' + esc((dono ? dono.nome : "LIVRE").toUpperCase()) + "</text>");
    s += bloco3(x - 0.03, y - 0.02, 0.82, 1.56, 0.94, 0.07, faces(T.mesa), 2);
    const t = P(x + 0.75, y + 0.45, 1.25);
    s += '<ellipse data-brilho="' + i + '" cx="' + t[0] + '" cy="' + (t[1] - 2) + '" rx="19" ry="9" fill="#EAF4FF" opacity="0" style="transition:opacity .6s"/>';
    s += bloco3(x + 0.45, y + 0.2, 0.89, 0.6, 0.42, 0.03, ["#D9DADF", "#C4C5CB", "#B5B6BD"]);
    if (on) { s += bloco3(x + 0.45, y + 0.6, 0.92, 0.6, 0.035, 0.4, ["#ECEDF1", "#CFD1D8", "#B9BBC4"], 2); const c = P(x + 0.75, y + 0.635, 1.12); s += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="2.300" fill="#fff"/>'; }
    else s += bloco3(x + 0.45, y + 0.2, 0.92, 0.6, 0.42, 0.02, ["#ECEDF1", "#CFD1D8", "#B9BBC4"]);
    if (i % 2 === 0) { s += cil(x + 1.25, y + 0.36, 0.89, 0.1, 0.15, "#E8B7A4", 0.075) + folhas(P(x + 1.25, y + 0.36, 1.04), 0.3, 0); }
    else s += cil(x + 1.25, y + 0.38, 0.89, 0.075, 0.14, "#E4A2A8") + bloco3(x + 0.12, y + 0.35, 0.89, 0.26, 0.36, 0.05, faces("#F4C84E")) + bloco3(x + 0.14, y + 0.37, 0.94, 0.24, 0.32, 0.04, faces("#7FA6CC"));
    const g = dono && G ? G.ag[dono.id] : null;
    if (on && g) {
      if (g.visual && g.visual.mesa === "caneca") s += cil(x + 0.2, y + 0.38, 0.89, 0.08, 0.17, dono.cor);
      if (dono.assistente) { const n = Math.min(5, pendentes().length); for (let k = 0; k < n; k++) s += bloco3(x + 1.0 - (k % 2) * 0.03, y + 0.5, 0.89 + k * 0.035, 0.36, 0.3, 0.03, ["#FFFFFF", "#ECEDEF", "#E2E3E6"]); }
      if (G.ag && !dono.dona && funcDoMes() === dono && ga(dono.id).mes > 0) { const b = P(x + 0.3, y + 0.62, 0.89); s += cil(x + 0.3, y + 0.62, 0.89, 0.11, 0.05, "#8F623E") +
        '<g transform="translate(' + b[0] + " " + (b[1] - 3) + ')"><rect x="-1.200" y="-8" width="2.400" height="6" fill="#E0B53F"/><path d="M-6 -17 h12 q0 9 -6 9 q-6 0 -6 -9z" fill="#F4C84E" stroke="#C9A64A" stroke-width=".8"/><path d="M-6 -15 q-4 0 -3 3 q1 2 3.500 1.500 M6 -15 q4 0 3 3 q-1 2 -3.500 1.500" stroke="#C9A64A" stroke-width="1" fill="none"/></g>'; }
    }
    return s;
  }
  // folhagem: 0 ficus, 1 folha larga, 2 espada
  function folhas(b, k, tipo) {
    const f = (a, l, w, c, y0) => '<g transform="translate(0 ' + (y0 || 0) + ") rotate(" + a + ')"><path d="M0 0C' + w + " " + -l * 0.25 + " " + w + " " + -l * 0.75 + " 0 " + -l + "C" + -w + " " + -l * 0.75 + " " + -w + " " + -l * 0.25 + ' 0 0Z" fill="url(#j3f' + c + ')"/><path d="M0 0V' + -l * 0.86 + '" stroke="#fff" stroke-opacity=".3" stroke-width=".9"/></g>';
    const L = tipo === 2 ? [[-20, 44, 5, 3], [18, 46, 5, 3], [-9, 56, 6, 2], [10, 52, 6, 2], [-28, 30, 5, 2], [27, 32, 5, 1], [0, 48, 6, 1]]
      : tipo === 1 ? [[-78, 34, 13, 3, -6], [76, 34, 13, 3, -6], [-52, 42, 14, 3, -8], [50, 44, 14, 2, -8], [-24, 50, 14, 2, -8], [24, 52, 14, 3, -10], [0, 56, 14, 1, -10], [-40, 28, 11, 1, -4], [40, 28, 11, 1, -4]]
      : [[-70, 24, 9, 3, -14], [68, 25, 9, 3, -14], [-48, 26, 9, 3, -26], [50, 26, 9, 2, -27], [-82, 20, 8, 2, -30], [80, 20, 8, 3, -34], [-34, 27, 9, 2, -36], [36, 27, 9, 1, -38], [-12, 28, 9, 1, -40], [14, 28, 9, 2, -42], [-58, 20, 8, 1, -42], [58, 18, 8, 1, -44], [0, 22, 8, 1, -50]];
    return '<g transform="translate(' + b[0] + " " + b[1] + ") scale(" + k + ')">' + (tipo ? "" : '<path d="M0 0C-3 -16 2 -34 0 -52M0 -14L-10 -24M1 -24L11 -34" stroke="#7A5A3E" stroke-width="2.600" fill="none" stroke-linecap="round"/>') + L.map((q) => f(...q)).join("") + "</g>";
  }
  function planta(x, y, k = 1, tipo) {
    const t = tipo == null ? Math.round(x * 5 + y * 3) % 3 : tipo, z = 0.52 * k, v = ["#F6F1EA", "#D9A48C", "#EDE4D8"][t];
    return sombraR(x, y, 0.36 * k) + cil(x, y, 0, 0.27 * k, z, v, 0.2 * k) + '<ellipse cx="' + P(x, y, z)[0] + '" cy="' + P(x, y, z)[1] + '" rx="' + 0.22 * k * S * 1.22 + '" ry="' + 0.22 * k * S * 0.7 + '" fill="#6B4A33"/>' + folhas(P(x, y, z), 0.95 * k, t);
  }
  function estaticos(T) {
    const L = [];
    MESAS.forEach((m, i) => { if (!temMesa(i)) return; const cx = m[0] + (i === 7 ? 1.05 : 0.75); L.push({ d: cx + m[1] - 0.98, svg: i === 7 ? cadeiraChefe() : cadeira3(cx, m[1] - 0.68, T.cadeira) }, { d: cx + m[1] + 0.45, svg: mesa(i, T) }); });
    const tm = T.mesa === "#FFFFFF" ? MAD : T.mesa;
    if (JOGO.tem("reuniao")) {
      L.push({ d: 9.6, svg: cil(2.6, 7.0, 0, 0.42, 0.06, "#8E8A86") + cil(2.6, 7.0, 0.06, 0.13, 0.62, "#A8A39D") + cil(2.6, 7.0, 0.7, 1.05, 0.09, tm) + poly(circ(2.6, 7.0, 0.92, 0.79), "none", 'stroke="#fff" stroke-opacity=".35"') + bloco3(2.0, 7.05, 0.8, 0.34, 0.26, 0.02, faces("#FFFFFF")) + bloco3(2.95, 6.55, 0.8, 0.32, 0.26, 0.02, faces("#FFFFFF")) + cil(2.65, 6.95, 0.8, 0.1, 0.12, "#F6F1EA") + folhas(P(2.65, 6.95, 0.92), 0.32, 1) });
      BANCOS.forEach(([x, y]) => L.push({ d: x + y - 0.05, svg: cil(x, y, 0, 0.29, 0.34, MADE, 0.24) + cil(x, y, 0.34, 0.31, 0.1, T.cadeira) }));
      L.push({ d: 5.2, svg: bloco3(0.06, 5.15, 0.1, 0.42, 2.1, 0.46, faces(MAD)) + [5.2, 5.88, 6.56].map((y) => poly([P(0.485, y, 0.15), P(0.485, y + 0.62, 0.15), P(0.485, y + 0.62, 0.5), P(0.485, y, 0.5)], tom(MAD, 0.12), 'stroke="' + MADE + '" stroke-width=".7"')).join("") + cil(0.26, 6.9, 0.56, 0.12, 0.2, "#F6F1EA") + folhas(P(0.26, 6.9, 0.76), 0.36, 2) });
    }
    if (JOGO.tem("cafe")) {
      const c = K.cafe; let q = bloco3(c, 0.15, 0, 1.75, 0.8, 1.0, faces(tm)); [0.06, 0.62, 1.18].forEach((x) => (q += planoY(c + x, 0.955, 0.92, '<rect width="' + 0.5 * S + '" height="' + 0.8 * S + '" rx="1.500" fill="' + tom(tm, 0.14) + '" stroke="#2A1B10" stroke-opacity=".14"/><rect x="' + 0.2 * S + '" y="4" width="5" height="1.800" rx=".9" fill="#5B4636"/>')));
      q += bloco3(c - 0.05, 0.1, 1.0, 1.85, 0.9, 0.07, faces("#FFFFFF"), 1.6) + macio(c + 0.2, 0.3, 1.09, 0.5, 0.4, 0.5, "#4A4644", 3) + bloco3(c + 0.28, 0.72, 1.32, 0.34, 0.1, 0.12, faces("#C9C5C0")) + cil(c + 0.45, 0.8, 1.07, 0.07, 0.1, "#FFFFFF") + cil(c + 0.98, 0.6, 1.07, 0.08, 0.15, "#E4A2A8") + cil(c + 1.28, 0.55, 1.07, 0.08, 0.15, "#F4C84E") + cil(c + 1.55, 0.4, 1.07, 0.1, 0.26, "#E9DCCB");
      L.push({ d: 12.6, svg: bloco3(c + 0.05, 0, 2.3, 1.6, 0.28, 0.06, faces(MAD)) + [["#fff", 0.2], ["#A9CBEB", 0.45], ["#E4A2A8", 0.7]].map(([k, x]) => cil(c + x, 0.15, 2.36, 0.075, 0.16, k)).join("") + cil(c + 1.3, 0.15, 2.36, 0.11, 0.16, "#F6F1EA") + folhas(P(c + 1.3, 0.15, 2.52), 0.36, 1) }, { d: 13.6, svg: q });
    }
    L.push({ d: 1.2, svg: planta(0.6, 0.6, 1.05, 0) });
    if (JOGO.tem("planta")) { L.push({ d: 6.8, svg: planta(6.1, 0.45, 0.9, 2) }); L.push({ d: 3.9, svg: planta(0.55, JOGO.tem("reuniao") ? 4.55 : 5.0, 0.9, 1) }); }
    Object.keys(DECOR).forEach((k) => { const p = K.onde[k]; if (p && JOGO.tem(k)) L.push({ d: p[0] + p[1] + DECOR[k].d, svg: DECOR[k].svg(p[0], p[1]) }); });
    L.push(...moveisExtra(T));
    return L;
  }
  // Radar de pautas na parede: um pontinho vermelho pra cada pauta nova
  function radarSvg() {
    const w = 1.5 * S, h = 1.45 * S, cx = w / 2, cy = h / 2 + 3, r = 16, n = G ? pautasNovas().length : 0;
    const pos = [[-7, -6], [6, -9], [9, 4], [-4, 8], [-11, 2], [2, 2]];
    return '<rect width="' + w + '" height="' + h + '" rx="5" fill="#fff" stroke="#E2E3E6" stroke-width="1.5"/>' +
      '<text x="6" y="9" font-size="5" font-weight="700" font-family="Poppins" letter-spacing=".5" fill="#14110D">RADAR</text>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#EAF2F9" stroke="#A9CBEB"/><circle cx="' + cx + '" cy="' + cy + '" r="10.5" fill="none" stroke="#C9DDF0"/><circle cx="' + cx + '" cy="' + cy + '" r="5" fill="none" stroke="#C9DDF0"/>' +
      '<g><path d="M' + cx + " " + cy + " L" + (cx + r) + " " + cy + " A" + r + " " + r + " 0 0 0 " + (cx + r * 0.7071) + " " + (cy - r * 0.7071) + ' Z" fill="#7FA6CC" opacity=".4"/>' +
      '<animateTransform attributeName="transform" type="rotate" from="0 ' + cx + " " + cy + '" to="360 ' + cx + " " + cy + '" dur="3.2s" repeatCount="indefinite"/></g>' +
      pos.slice(0, n).map((p) => '<circle class="esc-ponto" cx="' + (cx + p[0]) + '" cy="' + (cy + p[1]) + '" r="1.9" fill="#C4453C"/>').join("");
  }
  const NOTE = ["#4A4A4D", "#3A3A3A", "#2F2F31"];
  const rotulos = () => "";
  function desenharSala(svgEl, T, comAgentes) {
    svgEl.setAttribute("viewBox", K.vb);
    svgEl.innerHTML = '<g class="esc-fixo">' + fixo(T) + '</g><g class="esc-cena"></g>' + (comAgentes ? '<g class="esc-rotulos">' + rotulos() + "</g>" : "");
    const cena = svgEl.querySelector(".esc-cena"), lista = [];
    estaticos(T).forEach((it, k) => { const g = document.createElementNS(NS, "g"); g.innerHTML = it.svg; g.dataset.k = "s" + k; cena.appendChild(g); lista.push({ d: () => it.d, el: g }); });
    return { cena, lista };
  }
  function montar() {
    const r = desenharSala(svg, TEMA, true);
    itens = r.lista; ordemAtual = "";
    TODOS().filter((a) => !a.guia).forEach((a) => {
      const g = document.createElementNS(NS, "g"); g.setAttribute("class", "esc-ag"); g.dataset.k = a.id;
      g.innerHTML = '<title></title><g class="esc-anda"><g class="esc-bob">' + boneco(a) + '</g></g><g class="esc-sinal"></g>';
      g.addEventListener("click", () => (a.visita ? JOGO.vizinhanca() : a.dona ? JOGO.espelho() : janelaPend(a))); r.cena.appendChild(g); a.el = g;
      itens.push({ d: () => a.x + a.y + 0.05, el: g });
      desenharSinal(a); posicionar(a);
    });
    ordenar(); luzes();
  }
  function posicionar(a) {
    if (!a.el) return;
    const [sx, sy] = P(a.x, a.y), lift = a.sentado && !a.path.length ? 11 : 0;
    a.el.setAttribute("transform", "translate(" + sx.toFixed(1) + " " + (sy - lift).toFixed(1) + ") scale(.72)");
    a.el.style.display = a.fora ? "none" : "";
    a.el.querySelector(".esc-anda").classList.toggle("esc-andando", a.path.length > 0);
  }
  function ordenar() {
    const arr = itens.slice().sort((m, n) => m.d() - n.d()), chave = arr.map((i) => i.el.dataset.k).join("|");
    if (chave === ordemAtual) return; ordemAtual = chave;
    const cena = svg.querySelector(".esc-cena"); arr.forEach((i) => cena.appendChild(i.el));
  }
  function desenharSinal(a) { if (a.el) { a.el.querySelector(".esc-sinal").innerHTML = sinal(a); a.el.querySelector("title").textContent = a.nome + " · " + faz(a); } }
  function luzes() { if (!svg) return; TODOS().forEach((a) => { const b = svg.querySelector('[data-brilho="' + a.mesa + '"]'); if (b) b.setAttribute("opacity", a.ativo && !a.fora && a.ativ === "pc" && !a.path.length && a.alvo && a.alvo.tipo === "mesa" ? 0.38 : 0); }); }

  // ---------------- movimento ----------------
  function colocar(a) {
    a.path = []; a.fila = null; a.saindo = false;
    if (!a.ativo || emCasa(a)) { a.fora = true; a.alvo = null; a.onde = PORTA; [a.x, a.y] = PORTA.p; return; }
    a.ativ = a.dormindo ? "dormindo" : "pc";
    const L = lugar("mesa", a.mesa, a);
    a.alvo = L; a.onde = L; [a.x, a.y] = L.p; a.sentado = !!L.sentado; a.fora = false;
  }
  function ir(a, ativ) {
    if (!a.ativo || a.fora) return;
    if (a.path.length) { a.fila = ativ; return; }
    const tipo = TIPO_DE[ativ], de = a.onde || PORTA;
    const L = lugar(tipo, escolher(tipo, a, de.tipo === tipo ? de.i : undefined), a);
    a.ativ = ativ; a.alvo = L; a.fala = null;
    if (de.tipo === tipo && tipo === "mesa") a.path = [];
    else if (de.tipo === tipo) a.path = [L.p];
    else a.path = [...de.acc, ...L.acc.slice().reverse(), L.p];
    a.sentado = false;
    if (!a.path.length) chegou(a); else mudou(a);
  }
  function sair(a) {
    if (a.fora) return;
    const de = a.onde || PORTA; a.alvo = PORTA; a.saindo = true; a.fila = null; a.fala = null;
    a.path = [...de.acc, ...PORTA.acc.slice().reverse(), PORTA.p]; a.sentado = false; mudou(a);
  }
  function entrar(a) { if (emCasa(a)) return; a.fora = false; a.saindo = false; a.onde = PORTA; [a.x, a.y] = PORTA.p; a.path = []; a.volta = 0; ir(a, a.dormindo ? "dormindo" : "pc"); }
  function chegou(a) {
    a.onde = a.alvo; a.sentado = !!(a.alvo && a.alvo.sentado);
    if (a.saindo) { a.saindo = false; a.fora = true; }
    mudou(a);
    if (a.fila) { const f = a.fila; a.fila = null; ir(a, f); }
  }
  const VEL = 2.0;
  let ult = performance.now();
  // rAF quando a aba está na frente; se o navegador segurar os quadros
  // (janela escondida), um relógio de reserva continua mexendo os agentes.
  function quadro(t) { passo(t); requestAnimationFrame(quadro); }
  setInterval(() => { const t = performance.now(); if (t - ult > 150) passo(t); }, 200);
  function passo(t) {
    const dt = Math.min(0.25, (t - ult) / 1000); ult = t;
    if (montado && !aba.hidden && !document.hidden) {
      let mexeu = false;
      TODOS().forEach((a) => {
        if (!a.path.length) return;
        let passo = VEL * dt;
        while (passo > 0 && a.path.length) {
          const [tx, ty] = a.path[0], dx = tx - a.x, dy = ty - a.y, dist = Math.hypot(dx, dy);
          if (dist <= passo) { a.x = tx; a.y = ty; a.path.shift(); passo -= dist; }
          else { a.x += (dx / dist) * passo; a.y += (dy / dist) * passo; passo = 0; }
        }
        if (!a.path.length) chegou(a);
        posicionar(a); mexeu = true;
      });
      if (mexeu) ordenar();
    }
  }

  // ---------------- rotina: muito PC, um pouco de café ----------------
  const livre = (a) => a.ativo && !a.fora && !a.path.length && !a.saindo;
  const sorteia = (l) => l[Math.floor(Math.random() * l.length)];
  function rotina() {
    if (!montado || aba.hidden || document.hidden) return;
    const agora = Date.now(), d = new Date();
    // segunda, 9h às 9h40: reunião de pauta
    if (JOGO.tem("reuniao") && d.getDay() === 1 && d.getHours() === 9 && d.getMinutes() < 40 && reuniaoAte < agora) {
      const fim = new Date(d); fim.setMinutes(40, 0, 0); chamarReuniao(fim.getTime() - agora); return;
    }
    // quem já passou o tempo fora volta pra mesa
    AG.forEach((a) => { if (livre(a) && a.volta && agora > a.volta) { a.volta = 0; ir(a, a.dormindo ? "dormindo" : "pc"); } });
    if (reuniaoAte > agora) return;
    const ativos = AG.filter((a) => a.ativo && !a.fora && !semMesa(a));
    const fora = ativos.filter((a) => a.ativ !== "pc" && a.ativ !== "dormindo").length;
    const naMesa = ativos.filter((a) => livre(a) && a.ativ === "pc" && !a.badge);
    if (fora >= 2 || !naMesa.length || Math.random() > 0.3) return;
    const r = Math.random();
    if (r < 0.5 && JOGO.tem("cafe") && naMesa.length >= 2 && !ativos.some((a) => a.ativ === "cafe")) {
      const um = sorteia(naMesa), dois = sorteia(naMesa.filter((a) => a !== um)), ate = agora + 16000 + Math.random() * 10000;
      [um, dois].forEach((a) => { a.volta = ate; ir(a, "cafe"); });
    } else if (r < 0.75 && JOGO.tem("mural")) { const a = sorteia(naMesa); a.volta = agora + 9000 + Math.random() * 6000; ir(a, "mural"); }
    else { const a = sorteia(naMesa); a.volta = agora + 9000 + Math.random() * 6000; ir(a, "pensando"); }
  }
  function papo() {
    if (!montado || aba.hidden) return;
    const noCafe = AG.filter((a) => a.ativo && !a.fora && a.ativ === "cafe" && !a.path.length);
    if (noCafe.length < 2) { noCafe.forEach((a) => { if (a.fala) { a.fala = null; desenharSinal(a); } }); return; }
    const falando = noCafe.find((a) => a.fala), prox = falando ? noCafe[(noCafe.indexOf(falando) + 1) % noCafe.length] : noCafe[0];
    noCafe.forEach((a) => { a.fala = null; });
    prox.fala = sorteia(FALAS);
    noCafe.forEach(desenharSinal);
  }
  function chamarReuniao(ms) {
    reuniaoAte = Date.now() + (ms || 25000);
    AG.filter((a) => a.ativo && !a.guia && !a.fora).forEach((a) => { a.volta = reuniaoAte; ir(a, "reuniao"); });
  }

  // ---------------- interface ----------------
  const ag = (id) => AG.find((a) => a.id === id);
  const fraseDe = (a) => (!a.ativo ? ATIV.fora : ATIV[a.ativ]);
  function faz(a) {
    if (a.saindo) return "saindo pela porta…";
    if (a.visita) return "de visita";
    if (emCasa(a)) return "trabalhando de casa, por enquanto";
    if (!a.ativo || a.fora) return "fora do escritório";
    if (a.guia && semMesa(a) && !a.path.length) return "te esperando pra conversar";
    if (a.path.length) return ATIV[a.ativ].frase;
    return ATIV[a.ativ].frase;
  }
  let tUi = null;
  function mudou(a) {
    desenharSinal(a); luzes();
    clearTimeout(tUi);
    tUi = setTimeout(() => { if (aberto) { if (abaDet === "agora") abrir(aberto, true); } else lado(); }, 60);
  }
  function soOqueTem() { [['[data-ferr=mural]', 'mural'], ['[data-ferr=reuniao]', 'reuniao'], ['#escFechamento', 'reuniao']].forEach(([s, k]) => box.querySelector(s).classList.toggle('jogo-fora', !JOGO.tem(k))); }
  function estrutura() {
    const ic = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>", bt = (attr, d, nome, k) => "<button " + attr + (k ? ' data-conta="' + k + '"' : "") + ">" + ic(d) + "<span>" + nome + "</span></button>";
    const sec = (k, html) => '<section class="hud-sec" data-sec="' + k + '" hidden>' + html + "</section>";
    box.innerHTML =
      '<div class="hud"><div class="hud-topo"><div class="jg-jogador" id="jgJogador"></div></div>' +
      '<div class="esc-sala"><svg id="escSala" viewBox="-318 -205 750 630" xmlns="' + NS + '"></svg><div class="jg-confete" id="jgConfete"></div>' +
      '<nav class="hud-col hud-esq" aria-label="O que fazer">' +
        bt('data-painel="hoje"', '<rect x="4" y="5" width="16" height="15" rx="3" fill="#F4C84E"/><path d="M4 9h16" stroke="#7A5644" stroke-width="1.6"/><path d="M8.5 14.5l2.3 2.3 4.7-4.8" stroke="#3A3A3A" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>', "Hoje", "hoje") +
        bt('data-painel="missoes"', '<path d="M4 19l5-6 4 3 7-9" stroke="#2D7A4F" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 6h6v6z" fill="#2D7A4F"/>', "Jornada", "missoes") +
        bt('data-painel="equipe"', '<circle cx="8" cy="9" r="3.6" fill="#B9B3E6"/><circle cx="16.5" cy="9.5" r="3" fill="#A9CBEB"/><path d="M2 20q0-6 6-6t6 6zM14 20q.3-3.5-1.6-5.3 1.5-.9 4.1-.9 5 0 5 6.200z" fill="#7C8FD6"/>', "Equipe", "equipe") +
        bt('class="hud-mais" data-mais', '<circle cx="5" cy="12" r="2.2" fill="#3A3A3A"/><circle cx="12" cy="12" r="2.2" fill="#3A3A3A"/><circle cx="19" cy="12" r="2.2" fill="#3A3A3A"/>', "Mais") +
      '</nav><nav class="hud-col hud-dir" aria-label="Meu escritório">' +
        bt('data-ferr="radar"', '<circle cx="12" cy="12" r="9" fill="#EAF2F9" stroke="#A9CBEB" stroke-width="1.5"/><path d="M12 12L20 9A9 9 0 0 0 16 4z" fill="#7FA6CC"/><circle cx="8" cy="14" r="1.6" fill="#C4453C"/>', "Radar", "radar") +
        bt("data-obras", '<path d="M4 20V10l8-6 8 6v10z" fill="#F4C84E"/><rect x="9.5" y="13" width="5" height="7" fill="#7A5644"/>', "Obras", "obras") +
        bt("data-loja", '<path d="M4 9h16l-1.2 11H5.200z" fill="#E4A2A8"/><path d="M8.5 11V7.500a3.5 3.5 0 0 1 7 0V11" stroke="#7A5644" stroke-width="1.8" fill="none" stroke-linecap="round"/>', "Lojinha") +
        bt('data-ferr="livro"', '<path d="M7 4h10v5a5 5 0 0 1-10 0z" fill="#F4C84E"/><path d="M7 6H4q0 5 4 5M17 6h3q0 5-4 5" stroke="#C9A64A" stroke-width="1.6" fill="none"/><path d="M12 14v3M8 20h8" stroke="#7A5644" stroke-width="2.2" stroke-linecap="round"/>', "Conquistas") +
        bt('data-ferr="mural"', '<rect x="3" y="4" width="18" height="16" rx="3" fill="#EAF2F9"/><path d="M7 16v-4M11 16V8M15 16v-6M19 16v-2" stroke="#3F6E99" stroke-width="2.2" stroke-linecap="round"/>', "Números") +
        bt('data-ferr="reuniao"', '<ellipse cx="12" cy="14" rx="9" ry="5" fill="#B9B3E6"/><circle cx="6" cy="8" r="2.4" fill="#E4A2A8"/><circle cx="12" cy="6.5" r="2.4" fill="#A9CBEB"/><circle cx="18" cy="8" r="2.4" fill="#B9D39A"/>', "Reunião") +
        bt('data-painel="ajustes"', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9" stroke="#7A5644" stroke-width="2.2" stroke-linecap="round"/><circle cx="15" cy="7" r="2.6" fill="#E4A2A8"/><circle cx="9" cy="17" r="2.6" fill="#A9CBEB"/>', "Ajustes") +
      "</nav>" +
      '<div class="hud-saude" id="hudSaude" role="group" aria-label="Saúde de cada área"></div>' +
      '<div class="hud-fora" id="hudFora" hidden></div><div class="hud-painel" id="hudPainel" role="dialog" aria-labelledby="hudTit" hidden><header><b id="hudTit"></b><button type="button" id="hudX" aria-label="Fechar">×</button></header><div class="hud-corpo">' +
        sec("hoje", '<div data-vivo></div><div id="escMuralCartao"><h3>Avisos da equipe <small id="escLido"></small></h3><div class="esc-mural" id="escMural"></div></div>') +
        sec("missoes", '<div class="hud-jorn" data-vivo></div>') +
        sec("equipe", '<div class="jg-saude" id="escNumeros"></div><div class="esc-lado" id="escLado"></div><div class="hud-cards"><h3>Todo mundo <small>clique em alguém pra ver a trilha, as metas e a carreira</small></h3><div class="esc-cards" id="escCards"></div></div>') +
        sec("ajustes", '<div class="hud-ajustes"><button class="esc-btn" id="escCores">Cores do escritório</button><button class="esc-btn" data-visual>Mudar o meu visual</button><button class="esc-btn" id="escFechamento">Reunião de segunda</button><button class="esc-btn" id="escAtualizar">Atualizar</button></div><h3>Mais</h3><div class="hud-ajustes"><button class="esc-btn" data-feedback>Guardar elogio de marca</button><button class="esc-btn" data-ferias>Entrar de férias</button></div>') +
      "</div></div>" +
      '<div class="jg-janela" id="jgJanela" hidden><div class="jg-jan-topo" id="jgJanTopo"><b id="jgJanTit"></b><button id="jgJanX" title="Fechar">×</button></div><div class="jg-jan-corpo" id="jgJanCorpo"></div></div>' +
      '<div class="jg-livro-fundo" id="jgLivro" hidden></div></div>' +
      '<div class="hud-le" id="hudLe"></div></div>' +
      '<div class="jg-toast" id="jgToast" hidden></div>' +
      '<div class="esc-overlay" id="jgModalFech" hidden><div class="esc-modal" id="jgFech"></div></div>' +
      '<div class="esc-overlay" id="escModalCores" hidden><div class="esc-modal"><h3>Cores do escritório</h3><div class="esc-sub">Escolhe um tema pronto ou pinta cada parte do seu jeito.</div>' +
      '<div class="esc-temas" id="escTemas"></div><div class="esc-tema-grade"><div id="escPartes"></div><div class="esc-previa"><svg id="escPrevia" viewBox="-318 -205 750 630" xmlns="' + NS + '"></svg></div></div>' +
      '<div class="esc-modal-pe"><span></span><div class="esc-acoes"><button class="esc-btn" id="escCorCancelar">Cancelar</button><button class="esc-btn esc-escuro" id="escCorSalvar">Salvar cores</button></div></div></div></div>';
    svg = document.getElementById("escSala"); soOqueTem(); JOGO.ligar(box.querySelector(".esc-sala"));
    svg.addEventListener("click", (e) => {
      if (e.target.closest(".esc-quadro-mural")) janelaMural();
      else if (e.target.closest(".jg-obj-radar")) janelaRadar();
      else if (e.target.closest(".jg-obj-reuniao")) fechamento();
    });
    box.querySelectorAll("[data-ferr]").forEach((b) => (b.onclick = () => ({ livro: abrirLivro, mural: janelaMural, radar: janelaRadar, reuniao: fechamento })[b.dataset.ferr]()));
    document.getElementById("jgJanX").onclick = fecharJanela;
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") { fecharJanela(); fecharLivro(); } });
    arrastavel(document.getElementById("jgJanela"), document.getElementById("jgJanTopo"));
    document.getElementById("escAtualizar").onclick = atualizar;
    document.getElementById("escFechamento").onclick = fechamento;
    document.getElementById("escCores").onclick = abrirCores;
    document.getElementById("escCorCancelar").onclick = () => { document.getElementById("escModalCores").hidden = true; };
    document.getElementById("escCorSalvar").onclick = () => { TEMA = Object.assign({}, temaRasc); gravarConfig(); montar(); document.getElementById("escModalCores").hidden = true; };
  }

  // ---------- barra do jogador + saúde das áreas ----------
  function jogador() {
    const el = document.getElementById("jgJogador"); if (!el) return;
    const n = nivelDe(G.xp), ini = NIVEIS[n], fim = NIVEIS[n + 1] || NIVEIS[n] + 1000, pct = Math.min(100, ((G.xp - ini) / (fim - ini)) * 100);
    el.innerHTML = '<div class="jg-nivel"><span>' + (n + 1) + '</span></div>' +
      '<div class="jg-xp"><div class="jg-xp-tit"><b>Nível ' + (n + 1) + " · " + TITULOS[n] + '</b><small>' + nBR(G.xp) + " / " + nBR(fim) + ' XP</small></div>' +
      '<div class="jg-barra"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
      '<div class="jg-dica">Faltam ' + nBR(fim - G.xp) + " XP pro nível " + (n + 2) + "." + (AG.some((a) => penaDia(a.id)) ? ' <span class="jg-perde">Atrasos estão tirando ' + AG.reduce((s, a) => s + penaDia(a.id), 0) + " XP por dia.</span>" : "") + '</div></div>' +
      (() => { const f = funcDoMes(); if (!f.ativo || !(ga(f.id).mes > 0)) return ""; return '<div class="jg-func">' + mini(f, "-44 -110 88 118") + '<div><small>Destaque do mês</small><b>' + esc(f.nome) + "</b><span>" + sinalN(ga(f.id).mes) + " XP em " + nomeMes(mesAtual()) + "</span></div></div>"; })() +
      '<div class="jg-seq"><b>' + plural(G.sequencia, "dia", "dias") + '</b><small>de sequência</small><div class="jg-folgas">' + Array.from({ length: 3 }, (_, i) => '<i class="' + (i < G.folgas ? "on" : "") + '"></i>').join("") + '</div><small>' + G.folgas + " folgas guardadas</small></div>";
    JOGO.ligar(el);
  }
  const corSaude = (v) => (v >= 80 ? "#2D7A4F" : v >= 60 ? "#7FA6CC" : v >= 45 ? "#D9A441" : "#C4453C");
  const palavraSaude = (v) => (v >= 80 ? "Ótima" : v >= 60 ? "Boa" : v >= 45 ? "Atenção" : "Precisa de ti");
  function numeros() {
    jogador();
    const el = document.getElementById("escNumeros"); if (!el) return;
    el.innerHTML = AG.filter((a) => !a.guia && a.ativo).map((a) => { const v = SAUDE[a.id] || 0;
      return '<button class="jg-area" data-id="' + a.id + '">' + mini(a) + '<div class="jg-area-txt"><div class="jg-area-tit"><b>' + esc(a.papel) + "</b><span style=\"color:" + corSaude(v) + '">' + palavraSaude(v) + '</span></div>' +
        '<div class="jg-barra jg-fina"><i style="width:' + v + "%;background:" + corSaude(v) + '"></i></div></div></button>'; }).join("");
    el.querySelectorAll("[data-id]").forEach((b) => (b.onclick = () => abrir(b.dataset.id)));
    const hs = document.getElementById("hudSaude"); if (!hs) return;
    hs.innerHTML = AG.filter((a) => !a.guia && a.ativo).map((a) => { const v = SAUDE[a.id] || 0; return '<button data-id="' + a.id + '" title="' + esc(a.nome + ": " + palavraSaude(v)) + '">' + mini(a, "-30 -84 60 52") + "<span><b>" + esc(NOME_AREA[a.id] || a.papel) + '</b><i class="jg-barra"><i style="width:' + v + "%;background:" + corSaude(v) + '"></i></i></span><em style="color:' + corSaude(v) + '">' + v + "%</em></button>"; }).join("");
    hs.querySelectorAll("[data-id]").forEach((b) => (b.onclick = () => { abrir(b.dataset.id); JOGO.painel("equipe"); }));
  }
  const NOME_AREA = { faro: "Conteúdo", rosa: "Redes sociais", mel: "Comercial", bia: "Produção", nina: "Finanças", tati: "Tarefas" };
  let abaDet = "trilha";
  function lado() {
    aberto = null;
    const el = document.getElementById("escLado"); if (!el) return;
    el.innerHTML = '<h3>Agora <small>ao vivo</small></h3><ul class="esc-agora">' +
      AG.filter((a) => a.ativo && !a.guia).map((a) => { const c = CARGOS[cargoAg(a.id)][0], r = risco(a.id);
        return '<li class="' + (a.ativo ? "" : "esc-off") + '" data-id="' + a.id + '">' + mini(a) + '<div style="min-width:0"><b>' + esc(a.nome) + ' <span class="jg-cargo-mini">' + c + '</span></b><div class="esc-faz">' + (r ? '<span class="jg-perde">pode cair de cargo em ' + plural(r, "dia", "dias") + "</span>" : a.guia ? "tem uma missão pra ti" : faz(a)) + "</div></div>" +
          (a.ativo && a.badge ? '<span class="esc-badge">' + a.badge + "</span>" : a.guia ? '<span class="jg-losango">!</span>' : "") + "</li>"; }).join("") + "</ul>";
    el.querySelectorAll("[data-id]").forEach((li) => li.addEventListener("click", () => abrir(li.dataset.id)));
  }
  const estrelasHtml = (n) => '<span class="jg-estrelas">' + "★".repeat(Math.min(n, 12)) + "</span>";
  function abrir(id, manter) {
    if (ag(id).guia) return JOGO.pintarTela();
    aberto = id; const a = ag(id), g = ga(id), el = document.getElementById("escLado");
    if (!manter && a.guia) abaDet = "trilha";
    const cg = cargoDe(g.xp), P_ = penas(id), r = risco(id);
    const abas = [["trilha", a.guia ? "Jornada" : a.assistente ? "Tarefas" : "Trilha"], ["metas", "Metas"], ["carreira", "Carreira"], ["recados", "Recados"], ["agora", "Agora"]];
    el.innerHTML = '<button class="esc-voltar" id="escVoltar">← ver a equipe toda</button>' +
      '<div class="esc-det-topo">' + mini(a, "-44 -104 88 112") + '<div><div class="esc-det-nome">' + esc(a.nome) + '</div><div class="esc-det-papel">' + esc(a.papel) + '</div>' +
      '<span class="jg-cargo">' + CARGOS[cg][0] + "</span> " + '<span class="jg-xp-ag">' + nBR(g.xp) + " XP</span>" + (g.vezes ? ' <span class="jg-estrelas" title="Vezes que foi funcionária do mês">' + "🏆".repeat(Math.min(g.vezes, 5)) + "</span>" : "") + "</div></div>" +
      '<div class="esc-recado">' + esc(a.update) + "</div>" +
      (P_.length ? '<div class="jg-pena"><b>Perdendo ' + penaDia(id) + " XP por dia</b>" + P_.map((p) => "<div>−" + p[1] + " · " + esc(p[0]) + "</div>").join("") + (r ? "<div class=\"jg-pena-risco\">Se continuar assim, cai pra " + CARGOS[cg - 1][0] + " em " + plural(r, "dia", "dias") + ".</div>" : "") + "</div>" : "") +
      '<div class="jg-abas">' + abas.map(([k, r]) => '<button class="' + (abaDet === k ? "on" : "") + '" data-aba-det="' + k + '">' + r + (k === "recados" && (RECADOS[id] || []).some((x) => !x.lido) ? "<i></i>" : "") + "</button>").join("") + "</div>" +
      '<div id="jgAbaCorpo">' + ({ trilha: a.assistente ? corpoTarefas : corpoTrilha, metas: corpoMetas, carreira: corpoCarreira, recados: corpoRecados, agora: corpoAgora }[abaDet])(a, g) + "</div>";
    document.getElementById("escVoltar").onclick = lado;
    el.querySelectorAll("[data-aba-det]").forEach((b) => (b.onclick = () => { abaDet = b.dataset.abaDet; abrir(id, true); }));
    ligarCorpo(a, g);
  }
  function corpoTrilha(a) {
    const L = trilhaDe(a), feito = G.trilha[a.id] || 0, atual = L[feito];
    let h = "";
    if (a.guia) {
      const f = atual ? atual.fase : JORNADA.fases.length - 1;
      h += '<div class="jg-jorn-tit">' + esc(JORNADA.nome) + "</div>" + '<div class="jg-fases">' + JORNADA.fases.map((fa, i) => '<div class="' + (i < f ? "ok" : i === f ? "on" : "") + '"><b>' + (i + 1) + "</b><span>" + esc(fa.nome) + "</span><small>" + fa.ate + "</small></div>").join("") + "</div>";
    }
    h += '<div class="jg-prog"><span>Passo ' + Math.min(feito + 1, L.length) + " de " + L.length + '</span><div class="jg-barra jg-fina"><i style="width:' + (feito / L.length) * 100 + '%"></i></div></div>';
    if (atual) {
      h += '<div class="jg-passo"><div class="jg-passo-rot">Agora</div><div class="jg-passo-tit">' + esc(atual.t) + '</div><div class="jg-passo-pq"><b>Por quê:</b> ' + esc(atual.pq) + "</div>" +
        (atual.ajuda ? '<div class="jg-passo-ajuda">' + mini(ag(atual.ajuda)) + "<span>A " + esc(ag(atual.ajuda).nome) + " ajuda nesse passo</span></div>" : "") +
        (autoTxt(atual) ? '<div class="jg-auto"><span class="esc-dot" style="background:#7FA6CC"></span>' + esc(autoTxt(atual)) + "</div>" : "") +
        '<div class="jg-passo-btns">' + (atual.aba ? '<button class="esc-btn" data-ir-aba="1">Abrir ' + esc(atual.aba) + "</button>" : "") +
        '<button class="esc-btn esc-escuro" id="jgConcluir">' + "Concluí" + " · +" + (a.guia ? 40 : 25) + " XP</button></div></div>";
    } else h += '<div class="jg-passo jg-fim"><div class="jg-passo-tit">Trilha completa!</div><div class="jg-passo-pq">' + (a.guia ? "Ganhou: " + esc(JORNADA.premio) + "." : "Na próxima reunião o Claude escreve os passos novos a partir do plano.") + "</div></div>";
    h += '<ul class="jg-lista">' + L.map((p, i) => '<li class="' + (i < feito ? "ok" : i === feito ? "on" : "") + '"><i></i><span>' + esc(p.t) + "</span>" + (p.medir ? '<em title="Acompanho pelos números do painel">número</em>' : "") + "</li>").join("") + "</ul>";
    return h;
  }
  // A assistente não tem trilha: ela tem a lista de tarefas do dia a dia.
  function corpoTarefas(a) {
    const h = hoje(), pend = pendentes().sort((x, y) => (x.data || "9999") < (y.data || "9999") ? -1 : 1);
    const feitasHoje = TAREFAS.filter((t) => t.feita && String(t.feitaEm || "").slice(0, 10) === h);
    const quando = (d) => (!d ? "sem data" : d < h ? "atrasada · " + diaCurto(d) : d === h ? "hoje" : diaCurto(d));
    return '<div class="jg-sub">Tudo que é pendência rápida do dia a dia. Joga aqui que a Tati organiza e te lembra.</div>' +
      '<div class="jg-tar-add"><input id="jgTarTxt" type="text" placeholder="Ex.: mandar o boleto pra contadora"><input id="jgTarData" type="date" value="' + h + '"><button class="esc-btn esc-escuro" id="jgTarOk">Jogar pra Tati</button></div>' +
      '<div class="jg-prog"><span>' + plural(pend.length, "pendente", "pendentes") + " · " + plural(feitasHoje.length, "resolvida hoje", "resolvidas hoje") + '</span></div>' +
      (pend.length ? '<ul class="jg-tarefas">' + pend.map((t) => '<li class="' + (t.data && t.data < h ? "atr" : t.data === h ? "hoje" : "") + '"><button class="jg-check" data-tar="' + t.id + '" title="Resolvi"></button><div><span>' + esc(t.titulo) + "</span><small>" + quando(t.data) + '</small></div><em>+5 XP</em></li>').join("") + "</ul>"
        : '<div class="jg-passo jg-fim"><div class="jg-passo-tit">Lista zerada!</div><div class="jg-passo-pq">Dia com a lista zerada conta pra meta da Tati.</div></div>') +
      (feitasHoje.length ? '<div class="esc-rot">Resolvidas hoje</div><ul class="jg-lista">' + feitasHoje.map((t) => '<li class="ok"><i></i><span>' + esc(t.titulo) + "</span></li>").join("") + "</ul>" : "") +
      '<div class="jg-nota jg-nota-leve">Zerar a lista do dia vale +20 XP de bônus. É a mesma lista da aba Tarefas e do widget do iPhone.</div>';
  }
  function corpoMetas(a, g) {
    const M = metasDe(a.id), ok = M.filter(metaOk).length;
    return '<div class="jg-sub">Metas de ' + nomeMes(mesAtual()) + ' · ' + ok + " de " + M.length + " batidas</div>" +
      M.map((m) => { const p = Math.min(100, (m[1] / m[2]) * 100);
        return '<div class="jg-meta"><div><span>' + esc(m[0]) + "</span><b>" + fmtMeta(m[1], m[3]) + " / " + fmtMeta(m[2], m[3]) + (metaOk(m) ? " ✓" : "") + '</b></div><div class="jg-barra jg-fina"><i style="width:' + p + "%;background:" + (metaOk(m) ? "#2D7A4F" : "#7FA6CC") + '"></i></div></div>'; }).join("") +
      '<div class="jg-nota">Metas no ritmo do mês deixam a área com saúde boa. As metas saem dos números do painel e os alvos mudam na reunião de segunda.</div>' +
      '<div class="jg-nota jg-nota-leve">As metas tu define. Quem ganhar mais XP no mês é a funcionária do mês: troféu na mesa e +100 XP de bônus.</div>';
  }
  function corpoCarreira(a, g) {
    const cg = cargoDe(g.xp), prox = CARGOS[cg + 1], base = CARGOS[cg][1];
    return '<ol class="jg-cargos">' + CARGOS.map(([n, e], i) => '<li class="' + (i < cg ? "ok" : i === cg ? "on" : "") + '"><b>' + n + "</b><small>" + (e ? nBR(e) + " XP" : "começa aqui") + "</small></li>").join("") + "</ol>" +
      (prox ? '<div class="jg-prog"><span>' + nBR(g.xp) + " de " + nBR(prox[1]) + " XP pra " + prox[0] + '</span><div class="jg-barra jg-fina"><i style="width:' + Math.max(0, ((g.xp - base) / (prox[1] - base)) * 100) + '%"></i></div></div>' : '<div class="jg-nota">Chegou ao topo!</div>') +
      '<div class="jg-nota">' + (cg ? "Se o XP ficar abaixo de " + nBR(base) + ", ela cai pra " + CARGOS[cg - 1][0] + "." : "Ela ainda está no primeiro cargo, então não tem pra onde cair.") + "</div>" +
      '<div class="jg-sub">A roupa muda com o cargo</div><div class="jg-looks">' + CARGOS.map(([n], i) => '<div class="' + (i === cg ? "on" : i > cg ? "falta" : "") + '"><svg viewBox="-34 -90 68 96" aria-hidden="true">' + GENTE.corpo(Object.assign({}, a, { cg: i })) + "</svg><small>" + n + "</small></div>").join("") + "</div>";
  }
  function corpoRecados(a) {
    const L = RECADOS[a.id] || [];
    return '<div class="jg-sub">Deixa aqui o que mudou. Na reunião de segunda, o Claude lê os recados e atualiza a trilha e as metas da ' + esc(a.nome) + ".</div>" +
      '<textarea id="jgRecadoTxt" rows="3" placeholder="Ex.: a turma fundadora vai ficar pra fevereiro"></textarea><div class="jg-passo-btns"><button class="esc-btn esc-escuro" id="jgRecadoOk">Deixar recado</button></div>' +
      (L.length ? '<ul class="jg-recados">' + L.slice().reverse().map((r) => '<li><div>' + esc(r.txt) + '</div><small>' + diaCurto(r.em) + " · " + (r.lido ? '<span class="jg-lido">✓ ' + esc(r.lido) + "</span>" : "esperando a reunião de segunda") + "</small></li>").join("") + "</ul>" : '<div class="esc-vazio">Nenhum recado ainda.</div>');
  }
  function corpoAgora(a) {
    const agora = '<div class="esc-rot">Agora</div><p class="hud-nota" style="margin:0">' + esc(a.nome) + ": " + esc(faz(a)) + ".</p>";
    const meus = ITENS.filter((i) => i.quem === a.id);
    return (a.hoje.length ? '<div class="esc-rot">Hoje eu fiz</div><ul class="esc-lista">' + a.hoje.map((h) => "<li>" + esc(h) + "</li>").join("") + "</ul>" : "") +
      (meus.length ? '<div class="esc-rot">No mural</div><ul class="esc-lista">' + meus.map((i) => "<li>" + (i.tipo === "atencao" ? "⚠ " : "") + esc(i.texto) + "</li>").join("") + "</ul>" : "") +
      agora;
  }
  function ligarCorpo(a, g, onde) {
    const el = onde || document.getElementById("escLado"), q = (s) => el.querySelector(s);
    if (q("#jgConcluir")) q("#jgConcluir").onclick = () => concluir(a);
    if (q("#jgTarOk")) {
      const add = () => { const t = q("#jgTarTxt").value.trim(); if (!t) return;
        novaTarefa(t, q("#jgTarData").value || null).then(() => { reTati(a); toast("A Tati anotou: “" + t + "”."); }); };
      q("#jgTarOk").onclick = add; q("#jgTarTxt").onkeydown = (e) => { if (e.key === "Enter") add(); };
    }
    el.querySelectorAll("[data-tar]").forEach((b) => (b.onclick = () => { b.disabled = true; marcarTarefa(a, b.dataset.tar).then(() => reTati(a)); }));
    if (q("[data-ir-aba]")) q("[data-ir-aba]").onclick = () => { const p = trilhaDe(a)[G.trilha[a.id] || 0]; irAba(abaDoPasso(p) || a.aba); };
    if (q("#jgRecadoOk")) q("#jgRecadoOk").onclick = async () => { const t = q("#jgRecadoTxt").value.trim(); if (!t) return;
      q("#jgRecadoOk").disabled = true;
      try { await deixarRecado(a.id, t); abrir(a.id, true); toast("Recado guardado. A " + a.nome + " leva pra reunião de segunda."); }
      catch (e) { q("#jgRecadoOk").disabled = false; alert("Não consegui guardar o recado: " + (e.message || e)); } };
    el.querySelectorAll("[data-ir]").forEach((b) => (b.onclick = () => { a.volta = b.dataset.ir === "pc" ? 0 : Date.now() + 20000; ir(a, b.dataset.ir); }));
  }

  // ================= JANELAS POR CIMA DA SALA =================
  let janelaAtual = null;
  function abrirJanela(tit, html, ligarFn, refazer) {
    const j = document.getElementById("jgJanela");
    document.getElementById("jgJanTit").innerHTML = tit;
    document.getElementById("jgJanCorpo").innerHTML = html;
    const novo = j.hidden; j.hidden = false;
    if (novo) { j.style.left = ""; j.style.top = ""; j.classList.remove("jg-pop"); void j.offsetWidth; j.classList.add("jg-pop"); }
    janelaAtual = refazer || null;
    if (ligarFn) ligarFn(document.getElementById("jgJanCorpo"));
  }
  function fecharJanela() { const j = document.getElementById("jgJanela"); if (j) j.hidden = true; janelaAtual = null; }
  function arrastavel(el, alca) {
    let ox = 0, oy = 0, on = false;
    alca.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; on = true; const r = el.getBoundingClientRect(), p = el.offsetParent.getBoundingClientRect();
      el.style.left = r.left - p.left + "px"; el.style.top = r.top - p.top + "px"; el.style.transform = "none"; ox = e.clientX - r.left; oy = e.clientY - r.top; alca.setPointerCapture(e.pointerId); });
    alca.addEventListener("pointermove", (e) => { if (!on) return; const p = el.offsetParent.getBoundingClientRect();
      el.style.left = Math.max(-el.offsetWidth + 80, Math.min(p.width - 80, e.clientX - p.left - ox)) + "px"; el.style.top = Math.max(0, Math.min(p.height - 40, e.clientY - p.top - oy)) + "px"; });
    alca.addEventListener("pointerup", () => (on = false));
  }
  // redesenha tudo depois de uma ação
  function atualizarTudo() {
    interpretar(); montar(); numeros(); mural(); cartoes(); jornadaCartao();
    aberto ? abrir(aberto, true) : lado();
    if (janelaAtual) janelaAtual();
  }

  // ---------- pendências de cada bonequinho ----------
  function janelaPend(a) {
    const g = ga(a.id), cg = cargoDe(g.xp);
    const topo = '<div class="jg-jp-topo">' + mini(a, "-44 -104 88 112") + "<div><b>" + esc(a.nome) + "</b><span>" + esc(a.papel) + " · " + CARGOS[cg][0] + " · " + nBR(g.xp) + " XP</span>" +
      (penaDia(a.id) ? '<span class="jg-perde">Perdendo ' + penaDia(a.id) + " XP por dia" + (risco(a.id) ? " · cai de cargo em " + plural(risco(a.id), "dia", "dias") : "") + "</span>" : "") + "</div></div>";
    let corpo = "";
    if (a.guia) {
      const L = trilhaDe(a), p = L[G.trilha[a.id] || 0];
      corpo = p ? '<div class="jg-pend"><div><b>' + esc(p.t) + "</b><span>" + esc(p.pq) + '</span></div><button class="esc-btn esc-escuro" data-guia="1">Concluí · +40 XP</button></div>' : '<div class="esc-vazio">Jornada completa!</div>';
    } else if (a.assistente) {
      const h = hoje(), L = pendentes().sort((x, y) => ((x.data || "9999") < (y.data || "9999") ? -1 : 1));
      corpo = '<div class="jg-tar-add jg-tar-add-jan"><input id="jgJTar" type="text" placeholder="Joga uma pendência pra Tati"><button class="esc-btn esc-escuro" id="jgJTarOk">Jogar</button></div>' +
        (L.length ? '<ul class="jg-tarefas">' + L.map((t) => '<li class="' + (t.data && t.data < h ? "atr" : t.data === h ? "hoje" : "") + '"><button class="jg-check" data-tar="' + t.id + '"></button><div><span>' + esc(t.titulo) + "</span><small>" + (!t.data ? "sem data" : t.data < h ? "atrasada · −4 XP/dia" : t.data === h ? "hoje" : diaCurto(t.data)) + "</small></div><em>+5 XP</em></li>").join("") + "</ul>" : '<div class="esc-vazio">Lista zerada!</div>');
    } else {
      const L = pendsDe(a.id);
      corpo = L.length ? L.map((p) => '<div class="jg-pend' + (p.pena ? " jg-pend-pena" : "") + '"><div><b>' + esc(p.radar ? plural(pautasNovas().length, "pauta nova", "pautas novas") + " no radar" : p.t) + "</b><span>" + esc(p.det) + "</span>" +
        (p.pena ? '<em class="jg-tag-pena">−' + p.pena + " XP por dia</em>" : "") + "</div>" +
        (p.radar ? '<button class="esc-btn esc-escuro" data-radar="1">Abrir o radar</button>' : '<div class="jg-pend-btns">' + (p.xp ? '<em class="jg-tag-xp">+' + p.xp + " XP quando resolver</em>" : "") + '<button class="esc-btn esc-escuro" data-aba-real="' + esc(p.aba || a.aba || "") + '">Abrir ' + esc(ROT_ABA[p.aba] || a.rotAba || "no painel") + "</button></div>") + "</div>").join("") + (L.some((p) => p.xp && !p.radar) ? '<div class="jg-nota jg-nota-leve">Resolve lá na aba. Quando sumir daqui, o XP cai sozinho pra ' + esc(a.nome) + ".</div>" : "")
        : '<div class="jg-pend jg-pend-ok"><div><b>Nada pendente!</b><span>A ' + esc(a.nome) + " está em dia.</span></div></div>";
    }
    abrirJanela("Pendências da " + esc(a.nome), topo + corpo + '<div class="jg-jan-pe"><button class="jg-link" data-ver="1">Ver trilha, metas, carreira e recados da ' + esc(a.nome) + " →</button></div>", (c) => {
      JOGO.ligar(c);
      c.querySelectorAll("[data-aba-real]").forEach((b) => (b.onclick = () => { if (b.dataset.abaReal) { fecharJanela(); irAba(b.dataset.abaReal); } }));
      c.querySelectorAll("[data-radar]").forEach((b) => (b.onclick = janelaRadar));
      c.querySelectorAll("[data-guia]").forEach((b) => (b.onclick = () => { concluir(a); atualizarTudo(); }));
      c.querySelectorAll("[data-tar]").forEach((b) => (b.onclick = () => { b.disabled = true; marcarTarefa(a, b.dataset.tar).then(atualizarTudo); }));
      const add = c.querySelector("#jgJTarOk");
      if (add) { const f = () => { const i = c.querySelector("#jgJTar"), t = i.value.trim(); if (!t) return; novaTarefa(t, hoje()).then(() => { atualizarTudo(); toast("A Tati anotou."); }); };
        add.onclick = f; c.querySelector("#jgJTar").onkeydown = (e) => { if (e.key === "Enter") f(); }; }
      c.querySelector("[data-ver]").onclick = () => { fecharJanela(); abaDet = "trilha"; abrir(a.id, true); JOGO.painel("equipe"); };
    }, () => janelaPend(a));
  }

  // ---------- mural: os números do painel ----------
  function janelaMural() {
    const D = DADOS || {}, R = D.redes || {};
    const num = (rot, val, sub, cor) => '<div class="jg-num"><span>' + rot + "</span><b" + (cor ? ' style="color:' + cor + '"' : "") + ">" + val + "</b><small>" + sub + "</small></div>";
    const barra = (v, m, cor) => '<div class="jg-barra jg-fina"><i style="width:' + (m ? Math.min(100, (v / m) * 100) : 0) + "%;background:" + (cor || "#7FA6CC") + '"></i></div>';
    const rede = (k) => (k ? nBR(k.u.seguidores) : "—");
    const semana = (k) => (k ? sinalN(k.semana) + " na semana" : "sem coleta");
    const at = ITENS.filter((i) => i.tipo === "atencao"), ins = ITENS.filter((i) => i.tipo === "insight");
    const meta = D.metaFat || 0, rec = Math.round(D.recebidoMes || 0);
    const html =
      '<div class="jg-dash-meta"><div><span>Recebido em ' + nomeMes(mesAtual()) + "</span><b>R$ " + nBR(rec) + (meta ? " <small>de R$ " + nBR(meta) + "</small>" : "") + "</b></div>" + (meta ? barra(rec, meta, "#2D7A4F") : "") +
        "<small>" + (meta ? (rec >= meta ? "Meta batida! " : "Faltam R$ " + nBR(meta - rec) + " · ") : "Sem meta do mês no Fluxo de Caixa · ") + "R$ " + nBR(Math.round(D.aReceber30 || 0)) + " a receber nos próximos 30 dias</small></div>" +
      '<div class="jg-nums">' +
        num("Instagram", rede(R.ig), semana(R.ig)) + num("TikTok", rede(R.tk), semana(R.tk)) + num("YouTube", rede(R.yt), semana(R.yt)) +
        num("Posts na semana", nBR(D.pubFeitos || 0), nBR(D.pubMes || 0) + " no mês") +
        num("Entregas no prazo", D.noPrazoPct == null ? "—" : D.noPrazoPct + "%", "meta: " + alvo("noPrazo") + "%", D.noPrazoPct != null && D.noPrazoPct < alvo("noPrazo") ? "#C4453C" : "#2D7A4F") +
        num("Oportunidades abertas", nBR(D.oportAbertas || 0), nBR(D.oportMes || 0) + " novas no mês") +
        num("Esperando aprovação", nBR(D.entregas || 0), "entregas com a marca") +
        num("Parcelas atrasadas", nBR((D.vencidas || []).length), (D.vencidas || []).length ? "R$ " + nBR(Math.round(D.vencidas.reduce((s, r) => s + r.valor, 0))) : "tudo em dia", (D.vencidas || []).length ? "#C4453C" : "#2D7A4F") +
        num("Pendências", String(at.length), "da equipe toda", at.length ? "#C4453C" : "") +
      "</div>" +
      '<div class="jg-dash-cols"><div><h4><span class="esc-dot" style="background:#C4453C"></span>Chamados · ' + at.length + "</h4>" +
        (at.length ? '<ul class="jg-dash-lista">' + at.map((i) => { const a = i.quem ? ag(i.quem) : null; return '<li data-quem="' + (i.quem || "") + '">' + (a ? mini(a) : "") + "<span>" + esc(i.texto) + "</span></li>"; }).join("") + "</ul>" : '<div class="esc-vazio">Nada pendente.</div>') + "</div>" +
        '<div><h4><span class="esc-dot" style="background:#7FA6CC"></span>Insights · ' + ins.length + '</h4><ul class="jg-dash-lista">' + ins.map((i) => { const a = i.quem ? ag(i.quem) : null; return "<li>" + (a ? mini(a) : "") + "<span>" + esc(i.texto) + "</span></li>"; }).join("") + "</ul></div></div>" +
      '<div class="jg-jan-pe"><small class="jg-lido-em">Lido às ' + (D.lidoEm ? hora(D.lidoEm) : "—") + '</small><button class="jg-link" data-dash="1">Abrir o Dashboard completo →</button></div>';
    abrirJanela("Números do escritório", html, (c) => {
      c.querySelectorAll("[data-quem]").forEach((li) => { if (li.dataset.quem) li.onclick = () => janelaPend(ag(li.dataset.quem)); });
      c.querySelector("[data-dash]").onclick = () => { fecharJanela(); irAba("gp-dashboard"); };
    }, janelaMural);
  }

  // ---------- radar de pautas ----------
  // Virar ideia = o mesmo Salvar da aba Radar de pautas (vai pro Brainstorm já etiquetada).
  // Descartar = a mesma lista de descartadas da aba Radar de pautas.
  function janelaRadar() {
    const todas = todasPautas(), novas = todas.filter((p) => !statusPauta(p)), decididas = todas.filter((p) => statusPauta(p)), faro = ag("faro");
    const ST = { ideia: ["No Brainstorm", "#2D7A4F"], depois: ["Pra depois", "#D9A441"], descartada: ["Descartada", "#9a948c"] };
    const D = DADOS || {}, quandoRodou = D.pautas && D.pautas.updated_at ? (isoDe(new Date(D.pautas.updated_at)) === hoje() ? "hoje às " + hora(D.pautas.updated_at) : "em " + diaCurto(isoDe(new Date(D.pautas.updated_at)))) : "";
    const html = '<div class="jg-sub">' + (quandoRodou ? "O " + esc(faro.nome) + " rodou o radar " + quandoRodou + ". " : "") + "Tu decide o que fazer com cada pauta.</div>" +
      (novas.length ? novas.map((p) => { const o = p.origem || {};
        return '<div class="jg-pauta"><div class="jg-pauta-tags"><em>' + esc(p.etiqueta || (p.tipo === "continuidade" ? "Continuidade" : "Radar externo")) + "</em><small>" + esc([o.fonte, o.referencia].filter(Boolean).join(" · ")) + (o.performance ? " · " + esc(o.performance) : "") + "</small></div><b>" + esc(p.titulo) + "</b>" +
          (p.angulo ? '<span class="jg-pauta-ang">' + esc(p.angulo) + "</span>" : "") +
          '<div class="jg-pend-btns"><button class="esc-btn esc-escuro" data-pauta="' + esc(p.id) + '" data-st="ideia">Virar ideia · +10 XP</button><button class="esc-btn" data-pauta="' + esc(p.id) + '" data-st="depois">Pra depois</button><button class="esc-btn jg-btn-leve" data-pauta="' + esc(p.id) + '" data-st="descartada">Descartar</button></div></div>'; }).join("")
        : '<div class="jg-pend jg-pend-ok"><div><b>' + (todas.length ? "Radar zerado!" : "Nenhuma pauta no radar.") + "</b><span>" + (todas.length ? "Tudo decidido. " : "") + "Segunda às 7h30 o " + esc(faro.nome) + " traz mais.</span></div></div>") +
      (decididas.length ? '<div class="esc-rot">Já decididas</div><ul class="jg-dash-lista">' + decididas.map((p) => { const s = statusPauta(p); return "<li><span>" + esc(p.titulo) + '</span><em style="color:' + ST[s][1] + '">' + ST[s][0] + "</em>" + (s === "depois" ? '<button class="jg-link" data-voltar="' + esc(p.id) + '">voltar</button>' : "") + "</li>"; }).join("") + "</ul>" : "") +
      '<div class="jg-nota jg-nota-leve">“Virar ideia” manda a pauta pro Brainstorm, já com a etiqueta da linha editorial, pronta pra virar vídeo.</div>';
    abrirJanela("Radar de pautas", html, (c) => {
      c.querySelectorAll("[data-pauta]").forEach((b) => (b.onclick = async () => {
        const p = todas.find((x) => x.id === b.dataset.pauta); if (!p) return;
        const st = b.dataset.st;
        if (st === "ideia") {
          if (!window.brainstorm || !window.brainstorm.salvarPauta) { toast("O Brainstorm ainda está carregando. Tenta de novo em um instante."); return; }
          b.disabled = true; b.textContent = "Salvando…";
          try { await window.brainstorm.salvarPauta(p, p.tipo); } catch (e) { b.disabled = false; b.textContent = "Virar ideia · +10 XP"; alert("Não consegui salvar no Brainstorm. Tenta de novo."); return; }
          somaMes("pautas", 1); ganharXP(faro, 10); toast("Foi pro Brainstorm: “" + p.titulo + "”.");
        } else if (st === "descartada") {
          const l = descartadas(); l.push(p.id); try { localStorage.setItem(CHAVE_DESCARTE, JSON.stringify(l)); } catch (e) {}
          somaMes("pautas", 1);
        } else { (G.pautaDepois = G.pautaDepois || {})[p.id] = hoje(); somaMes("pautas", 1); }
        if (!pautasNovas().length) { ganharXP(faro, 5); confete(); toast("Radar zerado! +5 XP pro " + faro.nome + "."); }
        gravarJogo(); montarPendencias(); atualizarTudo();
      }));
      c.querySelectorAll("[data-voltar]").forEach((b) => (b.onclick = () => { delete G.pautaDepois[b.dataset.voltar]; gravarJogo(); montarPendencias(); atualizarTudo(); }));
    }, janelaRadar);
  }

  // ---------- tarefas da Tati (mesma lista da aba Tarefas) ----------
  async function novaTarefa(titulo, data) {
    lerTarefas();
    await gravarTarefas(TAREFAS.concat([{ id: novoIdT(), titulo, feita: false, feitaEm: null, data: data || null }]));
    G.vistas = G.vistas || {};
  }
  async function marcarTarefa(a, id) {
    lerTarefas();
    const t = TAREFAS.find((x) => x.id === id); if (!t || t.feita) return;
    await gravarTarefas(TAREFAS.map((x) => (x.id === id ? Object.assign({}, x, { feita: true, feitaEm: hoje() }) : x)));
    delete (G.vistas || {})["tar:" + id];
    const zerou = !pendentes().length;
    if (zerou) G.zerados[hoje()] = 1;
    interpretar(); ganharXP(a, zerou ? 25 : 5);
    if (zerou) { confete(); toast("Lista zerada! +20 XP de bônus."); }
  }
  const ROT_ABA = { "gp-quadro": "Produção", "fin-fluxo-caixa": "Fluxo de Caixa", "comercial-oportunidades": "Oportunidades", "comercial-disparos": "Prospecção", "cc-instagram": "Instagram", "cc-tiktok": "TikTok", "cc-youtube": "YouTube", "cc-publicacao": "Publicação", "cc-insights": "Radar de pautas", "cc-brainstorm": "Brainstorm", "cc-linkbio": "Link da bio", "gp-tarefas": "Tarefas", "crm-contratos": "Campanhas", "comercial-empresas": "Marcas", "gp-dashboard": "Dashboard" };
  const ABA_DO_ROTULO = { "Link da bio": "cc-linkbio", "Automações": "cc-instagram", "Oportunidades": "comercial-oportunidades", "Finanças": "fin-fluxo-caixa", "Fluxo de Caixa": "fin-fluxo-caixa", "Produção": "gp-quadro", "Publicação": "cc-publicacao", "Brainstorm": "cc-brainstorm", "Instagram": "cc-instagram", "Prospecção": "comercial-disparos", "Marcas": "comercial-empresas", "Campanhas": "crm-contratos", "Tarefas": "gp-tarefas" };
  // números de agora pros passos que têm "medir"
  const MEDIDAS = {
    seguidoresIg: () => { const k = DADOS && DADOS.redes && DADOS.redes.ig; return k ? "Hoje: " + nBR(k.u.seguidores) + " de 5.000" : null; },
    noPrazo: () => (DADOS && DADOS.noPrazoPct != null ? "Este mês: " + DADOS.noPrazoPct + "% no prazo (" + plural(DADOS.entreguesMes, "entrega", "entregas") + ")" : "Ainda sem entrega concluída este mês"),
    postsSemana: () => (DADOS ? "Publicados nos últimos 7 dias: " + nBR(DADOS.pubFeitos) : null),
    vencidas: () => (DADOS ? (DADOS.vencidas.length ? plural(DADOS.vencidas.length, "parcela atrasada", "parcelas atrasadas") + " agora" : "Nenhuma parcela atrasada agora") : null),
  };
  const autoTxt = (p) => (p ? (p.medir && MEDIDAS[p.medir] ? MEDIDAS[p.medir]() : p.auto || null) : null);
  const abaDoPasso = (p) => (p ? p.abaId || ABA_DO_ROTULO[p.aba] || null : null);

  // ================= LIVRO DE CONQUISTAS =================
  // feito: true/false, ou [atual, alvo] pra mostrar o progresso
  function conquistasDela() {
    const n = nivelDe(G.xp), jor = passosJornada().length, D = DADOS || {}, R = D.redes || {};
    const igSeg = R.ig ? R.ig.u.seguidores || 0 : 0, tkSeg = R.tk ? R.tk.u.seguidores || 0 : 0;
    const maxXp = Math.max(...Object.values(G.ag).map((x) => x.xp || 0));
    // dinâmica: guarda a data da primeira vez que deu certo
    const dyn = (k, ok) => { G.conq = G.conq || {}; if (ok && !G.conq[k]) { G.conq[k] = diaCurto(hoje()) + "/" + hoje().slice(0, 4); gravarJogo(); } return G.conq[k] ? true : ok; };
    const em = (k) => (G.conq || {})[k] || "";
    const vezesFunc = Math.max(0, ...Object.values(G.ag).map((x) => x.vezes || 0));
    return [
      { cap: "Comercial", cor: "#EFE6DA", ic: "💼", lista: [
        { n: "Primeiro job pago", d: "Uma marca pagou pelo teu conteúdo pela primeira vez.", feito: true, em: "" },
        { n: "Contrato em dólar", d: "Primeira marca gringa, de tech.", feito: true, em: "2026" },
        { n: "100 marcas atendidas", d: "Fechou 2026 com 117 marcas.", feito: true, em: "2026" },
        { n: "R$ 50 mil num ano", d: "2026 fechou em R$ 55,5 mil.", feito: true, em: "2026" },
        { n: "Prospecção do mês", d: alvo("emailsMes") + " e-mails de prospecção num mês.", feito: dyn("prosp-" + mesAtual(), (D.emailsMes || 0) >= alvo("emailsMes")) || [D.emailsMes || 0, alvo("emailsMes")], em: em("prosp-" + mesAtual()) },
        { n: "Follow-ups em dia", d: "Nenhum follow-up atrasado.", feito: !!(!(D.followups || []).some((o) => o.proximo_followup < hoje())), em: "hoje" },
      ] },
      { cap: "Conteúdo", cor: "#A9CBEB", ic: "🎬", lista: [
        { n: "Série no ar", d: "O AP da Lê estreou.", feito: true, em: "2026" },
        { n: "Viral no TikTok", d: "UGC do zero chegou em quem não te seguia.", feito: true, em: "2026" },
        { n: "Radar zerado", d: "Decidiu todas as pautas do radar.", feito: !!(todasPautas().length > 0 && !pautasNovas().length), em: "hoje" },
        { n: "5 mil no Instagram", d: "Meta do plano até 31/03.", feito: dyn("ig5k", igSeg >= 5000) || [igSeg, 5000], em: em("ig5k") },
        { n: "10 mil no TikTok", d: "O TikTok com 10 mil seguidores.", feito: dyn("tk10k", tkSeg >= 10000) || [tkSeg, 10000], em: em("tk10k") },
        { n: "Mês cheio de posts", d: alvo("postsMes") + " posts publicados num mês.", feito: dyn("posts-" + mesAtual(), (D.pubMes || 0) >= alvo("postsMes")) || [D.pubMes || 0, alvo("postsMes")], em: em("posts-" + mesAtual()) },
      ] },
      { cap: "Produção", cor: "#B9B3E6", ic: "🎥", lista: [
        { n: "Nada vencido", d: "Nenhum vídeo com prazo vencido.", feito: !!(!(D.prazos || []).some((p) => p.prazo < hoje())), em: "hoje" },
        { n: "90% no prazo", d: "Entregas do mês no prazo.", feito: dyn("prazo90-" + mesAtual(), D.entreguesMes >= 5 && D.noPrazoPct >= 90) || [D.noPrazoPct || 0, 90], em: em("prazo90-" + mesAtual()) },
        { n: "15 entregas num mês", d: "Vídeos entregues no mês.", feito: dyn("entregas15-" + mesAtual(), (D.entreguesMes || 0) >= 15) || [D.entreguesMes || 0, 15], em: em("entregas15-" + mesAtual()) },
      ] },
      { cap: "Finanças", cor: "#B9D39A", ic: "💰", lista: [
        { n: "Meta do mês batida", d: "Recebeu o que planejou no mês.", feito: dyn("fat-" + mesAtual(), D.metaFat > 0 && D.recebidoMes >= D.metaFat) || [Math.round(D.recebidoMes || 0), D.metaFat || alvo("faturamento")], em: em("fat-" + mesAtual()) },
        { n: "Ninguém devendo", d: "Nenhuma parcela atrasada.", feito: !!(DADOS && !(D.vencidas || []).length), em: "hoje" },
        { n: "Tech com 30%", d: "Tech e IA com 30% do faturamento (era 22% em 2026).", feito: false },
      ] },
      { cap: "Equipe", cor: "#E4A2A8", ic: "⭐", lista: [
        { n: "Primeira promoção", d: "Alguém da equipe subiu de cargo.", feito: dyn("promo", AG.some((a) => cargoAg(a.id) >= 2)), em: em("promo") },
        { n: "Destaque do mês", d: "Alguém levou o troféu no fim do mês.", feito: dyn("func", vezesFunc >= 1), em: em("func") },
        { n: "Lista zerada", d: "A Tati sem nenhuma pendência.", feito: !!(TAREFAS.length > 0 && !pendentes().length), em: "hoje" },
        { n: "Primeira Diretora", d: "Alguém da equipe chegou a 1.000 XP.", feito: dyn("diretora", maxXp >= 1000) || [maxXp, 1000], em: em("diretora") },
        { n: "Nível 7", d: "Criadora destaque.", feito: dyn("nivel7", n >= 6) || [G.xp, NIVEIS[6]], em: em("nivel7") },
        { n: "30 dias de sequência", d: "Abriu o escritório 30 dias seguidos.", feito: dyn("seq30", G.sequencia >= 30) || [G.sequencia || 0, 30], em: em("seq30") },
      ] },
      { cap: "Jornadas", cor: "#F4C84E", ic: "🏆", lista: [
        { n: "A jornada começou", d: "Primeiro passo da jornada concluído.", feito: dyn("jor1", (G.trilha.luma || 0) >= 1), em: em("jor1") },
        { n: "Metade do caminho", d: "Metade dos passos da jornada.", feito: dyn("jormeio", (G.trilha.luma || 0) >= Math.ceil(jor / 2)) || [G.trilha.luma || 0, Math.ceil(jor / 2)], em: em("jormeio") },
        { n: "1º infoproduto lançado", d: "A placa vai pra parede do escritório.", feito: dyn("jorfim", (G.trilha.luma || 0) >= jor), em: em("jorfim") },
      ] },
    ];
  }
  const conquistas = () => conquistasDela().concat(JOGO.livro());
  let livroPag = 0;
  function paginasLivro() {
    const C = conquistas(), todas = C.flatMap((c) => c.lista), ok = todas.filter((x) => x.feito === true).length;
    const pags = ['<div class="jg-pg-capa"><small>Livro de conquistas</small><h2>Letícia Calisto</h2><span>Criadora de conteúdo UGC</span><div class="jg-pg-selo">' + ok + "<small>de " + todas.length + '</small></div><div class="jg-barra jg-fina"><i style="width:' + (ok / todas.length) * 100 + '%;background:#E0B53F"></i></div><p>Cada página guarda o que tu já conquistou. As que faltam ficam com cadeado, esperando.</p></div>'];
    C.forEach((c) => {
      for (let i = 0; i < c.lista.length; i += 3) {
        pags.push('<div class="jg-pg-cap"><small>Capítulo</small><b>' + c.cap + "</b></div>" + c.lista.slice(i, i + 3).map((x) => {
          const ok = x.feito === true, prog = Array.isArray(x.feito) ? x.feito : null;
          return '<div class="jg-conq' + (ok ? " ok" : "") + '"><div class="jg-medalha" style="--c:' + c.cor + '">' + (ok ? c.ic : "🔒") + "</div><div><b>" + esc(x.n) + "</b><span>" + esc(x.d) + "</span>" +
            (ok ? "<em>Conquistada · " + esc(x.em || "") + "</em>" : prog ? '<div class="jg-barra jg-fina"><i style="width:' + Math.min(100, (prog[0] / prog[1]) * 100) + '%"></i></div><em class="jg-falta">' + nBR(prog[0]) + " de " + nBR(prog[1]) + "</em>" : '<em class="jg-falta">Ainda não</em>') + "</div></div>";
        }).join(""));
      }
    });
    if (pags.length % 2) pags.push('<div class="jg-pg-fim">continua…</div>');
    return pags;
  }
  function abrirLivro() { fecharJanela(); livroPag = 0; desenharLivro(); document.getElementById("jgLivro").hidden = false; }
  function fecharLivro() { const l = document.getElementById("jgLivro"); if (l) l.hidden = true; }
  function desenharLivro(anim) {
    const P_ = paginasLivro(), tot = P_.length, el = document.getElementById("jgLivro");
    el.innerHTML = '<div class="jg-livro">' +
      '<div class="jg-pagina jg-esq' + (anim === "prox" ? " jg-chega-esq" : "") + '">' + P_[livroPag] + '<div class="jg-num-pg">' + (livroPag + 1) + "</div></div>" +
      '<div class="jg-pagina jg-dir' + (anim === "ant" ? " jg-chega-dir" : "") + '">' + (P_[livroPag + 1] || "") + '<div class="jg-num-pg">' + (livroPag + 2) + "</div></div>" +
      '<button class="jg-livro-x" title="Fechar">×</button>' +
      '<button class="jg-seta jg-seta-esq" ' + (livroPag ? "" : "disabled") + ">‹</button><button class=\"jg-seta jg-seta-dir\" " + (livroPag + (matchMedia("(max-width: 980px)").matches ? 1 : 2) < tot ? "" : "disabled") + ">›</button></div>";
    el.querySelector(".jg-livro-x").onclick = fecharLivro;
    el.onclick = (e) => { if (e.target === el) fecharLivro(); };
    el.querySelector(".jg-seta-dir").onclick = () => virar(+1);
    el.querySelector(".jg-seta-esq").onclick = () => virar(-1);
  }
  function virar(d) {
    const passo = matchMedia("(max-width: 980px)").matches ? 1 : 2; // no celular é uma página por vez
    const tot = paginasLivro().length, nova = livroPag + d * passo;
    if (nova < 0 || nova >= tot) return;
    const pg = document.querySelector("#jgLivro " + (d > 0 && passo === 2 ? ".jg-dir" : ".jg-esq"));
    pg.classList.add(d > 0 ? "jg-vira-dir" : "jg-vira-esq");
    setTimeout(() => { livroPag = nova; desenharLivro(d > 0 ? "prox" : "ant"); }, 260);
  }

  // ---------- ações do jogo ----------
  function toast(txt) { const t = document.getElementById("jgToast"); t.textContent = txt; t.hidden = false; t.classList.remove("jg-in"); void t.offsetWidth; t.classList.add("jg-in"); clearTimeout(t._h); t._h = setTimeout(() => (t.hidden = true), 3200); }
  function confete() {
    const c = document.getElementById("jgConfete"), cores = ["#E4A2A8", "#A9CBEB", "#F4C84E", "#B9D39A", "#B9B3E6"];
    c.innerHTML = Array.from({ length: 46 }, (_, i) => '<i style="left:' + (Math.random() * 100) + "%;background:" + cores[i % 5] + ";animation-delay:" + (Math.random() * 0.4).toFixed(2) + "s;transform:rotate(" + Math.floor(Math.random() * 360) + 'deg)"></i>').join("");
    setTimeout(() => (c.innerHTML = ""), 2600);
  }
  function ganharXP(a, n, quieto) {
    const antes = nivelDe(G.xp), g = ga(a.id), cAntes = cargoDe(g.xp); G.xp += n; g.xp += n; g.mes += n;
    G.xpDia = G.xpDia || {}; G.xpDia[hoje()] = (G.xpDia[hoje()] || 0) + n;
    Object.keys(G.xpDia).forEach((d) => { if (diasEntre(d, hoje()) > 40) delete G.xpDia[d]; });
    gravarJogo();
    if (quieto) { if (cargoDe(g.xp) > cAntes) setTimeout(() => toast(a.nome + " foi promovida a " + CARGOS[cargoDe(g.xp)][0] + "!"), 2600); return; }
    if (cargoDe(g.xp) > cAntes && !a.guia) setTimeout(() => { confete(); toast(a.nome + " foi promovida a " + CARGOS[cargoDe(g.xp)][0] + "! Repare na roupa nova."); montar(); numeros(); cartoes(); lado(); abrir(a.id, true); }, 900);
    a.festa = n; desenharSinal(a); a.el && a.el.querySelector(".esc-anda").classList.add("jg-pula");
    setTimeout(() => { a.festa = 0; desenharSinal(a); a.el && a.el.querySelector(".esc-anda").classList.remove("jg-pula"); }, 1800);
    jogador();
    if (nivelDe(G.xp) > antes) { confete(); toast("Subiu pro nível " + (nivelDe(G.xp) + 1) + ": " + TITULOS[nivelDe(G.xp)] + "!"); }
  }
  function concluir(a) {
    const L = trilhaDe(a); G.trilha[a.id] = Math.min(L.length, (G.trilha[a.id] || 0) + 1); somaMes("passos:" + a.id, 1); somaMes("passos", 1); gravarJogo();
    ganharXP(a, a.guia ? 40 : 25);
    if (G.trilha[a.id] >= L.length) { confete(); toast(a.guia ? "Jornada completa! " + JORNADA.premio : "Trilha da " + a.nome + " completa!"); }
    abrir(a.id, true); jornadaCartao();
  }
  function reTati(a) { interpretar(); AG.forEach(desenharSinal); montar(); numeros(); mural(); cartoes(); abrir(a.id, true); }
  let provRasc = null, provAg = null;
  function jornadaCartao() {
    return JOGO.pintarTela(); const el = null;
    
    const L = passosJornada(), feito = G.trilha.luma || 0, atual = L[feito], luma = ag("luma");
    el.innerHTML = '<h3>Jornada ativa <small>missão grande · prêmio: ' + esc(JORNADA.premio) + "</small></h3>" +
      '<div class="jg-jorn">' + mini(luma, "-44 -104 88 112") + '<div class="jg-jorn-meio"><div class="jg-jorn-tit">' + esc(JORNADA.nome) + "</div>" +
      '<div class="jg-fases">' + JORNADA.fases.map((fa, i) => { const f = atual ? atual.fase : 99; return '<div class="' + (i < f ? "ok" : i === f ? "on" : "") + '"><b>' + (i + 1) + "</b><span>" + esc(fa.nome) + "</span><small>" + fa.ate + "</small></div>"; }).join("") + "</div>" +
      (atual ? '<div class="jg-jorn-agora"><b>Próximo passo:</b> ' + esc(atual.t) + "</div>" : '<div class="jg-jorn-agora"><b>Jornada completa!</b></div>') + "</div>" +
      '<button class="esc-btn esc-escuro" id="jgFalarLuma">Falar com a ' + esc(luma.nome) + "</button></div>";
    document.getElementById("jgFalarLuma").onclick = () => { JOGO.painel("missoes"); };
  }
  function fechamento() {
    const el = document.getElementById("jgFech");
    const destaque = funcDoMes();
    const pend = AG.flatMap((a) => (RECADOS[a.id] || []).filter((r) => !r.lido).map((r) => ({ a, r })));
    const lidos = AG.flatMap((a) => (RECADOS[a.id] || []).filter((r) => r.lido && diasEntre(r.em, hoje()) <= 14).map((r) => ({ a, r })));
    // semana de segunda a domingo (a passada, se hoje é segunda)
    const d0 = new Date(); d0.setHours(12, 0, 0, 0); const dow = (d0.getDay() + 6) % 7; d0.setDate(d0.getDate() - dow - (dow === 0 ? 7 : 0));
    const dias = Array.from({ length: 7 }, (_, k) => isoDe(new Date(d0.getTime() + k * 864e5)));
    const xpSem = dias.reduce((s, d) => s + ((G.xpDia || {})[d] || 0), 0);
    const plano = PLANO && PLANO.atualizadoEm ? "O plano foi atualizado pela última vez em " + diaCurto(PLANO.atualizadoEm) + (PLANO.nota ? ": " + PLANO.nota : ".") : "A primeira reunião ainda não aconteceu.";
    el.innerHTML = '<h3>Reunião de segunda · fechamento da semana</h3><div class="esc-sub">De ' + diaCurto(dias[0]) + " a " + diaCurto(dias[6]) + ". É aqui que a semana vira fase concluída.</div>" +
      '<div class="jg-fech-nums"><div><b>' + (xpSem >= 0 ? "+" : "") + nBR(xpSem) + '</b><span>XP na semana</span></div><div><b>' + nBR(doMes("passos")) + '</b><span>passos no mês</span></div><div><b>' + G.sequencia + '</b><span>' + (G.sequencia === 1 ? "dia" : "dias") + ' de sequência</span></div></div>' +
      (destaque ? '<div class="jg-fech-dest">' + mini(destaque, "-44 -104 88 112") + "<div><small>Destaque do mês (até agora)</small><b>" + esc(destaque.nome) + " · " + esc(destaque.papel) + "</b><span>" + sinalN(ga(destaque.id).mes) + " XP em " + nomeMes(mesAtual()) + ". Se fechar o mês na frente, leva o troféu e +100 XP.</span></div></div>" : "") +
      '<div class="jg-sub">Saúde das áreas</div><div class="jg-fech-saude">' + AG.filter((a) => !a.guia && a.ativo).map((a) => '<div><span>' + esc(a.papel) + '</span><div class="jg-barra jg-fina"><i style="width:' + SAUDE[a.id] + "%;background:" + corSaude(SAUDE[a.id]) + '"></i></div></div>').join("") + "</div>" +
      '<div class="jg-sub">Recados esperando a reunião · ' + pend.length + "</div>" +
      (pend.length ? '<ul class="jg-recados">' + pend.map(({ a, r }) => "<li><div><b>" + esc(a.nome) + ":</b> " + esc(r.txt) + "</div><small>" + diaCurto(r.em) + "</small></li>").join("") + "</ul>" : '<div class="esc-vazio">Nenhum recado novo. Deixe um na aba Recados de alguém da equipe.</div>') +
      (lidos.length ? '<div class="jg-sub">Lidos nas últimas reuniões</div><ul class="jg-recados">' + lidos.map(({ a, r }) => "<li><div><b>" + esc(a.nome) + ":</b> " + esc(r.txt) + '</div><small><span class="jg-lido">✓ ' + esc(r.lido) + "</span></small></li>").join("") + "</ul>" : "") +
      '<div class="jg-nota">Toda segunda às 9h, uma rotina do Claude lê esses recados junto com os números da semana, atualiza o Plano 2027 e reescreve as trilhas e as metas das agentes. O computador precisa estar ligado. ' + esc(plano) + "</div>" +
      '<div class="esc-modal-pe"><span></span><div class="esc-acoes"><button class="esc-btn esc-escuro" id="jgFechOk">Começar a semana</button></div></div>';
    document.getElementById("jgModalFech").hidden = false;
    document.getElementById("jgFechOk").onclick = () => { document.getElementById("jgModalFech").hidden = true; chamarReuniao(20000); };
  }
  function mural() {
    const el = document.getElementById("escMural"); if (!el) return;
    const lido = document.getElementById("escLido");
    if (lido) lido.textContent = DADOS ? "atualizado às " + hora(DADOS.lidoEm) : "carregando…";
    const bloco = (tipo, titulo, cor, vazio) => {
      const lista = ITENS.filter((i) => i.tipo === tipo);
      return '<div><h4><span class="esc-dot" style="background:' + cor + '"></span>' + titulo + " · " + lista.length + "</h4>" +
        (lista.length ? '<ul class="esc-itens">' + lista.map((i) => {
          const a = i.quem ? ag(i.quem) : null;
          return '<li class="esc-item ' + (tipo === "atencao" ? "esc-atencao" : "") + '">' +
            (a ? mini(a) : '<span class="esc-pino"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#545454" stroke-width="2" stroke-linecap="round"><path d="M12 17v5"/><path d="M9 10.8V5h6v5.8l2 2.2H7z"/></svg></span>') +
            '<div><div>' + esc(i.texto) + '</div><div class="esc-quem">' + (a ? esc(a.nome) + " · " + esc(a.papel) : "Escritório") + (tipo === "atencao" ? " · resolver vale +15 XP" : "") + "</div></div><span></span></li>";
        }).join("") + "</ul>" : '<div class="esc-vazio">' + vazio + "</div>") + "</div>";
    };
    el.innerHTML = bloco("atencao", "Chamados", "#C4453C", "Nada pedindo atenção agora.") + bloco("insight", "Insights", "#7FA6CC", "Ainda sem insights hoje.");
  }
  function cartoes() {
    const el = document.getElementById("escCards"); if (!el) return;
    el.innerHTML = AG.filter((a) => !a.guia).sort((x, y) => y.ativo - x.ativo).map((a) => { const g = ga(a.id), M = metasDe(a.id), L = trilhaDe(a);
      if (!a.ativo) return '<div class="esc-card vaga"><div class="esc-fig">' + mini(a, "-42 -110 84 116") + '</div><h4>Vaga aberta</h4><div class="esc-papel">' + esc(a.papel) + '</div><div class="jg-card-cargo">' + esc(JOGO.vaga(a.id)) + "</div></div>";
      return '<div class="esc-card" data-id="' + a.id + '"><div class="esc-fig">' + mini(a, "-42 -110 84 116") + "</div>" +
        "<h4>" + esc(a.nome) + '</h4><div class="esc-papel">' + esc(a.papel) + '</div><div class="jg-card-cargo">' + CARGOS[cargoDe(g.xp)][0] + " · " + nBR(g.xp) + " XP" + (funcDoMes() === a ? " 🏆" : "") + "</div>" +
        (risco(a.id) ? '<div class="jg-card-risco">pode cair em ' + plural(risco(a.id), "dia", "dias") + "</div>" : "") +
        '<div class="jg-card-lin"><span>' + (a.guia ? "Jornada" : a.assistente ? "Pendentes" : "Trilha") + "</span><b>" + (a.assistente ? pendentes().length : (G.trilha[a.id] || 0) + "/" + L.length) + '</b></div><div class="jg-card-lin"><span>Metas</span><b>' + M.filter(metaOk).length + "/" + M.length + "</b></div></div>"; }).join("");
    el.querySelectorAll(".esc-card[data-id]").forEach((c) => c.addEventListener("click", () => { abrir(c.dataset.id); JOGO.painel("equipe"); }));
  }
  function interpretarBadges() { AG.forEach((a) => { a.badge = a.ativo ? qtdPend(a.id) : 0; }); }
  function ligar(a, on) {
    a.ativo = on; gravarConfig(); montar();
    if (on) entrar(a); else sair(a);
    interpretarBadges(); AG.forEach(desenharSinal); mural(); numeros(); cartoes();
  }

  // ---------------- personalizar equipe ----------------
  let rascunho = null;

  // ---------------- cores do escritório ----------------
  let temaRasc = null;
  function abrirCores() { temaRasc = Object.assign({}, TEMA); desenharCores(); document.getElementById("escModalCores").hidden = false; }
  function desenharCores() {
    const igual = (t) => PARTES.every(([k]) => String(t[k]).toLowerCase() === String(temaRasc[k]).toLowerCase());
    document.getElementById("escTemas").innerHTML = Object.entries(TEMAS).map(([k, t]) =>
      '<button type="button" class="esc-tema ' + (igual(t) ? "esc-on" : "") + '" data-tema="' + k + '"><i><b style="background:' + t.parede + '"></b><b style="background:' + t.piso + '"></b><b style="background:' + t.mesa + '"></b><b style="background:' + t.cadeira + '"></b></i>' + t.nome + "</button>").join("");
    document.getElementById("escPartes").innerHTML = PARTES.map(([k, rot]) => '<div class="esc-tema-linha esc-campo"><label>' + rot + '</label><div class="esc-cores">' +
      PALETA.map((c) => '<button type="button" class="esc-cor ' + (c.toLowerCase() === String(temaRasc[k]).toLowerCase() ? "esc-on" : "") + '" data-parte="' + k + '" data-cor="' + c + '" style="background:' + c + '"></button>').join("") +
      '<input type="color" data-parte-livre="' + k + '" value="' + temaRasc[k] + '" title="Outra cor"></div></div>').join("");
    const m = document.getElementById("escModalCores");
    m.querySelectorAll("[data-tema]").forEach((b) => (b.onclick = () => { if (!JOGO.podeTema(b.dataset.tema)) return; const t = TEMAS[b.dataset.tema]; PARTES.forEach(([k]) => (temaRasc[k] = t[k])); desenharCores(); }));
    m.querySelectorAll("[data-parte]").forEach((b) => (b.onclick = () => { if (!JOGO.podeCores()) return; temaRasc[b.dataset.parte] = b.dataset.cor; desenharCores(); }));
    m.querySelectorAll("[data-parte-livre]").forEach((i) => (i.oninput = () => { if (!JOGO.E.itens.cores) return; temaRasc[i.dataset.parteLivre] = i.value; previa(); }));
    m.querySelectorAll("[data-parte-livre]").forEach((i) => (i.onchange = () => desenharCores()));
    previa();
  }
  function previa() { desenharSala(document.getElementById("escPrevia"), temaRasc, false); }

  // ---------------- abrir a aba ----------------
  async function atualizar() {
    const b = document.getElementById("escAtualizar"); if (b) { b.disabled = true; b.textContent = "Lendo o painel…"; }
    const [r, p] = await Promise.all([cfgDe("escritorio_recados"), cfgDe("escritorio_plano")]);
    if (r && typeof r === "object") RECADOS = r;
    if (p && typeof p === "object" && (!PLANO || p.versao !== PLANO.versao)) { PLANO = p; aplicarPlano(); }
    await Promise.all([carregarDados(), JOGO.carregar()]);
    if (K.n !== JOGO.E.sala) { medir(JOGO.E.sala); TODOS().forEach(colocar); }
    processarDia(); interpretar();
    AG.forEach((a) => {
      if (!a.ativo || a.fora) return;
      if (a.dormindo && a.ativ === "pc" && !a.path.length) ir(a, "dormindo");
      else if (!a.dormindo && a.ativ === "dormindo" && !a.path.length) ir(a, "pc");
    });
    if (svg) { const r = svg.querySelector(".esc-fixo"); if (r) r.innerHTML = fixo(TEMA); }
    montar(); numeros(); mural(); cartoes(); jornadaCartao(); aberto ? abrir(aberto, true) : lado();
    if (janelaAtual) janelaAtual();
    if (b) { b.disabled = false; b.textContent = "Atualizar"; }
  }
  async function mostrar() {
    if (montado) { atualizar().then(chegar); return; }
    if (carregando) return; carregando = true;
    box.innerHTML = '<div class="esc-vazio">Abrindo o escritório…</div>';
    const [cfg] = await Promise.all([lerConfig(), JOGO.carregar()]);
    medir(JOGO.E.sala); montarEquipe(cfg);
    await lerJogo();
    await carregarDados();
    estrutura();
    processarDia(); interpretar();
    TODOS().forEach(colocar);
    montar(); numeros(); lado(); mural(); cartoes(); jornadaCartao();
    if (!jogoOk) toast("Não consegui ler o progresso do jogo no painel. Ele fica guardado só neste navegador por enquanto.");
    montado = true; carregando = false; colocar(DONA); posicionar(DONA); ordenar(); setTimeout(chegar, 300);
  }
  setInterval(rotina, 3000);
  setInterval(papo, 2600);
  setInterval(() => { if (montado && !aba.hidden && !document.hidden) atualizar(); }, 5 * 60 * 1000);
  requestAnimationFrame(quadro);
  botaoNav.addEventListener("click", mostrar);
  try { if (localStorage.getItem("painelAbaAtiva") === "escritorio") mostrar(); } catch (e) {}
  function redesenhar() { if (!montado) return; if (DONA) DONA.visual = JOGO.E.roupa; const r = svg.querySelector(".esc-fixo"); if (r) r.innerHTML = fixo(TEMA); soOqueTem(); montar(); }
  let viuLe = false;
  function chegar() {
    if (!montado || aba.hidden) return;
    const E = JOGO.E, novos = E.porta.splice(0), xp = E.xpFila.splice(0);
    if (!novos.length && !xp.length) { jornadaCartao(); if (aberto) abrir(aberto, true); else if (!viuLe) { viuLe = true; lado(); } return; }
    viuLe = true; JOGO.salvar();
    if (DONA && E.mesaDona && !DONA.sentado) colocar(DONA);
    novos.forEach((id) => (ag(id).ativo = true));
    if (novos.length) gravarConfig();
    interpretar(); redesenhar();
    novos.forEach((id, i) => { ag(id).fora = true; posicionar(ag(id)); setTimeout(() => entrar(ag(id)), 500 + i * 1400); });
    xp.forEach(([id, n]) => { somaMes("passos", 1); ganharXP(ag(id), n); });
    numeros(); mural(); cartoes(); jornadaCartao(); lado();
  }
  // obra: tapume, poeira e a sala nova aparecendo
  async function obra() {
    const cx = box.querySelector(".esc-sala"), vbA = K.vb.split(" ").map(Number), deCasa = AG.filter(emCasa);
    cx.insertAdjacentHTML("beforeend", '<div class="jogo-obra" role="status"><div><span class="jogo-martelo">🔨</span><b>Obra em andamento</b><small>Cuidado com a tinta fresca</small></div></div>');
    await new Promise((ok) => setTimeout(ok, 2300));
    medir(JOGO.E.sala); TODOS().forEach(colocar); deCasa.forEach((a) => { if (!emCasa(a)) a.fora = true; }); redesenhar();
    const vbB = K.vb.split(" ").map(Number), t0 = performance.now(), dura = matchMedia("(prefers-reduced-motion:reduce)").matches ? 1 : 1100;
    const zoom = () => { const k = Math.min(1, (performance.now() - t0) / dura), s = 1 - Math.pow(1 - k, 3); svg.setAttribute("viewBox", k < 1 ? vbA.map((v, i) => v + (vbB[i] - v) * s).join(" ") : K.vb); if (k < 1) setTimeout(zoom, 16); }; zoom();
    cx.querySelector(".jogo-obra").remove(); confete();
    deCasa.filter((a) => !emCasa(a)).forEach((a, i) => setTimeout(() => entrar(a), 900 + i * 1300));
    numeros(); cartoes(); aberto ? abrir(aberto, true) : lado();
    await new Promise((ok) => setTimeout(ok, 1700));
  }
  // desenho de um tamanho qualquer da sala, pra janela das obras
  // troca por um instante os dados da sala pelos de outra criadora, só com o que é público
  function noStudioDe(v, fn) {
    const E = JOGO.E, C = ["sala", "studio", "itens", "feitas", "areas", "mesaDona"], era = {}, antes = [AG, G, ITENS, DONA, VIS]; C.forEach((k) => (era[k] = E[k]));
    Object.assign(E, { sala: v.sala, studio: v.studio, itens: v.itens, feitas: { o1: v.feitas.o1 }, areas: v.eu ? E.areas : { producao: true, criadora: true }, mesaDona: v.eu ? E.mesaDona : true });
    AG = v.eu ? AG.map((a) => Object.assign({}, a, { path: [], ativ: "pc", dormindo: false })) : PADRAO.map((p, i) => Object.assign({}, p, { ativo: true, mesa: i, path: [], ativ: "pc" })); G = null; ITENS = []; VIS = null;
    DONA = Object.assign({}, v.dona, { id: "dona", dona: true, nome: v.nome, visual: v.roupa || {}, ativo: true, mesa: 7, path: [], ativ: "pc" });
    try { medir(v.sala); return fn(); } finally { Object.assign(E, era); [AG, G, ITENS, DONA, VIS] = antes; medir(E.sala); }
  }
  function visitar(cx, v, entro) {
    const s = document.createElementNS(NS, "svg"), eu = Object.assign({}, DONA, { path: [] }), T = v.eu ? TEMA : TEMAS[v.tema], lista = [];
    const por = (d, html, cls) => { const g = document.createElementNS(NS, "g"); if (cls) g.setAttribute("class", cls); g.innerHTML = html; const o = { d, el: g }; lista.push(o); return o; };
    const gente = (a, x, y, lift) => { const o = por(x + y + 0.05, '<g class="esc-anda"><g class="esc-bob">' + boneco(a, "-v" + nf++) + "</g></g>"); const [sx, sy] = P(x, y); o.el.setAttribute("transform", "translate(" + sx + " " + (sy - lift) + ") scale(.72)"); return o; };
    const rota = noStudioDe(v, () => {
      s.setAttribute("viewBox", K.vb); s.innerHTML = fixo(T); estaticos(T).forEach((it) => por(it.d, it.svg));
      TODOS().filter((a) => a.ativo && !a.guia && !emCasa(a)).forEach((a) => { const L = lugar("mesa", a.mesa, a); if (a.dona && entro) gente(a, K.recebe[0], K.recebe[1], 0); else gente(a, L.p[0], L.p[1], L.sentado ? 11 : 0); });
      return [PORTA.p.slice(), ...PORTA.acc, ...K.visita.acc.slice().reverse(), K.visita.p].map((p) => p.slice());
    });
    const ord = () => lista.sort((a, b) => a.d - b.d).forEach((o) => s.appendChild(o.el)); cx.innerHTML = ""; cx.appendChild(s);
    if (!entro) return ord();
    let [x, y] = rota.shift(); const o = gente(eu, x, y, 0), anda = o.el.querySelector(".esc-anda"), calmo = matchMedia("(prefers-reduced-motion:reduce)").matches; ord(); let t0 = performance.now(), n = 0;
    const passoV = () => {
      if (!s.isConnected) return; const t = performance.now(); let r = calmo ? 999 : Math.min(0.25, (t - t0) / 1000) * 2.6; t0 = t;
      while (r > 0 && rota.length) { const [tx, ty] = rota[0], d = Math.hypot(tx - x, ty - y); if (d <= r) { x = tx; y = ty; r -= d; rota.shift(); } else { x += ((tx - x) / d) * r; y += ((ty - y) / d) * r; r = 0; } }
      const [sx, sy] = P(x, y); o.d = x + y + 0.05; o.el.setAttribute("transform", "translate(" + sx.toFixed(1) + " " + sy.toFixed(1) + ") scale(.72)"); anda.classList.toggle("esc-andando", rota.length > 0);
      if (++n % 6 === 0 || !rota.length) ord(); if (rota.length) setTimeout(passoV, 30);
    }; setTimeout(passoV, 500);
  }
  const parou = async (ok) => { for (let i = 0; i < 80 && !ok(); i++) await new Promise((r) => setTimeout(r, 250)); };
  async function receber(quem) { VIS = Object.assign({ visita: true, ativo: true, path: [], fila: null, ativ: "pc", badge: 0, volta: 0, fala: null, fora: true, x: PORTA.p[0], y: PORTA.p[1] }, quem); redesenhar(); entrar(VIS); await parou(() => !VIS || !VIS.path.length); await new Promise((r) => setTimeout(r, 500)); }
  async function despedir() { if (!VIS) return; sair(VIS); await parou(() => VIS.fora); VIS = null; redesenhar(); }
  function planta3(n, v) {
    if (v) { const s = document.createElementNS(NS, "svg"); noStudioDe(v, () => { s.setAttribute("viewBox", K.vb); s.innerHTML = fixo(TEMAS[v.tema]) + estaticos(TEMAS[v.tema]).sort((a, b) => a.d - b.d).map((x) => x.svg).join(""); }); return s.outerHTML; }
    const E = JOGO.E, antes = E.sala, s = document.createElementNS(NS, "svg"); E.sala = n; espiando = true; medir(n);
    try { s.setAttribute("viewBox", K.vb); s.innerHTML = fixo(TEMA) + estaticos(TEMA).sort((a, b) => a.d - b.d).map((x) => x.svg).join(""); } finally { E.sala = antes; espiando = false; medir(antes); }
    return s.outerHTML;
  }
  // painel Jornada: a trilha da Luma e os recados pra ela
  function jornada() {
    if (!montado) return ""; const a = ag("luma"), i = document.getElementById("jgRecadoTxt"), txt = i && i.closest(".hud-jorn") ? i.value : "";
    setTimeout(() => { const el = document.querySelector(".hud-jorn"); if (!el || !el.firstChild) return; ligarCorpo(a, ga("luma"), el); const t = el.querySelector("#jgRecadoTxt"); if (t && txt) t.value = txt; }, 0);
    return corpoTrilha(a) + '<h3>Recados pra Luma</h3>' + corpoRecados(a);
  }
  function passo() { if (!montado) return null; const L = passosJornada(), n = G.trilha.luma || 0, p = L[n]; return p ? { t: p.t, faz: p.pq, passo: n + 1, passos: L.length } : null; }
  window.ESCRITORIO = { jornada, passo, radar: () => janelaRadar(), pautas: () => (montado ? pautasNovas().length : 0), atualizar, redesenhar, chegar, obra, planta: planta3, peca, lista: () => lado(), visitar, receber, despedir,
    pronto: () => montado && !aba.hidden, quem: (id) => AG.find((a) => a.id === id) || PADRAO.find((a) => a.id === id),
    xp: () => (G && G.xp) || 0, nivel() { return nivelDe(this.xp()) + 1; },
    cargo: (id) => (G && !["luma", "dona", "vis"].includes(id) ? cargoAg(id) : 1), vestir() { if (!montado) return; criarDona(); colocar(DONA); redesenhar(); },
    presente(n) { ganharXP(ag("luma"), n); numeros(); },
    async mostrar(novo) { if (novo && montado) { medir(JOGO.E.sala); criarDona(); TODOS().forEach(colocar); redesenhar(); jornadaCartao(); return; } await mostrar(); },
    tema(k) { TEMA = Object.assign({}, TEMAS[k]); gravarConfig(); redesenhar(); }, desenho: (a) => boneco(a, "-j" + nf++),
    retrato: (id, a, cls) => '<svg class="' + (cls || "") + '" viewBox="-44 -91 88 99" aria-hidden="true">' + boneco(a, "-j" + nf++) + "</svg>" };
})();
