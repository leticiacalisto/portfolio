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
    { id: "faro", nome: "Faro", papel: "Conteúdo e estratégia", cor: "#A9CBEB", tipo: "antena", aba: "cc-brainstorm", rotAba: "Brainstorm", quando: "todo dia, 7h30" },
    { id: "rosa", nome: "Rosa", papel: "Social media", cor: "#E4A2A8", tipo: "laco", aba: "cc-instagram", rotAba: "Instagram", quando: "todo dia de manhã" },
    { id: "mel",  nome: "Mel",  papel: "Comercial", cor: "#EFE6DA", tipo: "alta", aba: "comercial-oportunidades", rotAba: "Oportunidades", quando: "o dia todo" },
    { id: "bia",  nome: "Bia",  papel: "Produção", cor: "#B9B3E6", tipo: "coque", aba: "gp-quadro", rotAba: "Produção", quando: "o dia todo" },
    { id: "nina", nome: "Nina", papel: "Finanças", cor: "#B9D39A", tipo: "broto", aba: "fin-fluxo-caixa", rotAba: "Fluxo de Caixa", quando: "todo dia" },
    { id: "luma", nome: "Luma", papel: "Guia da jornada", cor: "#EBCB86", tipo: "orelhas", aba: null, rotAba: "", quando: "enquanto a jornada durar", guia: true },
    { id: "tati", nome: "Tati", papel: "Assistente", cor: "#9FD3C7", tipo: "bone", aba: "gp-tarefas", rotAba: "Tarefas", quando: "o dia todo", assistente: true },
  ];
  const TEMAS = {
    clean:   { nome: "Clean",   parede: "#FFFFFF", piso: "#F7F7F8", mesa: "#FFFFFF", cadeira: "#E6E7EA", tapete: "#F1F1F3" },
    rosinha: { nome: "Rosinha", parede: "#FBEFF0", piso: "#FFF9F9", mesa: "#FFFFFF", cadeira: "#F3D3D6", tapete: "#F7E1E3" },
    ceu:     { nome: "Céu",     parede: "#EEF5FC", piso: "#F8FBFE", mesa: "#FFFFFF", cadeira: "#CFE4F7", tapete: "#E3EEF9" },
    menta:   { nome: "Menta",   parede: "#EEF6EE", piso: "#FAFCF8", mesa: "#FFFFFF", cadeira: "#D5E8C2", tapete: "#E7F0D6" },
    madeira: { nome: "Madeira", parede: "#F6F1EA", piso: "#E9DCCB", mesa: "#D2B08E", cadeira: "#7A5644", tapete: "#F3EEE9" },
    noite:   { nome: "Noite",   parede: "#34353C", piso: "#3E3F47", mesa: "#55565F", cadeira: "#6A6B74", tapete: "#4A4B53" },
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
      return Object.assign({}, p, { ativo: true }, s ? { nome: s.nome || p.nome, cor: s.cor || p.cor, tipo: s.tipo || p.tipo, ativo: s.ativo !== false } : {},
        { mesa: i, path: [], fila: null, ativ: "pc", badge: 0, update: "Chegando no escritório…", hoje: [], dormindo: false, volta: 0, fala: null });
    });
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
  // Brainstorm, o que foi descartado (a mesma lista da aba Insights) e o "pra depois".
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
      if (dia !== h && new Date().getHours() >= 9) P_.faro.push({ id: "radar-parado:" + h, t: "O radar não rodou hoje", det: "O último foi em " + diaCurto(dia) + ". O computador precisa estar ligado às 7h30.", xp: 0, aba: "cc-insights" }); }
    // teto: no máximo 20 XP por dia por agente
    Object.values(P_).forEach((L) => { let soma = 0; L.forEach((p) => { if (!p.pena) return; const sobra = Math.max(0, 20 - soma); p.pena = Math.min(p.pena, sobra); soma += p.pena; }); });
    PEND = P_;
  }

  // ================= CAMADA DE JOGO =================
  const NIVEIS = [0, 150, 350, 600, 900, 1300, 1800, 2400, 3100, 4000];
  const TITULOS = ["Criadora estreante", "Criadora estreante", "Criadora contratada", "Criadora contratada", "Criadora recorrente", "Criadora recorrente", "Criadora destaque", "Criadora destaque", "Criadora referência", "Criadora referência"];
  const CARGOS = [["Estagiária", 0], ["Júnior", 100], ["Pleno", 300], ["Sênior", 600], ["Diretora", 1000]];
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
  const pautasNovas = () => todasPautas().filter((p) => !statusPauta(p));
  const pendsDe = (id) => (id === "tati" ? [] : (PEND[id] || []).filter((p) => !(p.radar && !pautasNovas().length)));
  const atrasadas = () => TAREFAS.filter((t) => !t.feita && t.data && t.data < hoje());
  const pendentes = () => TAREFAS.filter((t) => !t.feita);
  const qtdPend = (id) => (id === "tati" ? pendentes().length : pendsDe(id).length);
  // O que está fazendo cada agente perder XP todo dia
  function penas(id) {
    const L = pendsDe(id).filter((p) => p.pena).map((p) => [p.t, p.pena]);
    if (id === "tati" && atrasadas().length) L.push([plural(atrasadas().length, "tarefa atrasada", "tarefas atrasadas"), Math.min(20, atrasadas().length * 4)]);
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
      if (caiu.length) aviso.push(caiu.join(" · ") + ". Perdeu os itens do cargo.");
      if (dias === 1) G.sequencia = (G.sequencia || 0) + 1;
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
    const add = (tipo, quem, texto, abaAlvo) => ITENS.push({ tipo, quem, texto, aba: abaAlvo || (quem && ag(quem) ? ag(quem).aba : null) });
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
        dia === h ? ["Li as criadoras da lista", "Atualizei a Central às " + hora(D.central.updated_at)] : [], dia !== h && agora.getHours() >= 9);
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
  function cubo(x, y, z, w, d, h, [top, esq, dir]) {
    return poly([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], esq) +
      poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], dir) +
      poly([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], top);
  }
  const planoY = (x0, y, zt, inner, cls) => { const e = P(x0, y, zt); return '<g ' + (cls ? 'class="' + cls + '" ' : "") + 'transform="matrix(' + C + ',0.5,0,1,' + e[0] + "," + e[1] + ')">' + inner + "</g>"; };
  const planoX = (x, y0, zt, inner) => { const e = P(x, y0, zt); return '<g transform="matrix(' + C + ',-0.5,0,1,' + e[0] + "," + e[1] + ')">' + inner + "</g>"; };
  const circ = (cx, cy, r, z, n = 28) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return P(cx + Math.cos(t) * r, cy + Math.sin(t) * r, z); });
  function tom(hex, p) {
    let n = parseInt(String(hex).slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; const t = p < 0 ? 0 : 255, a = Math.abs(p);
    r = Math.round((t - r) * a + r); g = Math.round((t - g) * a + g); b = Math.round((t - b) * a + b); return "rgb(" + r + "," + g + "," + b + ")";
  }
  const faces = (c) => [c, tom(c, -0.07), tom(c, -0.12)];
  const escuro = (c) => { const n = parseInt(String(c).slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 110; };

  // ---------------- planta da sala ----------------
  const W = 14, D = 10, H = 4.6, CORREDOR = 5.2, FUNDO = 2.2;
  const MESAS = [[4.6, 3.4], [7.0, 3.4], [9.4, 3.4], [11.8, 3.4], [7.0, 6.8], [9.4, 6.8], [11.8, 6.8]];
  const MURAL = [[1.7, 1.45], [2.9, 1.6], [4.1, 1.45]];
  const JANELA = [[8.2, 1.4], [9.3, 1.6], [10.4, 1.4]];
  const CAFE = [[11.7, 1.75], [12.7, 1.95], [13.6, 1.7]];
  const REUNIAO = [
    { p: [2.0, 5.75], acc: [[2.0, 5.2]] }, { p: [3.2, 5.75], acc: [[3.2, 5.2]] }, { p: [1.2, 7.0], acc: [[0.9, 5.2]] }, { p: [4.0, 7.0], acc: [[4.4, 5.2]] },
    { p: [1.75, 8.25], acc: [[0.9, 8.25], [0.9, 5.2]] }, { p: [3.45, 8.25], acc: [[4.4, 8.25], [4.4, 5.2]] }, { p: [2.6, 8.6], acc: [[2.6, 9.2], [4.4, 9.2], [4.4, 5.2]] },
  ];
  const PORTA = { tipo: "porta", p: [0.45, 9.05], acc: [[0.9, 9.05], [0.9, CORREDOR]], sentado: false };
  const TIPO_DE = { pc: "mesa", dormindo: "mesa", mural: "mural", pensando: "janela", cafe: "cafe", reuniao: "reuniao" };
  const LISTA = { mural: MURAL, janela: JANELA, cafe: CAFE, reuniao: REUNIAO };
  function lugar(tipo, i, a) {
    if (tipo === "mesa") { const [dx, dy] = MESAS[a.mesa], p = [dx + 0.75, dy - 0.55];
      return { tipo, i, p, sentado: true, acc: dy < 5 ? [[dx - 0.45, p[1]], [dx - 0.45, CORREDOR]] : [[p[0], CORREDOR]] }; }
    if (tipo === "mural") { const p = MURAL[i]; return { tipo, i, p, acc: [[p[0], CORREDOR]] }; }
    if (tipo === "janela") { const p = JANELA[i]; return { tipo, i, p, acc: [[p[0], FUNDO], [8.95, FUNDO], [8.95, CORREDOR]] }; }
    if (tipo === "cafe") { const p = CAFE[i]; return { tipo, i, p, acc: [[p[0], FUNDO], [11.35, FUNDO], [11.35, CORREDOR]] }; }
    if (tipo === "reuniao") { const r = REUNIAO[i]; return { tipo, i, p: r.p, acc: r.acc }; }
    return PORTA;
  }
  function escolher(tipo, a, evitar) {
    if (tipo === "mesa") return a.mesa;
    const n = LISTA[tipo].length, livres = [];
    for (let i = 0; i < n; i++) { if (i === evitar) continue; if (!AG.some((b) => b !== a && b.ativo && b.alvo && b.alvo.tipo === tipo && b.alvo.i === i)) livres.push(i); }
    return livres.length ? livres[Math.floor(Math.random() * livres.length)] : Math.floor(Math.random() * n);
  }

  // ---------------- bonequinho ----------------
  let nf = 0;
  function boneco(a, suf) {
    const g = "esc-g-" + a.id + (suf || ""), c = a.cor, es = tom(c, -0.22), alto = a.tipo === "alta";
    const ry = alto ? 36 : 27, rx = alto ? 18 : 24, cy = alto ? -40 : -31, t = cy - ry;
    const ac = {
      antena: '<path d="M2 ' + (t + 3) + " Q 4 " + (t - 10) + " 9 " + (t - 17) + '" stroke="' + es + '" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="9.5" cy="' + (t - 19) + '" r="4.6" fill="#F4D77E"/>',
      laco: '<g transform="translate(12 ' + (t + 5) + ') rotate(18)"><ellipse cx="-7" rx="8" ry="5.5" fill="#C9707A"/><ellipse cx="7" rx="8" ry="5.5" fill="#C9707A"/><circle r="3.6" fill="#b35f69"/></g>',
      orelhas: '<ellipse cx="-11" cy="' + (t + 2) + '" rx="6.5" ry="13" transform="rotate(-16 -11 ' + (t + 2) + ')" fill="url(#' + g + ')"/><ellipse cx="11" cy="' + (t + 2) + '" rx="6.5" ry="13" transform="rotate(16 11 ' + (t + 2) + ')" fill="url(#' + g + ')"/>',
      coque: '<circle cx="0" cy="' + (t + 1) + '" r="9" fill="url(#' + g + ')"/><rect x="-6" y="' + (t + 6) + '" width="12" height="3" rx="1.5" fill="#E4A2A8"/>',
      broto: '<path d="M0 ' + (t + 2) + " L0 " + (t - 9) + '" stroke="#6f9a52" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="-6" cy="' + (t - 11) + '" rx="7" ry="4" transform="rotate(-25 -6 ' + (t - 11) + ')" fill="#8DB86B"/><ellipse cx="6" cy="' + (t - 12) + '" rx="7" ry="4" transform="rotate(25 6 ' + (t - 12) + ')" fill="#9cc67a"/>',
      alta: '<path d="M-3 ' + (t + 2) + ' q3 -8 7 -3" stroke="' + es + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
      bone: '<path d="M-17 ' + (t + 12) + " Q -16 " + (t - 4) + " 0 " + (t - 3) + " Q 16 " + (t - 4) + " 17 " + (t + 12) + ' Z" fill="#3A3A3A"/><ellipse cx="13" cy="' + (t + 12) + '" rx="13" ry="3.4" fill="#242424"/>',
      nenhum: "",
    }[a.tipo] || "";
    const atras = a.tipo === "orelhas" || a.tipo === "coque", oy = alto ? cy - 10 : cy - 5;
    return '<defs><radialGradient id="' + g + '" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="' + tom(c, 0.35) + '"/><stop offset=".55" stop-color="' + c + '"/><stop offset="1" stop-color="' + es + '"/></radialGradient></defs>' +
      '<ellipse cx="0" cy="0" rx="' + (rx + 6) + '" ry="6" fill="#14110D" opacity=".08"/>' +
      '<ellipse cx="-9" cy="-4" rx="8" ry="5" fill="' + es + '"/><ellipse cx="9" cy="-4" rx="8" ry="5" fill="' + es + '"/>' +
      (atras ? ac : "") + '<ellipse cx="0" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="url(#' + g + ')"/>' +
      '<ellipse cx="' + (-rx + 1) + '" cy="' + (cy + 8) + '" rx="5.5" ry="10" transform="rotate(18 ' + (-rx + 1) + " " + (cy + 8) + ')" fill="url(#' + g + ')"/>' +
      '<ellipse cx="' + (rx - 1) + '" cy="' + (cy + 8) + '" rx="5.5" ry="10" transform="rotate(-18 ' + (rx - 1) + " " + (cy + 8) + ')" fill="url(#' + g + ')"/>' +
      (atras ? "" : ac) +
      '<ellipse cx="-7" cy="' + oy + '" rx="2.6" ry="3.2" fill="#2a1d17"/><ellipse cx="7" cy="' + oy + '" rx="2.6" ry="3.2" fill="#2a1d17"/>' +
      '<circle cx="-6.2" cy="' + (oy - 1.2) + '" r=".9" fill="#fff"/><circle cx="7.8" cy="' + (oy - 1.2) + '" r=".9" fill="#fff"/>' +
      '<ellipse cx="-13" cy="' + (oy + 6) + '" rx="4" ry="2.4" fill="#e58f95" opacity=".4"/><ellipse cx="13" cy="' + (oy + 6) + '" rx="4" ry="2.4" fill="#e58f95" opacity=".4"/>' +
      '<path d="M-3 ' + (oy + 6) + ' q3 2.6 6 0" stroke="#2a1d17" stroke-width="1.5" fill="none" stroke-linecap="round"/>' +
      skin(a, { rx, cy, ry, oy, t, es });
  }
  // Upgrades de skin por cima do bonequinho
  function skin(a, k) {
    const v = (a.visual || (G && G.ag[a.id] ? G.ag[a.id].visual : null)) || {};
    let s = "";
    if (v.corpo === "cachecol") s += '<path d="M' + (-k.rx + 4) + " " + (k.oy + 13) + " Q 0 " + (k.oy + 20) + " " + (k.rx - 4) + " " + (k.oy + 13) + " L " + (k.rx - 5) + " " + (k.oy + 19) + " Q 0 " + (k.oy + 26) + " " + (-k.rx + 5) + " " + (k.oy + 19) + ' Z" fill="#C4453C"/><rect x="5" y="' + (k.oy + 19) + '" width="6" height="12" rx="2" fill="#A93A32"/>';
    if (v.corpo === "cracha") s += '<path d="M-6 ' + (k.oy + 12) + " L 2 " + (k.oy + 22) + " L 10 " + (k.oy + 12) + '" stroke="#C4453C" stroke-width="1.4" fill="none"/><rect x="-3" y="' + (k.oy + 21) + '" width="10" height="12" rx="1.6" fill="#F4D77E" stroke="#C9A64A" stroke-width="1"/><rect x="-1" y="' + (k.oy + 24) + '" width="6" height="1.6" fill="#C9A64A"/>';
    if (v.rosto === "oculos") s += '<g fill="rgba(255,255,255,.25)" stroke="#2a1d17" stroke-width="1.5"><circle cx="-7" cy="' + k.oy + '" r="5.2"/><circle cx="7" cy="' + k.oy + '" r="5.2"/></g><path d="M-1.8 ' + k.oy + ' h3.6" stroke="#2a1d17" stroke-width="1.5"/>';
    if (v.cabeca === "fone") s += '<path d="M' + (-k.rx + 2) + " " + (k.oy - 2) + " Q 0 " + (k.t - 9) + " " + (k.rx - 2) + " " + (k.oy - 2) + '" stroke="#3A3A3A" stroke-width="3.2" fill="none" stroke-linecap="round"/><rect x="' + (-k.rx - 2) + '" y="' + (k.oy - 6) + '" width="7" height="12" rx="3" fill="#3A3A3A"/><rect x="' + (k.rx - 5) + '" y="' + (k.oy - 6) + '" width="7" height="12" rx="3" fill="#3A3A3A"/>';
    if (v.cabeca === "coroa") s += '<path d="M-10 ' + (k.t + 3) + " L -10 " + (k.t - 8) + " L -5 " + (k.t - 2) + " L 0 " + (k.t - 11) + " L 5 " + (k.t - 2) + " L 10 " + (k.t - 8) + " L 10 " + (k.t + 3) + ' Z" fill="#F4C84E" stroke="#C9A64A" stroke-width="1"/><circle cx="0" cy="' + (k.t - 2) + '" r="1.8" fill="#C4453C"/>';
    return s;
  }
  const altura = (a) => (a.tipo === "alta" || a.tipo === "antena" ? -86 : a.tipo === "broto" ? -80 : -70);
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
  function fixo(T) {
    let s = "";
    const par = T.parede, pis = T.piso;
    s += cubo(-0.3, -0.3, -0.45, W + 0.3, D + 0.3, 0.45, [pis, tom(pis, -0.08), tom(pis, -0.13)]);
    s += cubo(-0.3, -0.3, 0, 0.3, D, H, [tom(par, 0.5), tom(par, -0.1), tom(par, -0.05)]);
    s += cubo(0, -0.3, 0, W, 0.3, H, [tom(par, 0.5), par, tom(par, -0.11)]);
    s += poly([P(0, 0, 0), P(W, 0, 0), P(W, 0, 0.15), P(0, 0, 0.15)], tom(par, -0.06), "");
    s += poly([P(0, 0, 0), P(0, D, 0), P(0, D, 0.15), P(0, 0, 0.15)], tom(par, -0.09), "");
    const linha = tom(pis, -0.035);
    for (let i = 1; i < W; i++) s += '<line x1="' + P(i, 0)[0] + '" y1="' + P(i, 0)[1] + '" x2="' + P(i, D)[0] + '" y2="' + P(i, D)[1] + '" stroke="' + linha + '"/>';
    for (let j = 1; j < D; j++) s += '<line x1="' + P(0, j)[0] + '" y1="' + P(0, j)[1] + '" x2="' + P(W, j)[0] + '" y2="' + P(W, j)[1] + '" stroke="' + linha + '"/>';
    s += poly([P(7.6, 0), P(11.0, 0), P(11.8, 2.6), P(8.4, 2.6)], "#FFFFFF", 'opacity="' + (escuro(pis) ? ".08" : ".7") + '"');
    // mural (post-its = itens do mural de verdade)
    const at = ITENS.filter((i) => i.tipo === "atencao").length, ins = ITENS.filter((i) => i.tipo === "insight").length;
    let m = '<rect width="' + 4.6 * S + '" height="' + 2.4 * S + '" rx="5" fill="#fff" stroke="#E2E3E6" stroke-width="1.5"/><text x="10" y="15" font-family="Poppins" font-weight="600" font-size="7.5" letter-spacing=".6" fill="#14110D">MURAL DO ESCRITÓRIO</text>' +
      '<text x="10" y="28" font-size="5" font-weight="700" fill="#C4453C" font-family="Mulish">ATENÇÃO</text><text x="84" y="28" font-size="5" font-weight="700" fill="#7FA6CC" font-family="Mulish">INSIGHTS</text>';
    for (let k = 0; k < Math.min(at, 8); k++) m += '<rect x="' + (10 + (k % 2) * 34) + '" y="' + (33 + Math.floor(k / 2) * 12) + '" width="30" height="9" rx="2" fill="#F5D7DA"/>';
    for (let k = 0; k < Math.min(ins, 8); k++) m += '<rect x="' + (84 + (k % 2) * 34) + '" y="' + (33 + Math.floor(k / 2) * 12) + '" width="30" height="9" rx="2" fill="#DCEAF7"/>';
    s += planoY(0.8, 0, 3.9, m, "esc-quadro-mural jg-obj");
    s += planoY(5.75, 0, 3.55, radarSvg(), "jg-obj jg-obj-radar");
    s += planoY(7.6, 0, 3.9, '<rect width="' + 3.4 * S + '" height="' + 2.0 * S + '" rx="4" fill="#fff" stroke="#E2E3E6" stroke-width="1.5"/><rect x="5" y="5" width="' + (3.4 * S - 10) + '" height="' + (2.0 * S - 10) + '" rx="2" fill="' + (escuro(par) ? "#2A3550" : "#EAF2F9") + '"/>' +
      (escuro(par) ? '<circle cx="86" cy="18" r="6" fill="#F4E7B8"/><g fill="#fff"><circle cx="24" cy="16" r="1"/><circle cx="50" cy="30" r="1"/><circle cx="70" cy="12" r="1"/><circle cx="34" cy="44" r="1"/></g>'
        : '<g fill="#fff"><ellipse cx="30" cy="22" rx="13" ry="5"/><ellipse cx="40" cy="19" rx="9" ry="6"/><ellipse cx="88" cy="44" rx="10" ry="4"/></g>') +
      '<rect x="' + (1.7 * S - 1.5) + '" y="5" width="3" height="' + (2 * S - 10) + '" fill="#fff"/>');
    s += planoY(13.0, 0, 3.7, '<circle r="11" fill="#fff" stroke="#3A3A3A" stroke-width="2"/><line x1="0" y1="0" x2="0" y2="-7" stroke="#3A3A3A" stroke-width="1.8" stroke-linecap="round"/><line x1="0" y1="0" x2="5" y2="2" stroke="#3A3A3A" stroke-width="1.8" stroke-linecap="round"/>');
    s += planoX(0, 7.6, 3.4, '<rect width="' + 2.9 * S + '" height="' + 1.6 * S + '" rx="4" fill="#2B2B2E"/><text x="9" y="15" font-family="Poppins" font-weight="600" font-size="7" fill="#fff" letter-spacing=".4">REUNIÃO DE PAUTA</text><text x="9" y="25" font-family="Mulish" font-size="5.5" fill="#B7B2AA">toda segunda, 9h</text>' +
      '<rect x="9" y="33" width="40" height="3" rx="1.5" fill="#E4A2A8"/><rect x="9" y="39" width="58" height="3" rx="1.5" fill="#A9CBEB"/><rect x="9" y="45" width="30" height="3" rx="1.5" fill="#B9D39A"/>').replace("<g ", '<g class="jg-obj jg-obj-reuniao" ');
    const porta = tom(par, -0.08);
    s += planoX(0, 9.75, 2.9, '<rect width="' + 1.4 * S + '" height="' + 2.9 * S + '" rx="3" fill="' + porta + '" stroke="' + tom(par, -0.14) + '"/><rect x="5" y="5" width="' + (1.4 * S - 10) + '" height="' + 1.3 * S + '" rx="2" fill="' + tom(par, -0.03) + '"/><rect x="5" y="' + (1.45 * S + 5) + '" width="' + (1.4 * S - 10) + '" height="' + 1.3 * S + '" rx="2" fill="' + tom(par, -0.03) + '"/><circle cx="' + (1.4 * S - 9) + '" cy="' + 1.45 * S + '" r="2.6" fill="#3A3A3A"/>');
    s += poly(circ(2.6, 7.0, 1.9, 0, 36), T.tapete, 'stroke="' + tom(T.tapete, -0.05) + '"');
    return s;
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
  function cadeira(i, T) { const [x, y] = MESAS[i], f = faces(T.cadeira); return cubo(x + 0.47, y - 1.02, 0.4, 0.56, 0.1, 0.72, f) + cubo(x + 0.45, y - 0.95, 0.38, 0.6, 0.55, 0.07, f) + cubo(x + 0.72, y - 0.7, 0, 0.06, 0.06, 0.38, f); }
  const NOTE = ["#4A4A4D", "#3A3A3A", "#2F2F31"];
  function mesa(i, T) {
    const [x, y] = MESAS[i], dono = AG.find((a) => a.mesa === i), on = dono && dono.ativo, f = faces(T.mesa);
    let s = cubo(x, y, 0, 0.08, 0.9, 0.82, f) + cubo(x + 1.42, y, 0, 0.08, 0.9, 0.82, f) + cubo(x + 0.08, y + 0.8, 0.25, 1.34, 0.05, 0.57, f);
    const corNome = on ? (escuro(T.mesa) ? "#FFFFFF" : "#14110D") : "#B7B2AA";
    s += planoY(x + 0.08, y + 0.85, 0.82, '<text x="' + (1.34 * S) / 2 + '" y="' + ((0.57 * S) / 2 + 3) + '" text-anchor="middle" font-family="Poppins" font-weight="600" font-size="7" letter-spacing=".6" fill="' + corNome + '">' + esc((dono ? dono.nome : "MESA LIVRE").toUpperCase()) + "</text>");
    s += cubo(x, y, 0.82, 1.5, 0.9, 0.07, f);
    const t = P(x + 0.75, y + 0.45, 1.25);
    s += '<ellipse data-brilho="' + i + '" cx="' + t[0] + '" cy="' + (t[1] - 6) + '" rx="24" ry="14" fill="#DCEBFA" opacity="0" style="transition:opacity .6s"/>';
    s += cubo(x + 0.45, y + 0.2, 0.89, 0.6, 0.42, 0.03, ["#E1E2E5", "#CFD0D4", "#C4C5CA"]);
    if (on) { s += cubo(x + 0.45, y + 0.6, 0.92, 0.6, 0.035, 0.4, NOTE); const c = P(x + 0.75, y + 0.635, 1.12); s += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="2" fill="#6A6A6E"/>'; }
    else s += cubo(x + 0.45, y + 0.2, 0.92, 0.6, 0.42, 0.02, NOTE);
    if (i % 2 === 0) { s += cubo(x + 1.12, y + 0.25, 0.89, 0.18, 0.18, 0.16, ["#fff", "#EDEEF0", "#E2E3E6"]); const c = P(x + 1.21, y + 0.34, 1.1);
      s += '<ellipse cx="' + (c[0] - 3) + '" cy="' + (c[1] - 4) + '" rx="3" ry="6" fill="#9cc67a" transform="rotate(-20 ' + (c[0] - 3) + " " + (c[1] - 4) + ')"/><ellipse cx="' + (c[0] + 3) + '" cy="' + (c[1] - 4) + '" rx="3" ry="6" fill="#8DB86B" transform="rotate(20 ' + (c[0] + 3) + " " + (c[1] - 4) + ')"/>'; }
    else s += cubo(x + 1.15, y + 0.3, 0.89, 0.13, 0.13, 0.14, ["#fff", "#EDEEF0", "#E2E3E6"]);
    // itens que o agente ganhou
    const g = dono && G ? G.ag[dono.id] : null;
    if (on && g) {
      if (g.visual && g.visual.mesa === "caneca") { s += cubo(x + 0.12, y + 0.3, 0.89, 0.15, 0.15, 0.17, faces(dono.cor)); }
      if (g.visual && g.visual.mesa === "luminaria") { s += cubo(x + 0.18, y + 0.2, 0.89, 0.04, 0.04, 0.55, ["#3A3A3A", "#2F2F31", "#2A2A2C"]) + cubo(x + 0.1, y + 0.12, 1.4, 0.26, 0.2, 0.08, ["#F4D77E", "#E3C46A", "#D6B65C"]); }
      if (dono.assistente) { const n = Math.min(5, pendentes().length); for (let k = 0; k < n; k++) s += cubo(x + 1.0 - (k % 2) * 0.03, y + 0.5, 0.89 + k * 0.035, 0.36, 0.3, 0.03, ["#FFFFFF", "#ECEDEF", "#E2E3E6"]); }
      if (G.ag && funcDoMes() === dono) { const b = P(x + 0.3, y + 0.62, 0.89); s += cubo(x + 0.2, y + 0.52, 0.89, 0.2, 0.2, 0.06, ["#C9A64A", "#B8953C", "#A88834"]) +
        '<g transform="translate(' + b[0] + " " + (b[1] - 3) + ')"><rect x="-1.2" y="-8" width="2.4" height="6" fill="#E0B53F"/><path d="M-6 -17 h12 q0 9 -6 9 q-6 0 -6 -9z" fill="#F4C84E" stroke="#C9A64A" stroke-width=".8"/><path d="M-6 -15 q-4 0 -3 3 q1 2 3.5 1.5 M6 -15 q4 0 3 3 q-1 2 -3.5 1.5" stroke="#C9A64A" stroke-width="1" fill="none"/></g>'; }
    }
    return s;
  }
  function planta(x, y, k = 1) {
    const b = P(x, y, 0.62 * k);
    return cubo(x - 0.28, y - 0.28, 0, 0.56, 0.56, 0.62 * k, ["#F4F4F6", "#E2E3E6", "#D6D7DB"]) +
      '<g transform="translate(' + b[0] + " " + b[1] + ')"><ellipse cx="-9" cy="-13" rx="8" ry="15" transform="rotate(-28 -9 -13)" fill="#8DB86B"/><ellipse cx="9" cy="-15" rx="8" ry="16" transform="rotate(26 9 -15)" fill="#7aa85a"/><ellipse cx="0" cy="-22" rx="7.5" ry="17" fill="#9cc67a"/></g>';
  }
  function estaticos(T) {
    const L = [], fm = faces(T.mesa);
    MESAS.forEach((m, i) => { L.push({ d: m[0] + 0.75 + m[1] - 0.98, svg: cadeira(i, T) }); L.push({ d: m[0] + 0.75 + m[1] + 0.45, svg: mesa(i, T) }); });
    const pe = P(2.6, 7.0, 0), tp = P(2.6, 7.0, 0.74);
    L.push({ d: 9.6, svg: poly(circ(2.6, 7.0, 0.4, 0), tom(T.mesa, -0.1)) + '<rect x="' + (pe[0] - 2.5) + '" y="' + tp[1] + '" width="5" height="' + (pe[1] - tp[1]) + '" fill="' + tom(T.mesa, -0.16) + '"/>' +
      poly(circ(2.6, 7.0, 1.0, 0.72), tom(T.mesa, -0.12), "") + poly(circ(2.6, 7.0, 1.0, 0.8), T.mesa) });
    L.push({ d: 13.6, svg: cubo(12.1, 0.15, 0, 1.75, 0.8, 1.0, fm) + cubo(12.1, 0.15, 1.0, 1.75, 0.8, 0.06, ["#E9DCCB", "#DCCBB6", "#D1BEA6"]) +
      cubo(12.3, 0.25, 1.06, 0.5, 0.45, 0.55, NOTE) + cubo(13.0, 0.45, 1.06, 0.16, 0.16, 0.16, ["#fff", "#EDEEF0", "#E2E3E6"]) + cubo(13.35, 0.5, 1.06, 0.16, 0.16, 0.16, ["#F5D7DA", "#E9C3C7", "#DDB3B8"]) });
    L.push({ d: 1.2, svg: planta(0.6, 0.6) });
    L.push({ d: 6.8, svg: planta(6.6, 0.55) });
    L.push({ d: 3.9, svg: planta(0.55, 3.4, 0.9) });
    L.push({ d: 22.6, svg: planta(13.4, 9.4, 1.1) });
    return L;
  }
  function etiqueta(x, y, cor, tit, sub) {
    const w = Math.max(tit.length * 6.1, sub.length * 5) + 30;
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="32" rx="9" fill="#fff" stroke="rgba(20,17,13,.12)"/><circle cx="' + (x + 12) + '" cy="' + (y + 11.5) + '" r="3.4" fill="' + cor + '"/>' +
      '<text x="' + (x + 21) + '" y="' + (y + 14.5) + '" font-size="10.5" font-weight="700" fill="#14110D" font-family="Mulish">' + tit + "</text>" +
      '<text x="' + (x + 21) + '" y="' + (y + 26) + '" font-size="9" fill="#545454" font-family="Mulish">' + sub + "</text>";
  }
  function rotulos() {
    const e = (p, dx, dy, ...r) => { const q = P(...p); return etiqueta(q[0] + dx, q[1] + dy, ...r); };
    const n = G ? pautasNovas().length : 0;
    return '<g class="esc-quadro-mural jg-obj">' + e([3.1, 0, 3.9], -40, -42, "#C4453C", "Mural", "clica pra ver os números") + "</g>" +
      '<g class="jg-obj jg-obj-radar">' + e([6.5, 0, 2.05], -44, 4, "#7FA6CC", "Radar de pautas", n ? plural(n, "pauta pra decidir", "pautas pra decidir") : "tudo decidido") + "</g>" +
      e([9.4, 0, 3.9], -50, -42, ATIV.pensando.cor, "Janela", "pra pensar com calma") +
      '<g class="jg-obj jg-obj-reuniao">' + e([0, 6.2, 3.4], -112, -50, ATIV.reuniao.cor, "Sala de reunião", "toda segunda, 9h") + "</g>" +
      e([12.9, 0.5, 1.6], -118, -70, ATIV.cafe.cor, "Cantinho do café", "pausa e papo");
  }
  function desenharSala(svgEl, T, comAgentes) {
    svgEl.innerHTML = '<g class="esc-fixo">' + fixo(T) + '</g><g class="esc-cena"></g>' + (comAgentes ? '<g class="esc-rotulos">' + rotulos() + "</g>" : "");
    const cena = svgEl.querySelector(".esc-cena"), lista = [];
    estaticos(T).forEach((it, k) => { const g = document.createElementNS(NS, "g"); g.innerHTML = it.svg; g.dataset.k = "s" + k; cena.appendChild(g); lista.push({ d: () => it.d, el: g }); });
    return { cena, lista };
  }
  function montar() {
    const r = desenharSala(svg, TEMA, true);
    itens = r.lista; ordemAtual = "";
    AG.forEach((a) => {
      const g = document.createElementNS(NS, "g"); g.setAttribute("class", "esc-ag"); g.dataset.k = a.id;
      g.innerHTML = '<title></title><g class="esc-anda"><g class="esc-bob">' + boneco(a) + '</g></g><g class="esc-sinal"></g>';
      g.addEventListener("click", () => janelaPend(a)); r.cena.appendChild(g); a.el = g;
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
  function luzes() { if (!svg) return; AG.forEach((a) => { const b = svg.querySelector('[data-brilho="' + a.mesa + '"]'); if (b) b.setAttribute("opacity", a.ativo && !a.fora && a.ativ === "pc" && !a.path.length && a.alvo && a.alvo.tipo === "mesa" ? 0.75 : 0); }); }

  // ---------------- movimento ----------------
  function colocar(a) {
    a.path = []; a.fila = null; a.saindo = false;
    if (!a.ativo) { a.fora = true; a.alvo = null; a.onde = PORTA; [a.x, a.y] = PORTA.p; return; }
    a.ativ = a.dormindo ? "dormindo" : "pc";
    const L = lugar("mesa", a.mesa, a);
    a.alvo = L; a.onde = L; [a.x, a.y] = L.p; a.sentado = true; a.fora = false;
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
  function entrar(a) { a.fora = false; a.saindo = false; a.onde = PORTA; [a.x, a.y] = PORTA.p; a.path = []; a.volta = 0; ir(a, a.dormindo ? "dormindo" : "pc"); }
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
      AG.forEach((a) => {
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
    if (d.getDay() === 1 && d.getHours() === 9 && d.getMinutes() < 40 && reuniaoAte < agora) {
      const fim = new Date(d); fim.setMinutes(40, 0, 0); chamarReuniao(fim.getTime() - agora); return;
    }
    // quem já passou o tempo fora volta pra mesa
    AG.forEach((a) => { if (livre(a) && a.volta && agora > a.volta) { a.volta = 0; ir(a, a.dormindo ? "dormindo" : "pc"); } });
    if (reuniaoAte > agora) return;
    const ativos = AG.filter((a) => a.ativo && !a.fora);
    const fora = ativos.filter((a) => a.ativ !== "pc" && a.ativ !== "dormindo").length;
    const naMesa = ativos.filter((a) => livre(a) && a.ativ === "pc" && !a.badge);
    if (fora >= 2 || !naMesa.length || Math.random() > 0.3) return;
    const r = Math.random();
    if (r < 0.5 && naMesa.length >= 2 && !ativos.some((a) => a.ativ === "cafe")) {
      const um = sorteia(naMesa), dois = sorteia(naMesa.filter((a) => a !== um)), ate = agora + 16000 + Math.random() * 10000;
      [um, dois].forEach((a) => { a.volta = ate; ir(a, "cafe"); });
    } else if (r < 0.75) { const a = sorteia(naMesa); a.volta = agora + 9000 + Math.random() * 6000; ir(a, "mural"); }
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
    AG.filter((a) => a.ativo && !a.fora).forEach((a) => { a.volta = reuniaoAte; ir(a, "reuniao"); });
  }

  // ---------------- interface ----------------
  const ag = (id) => AG.find((a) => a.id === id);
  const fraseDe = (a) => (!a.ativo ? ATIV.fora : ATIV[a.ativ]);
  function faz(a) {
    if (a.saindo) return "saindo pela porta…";
    if (!a.ativo || a.fora) return "fora do escritório";
    if (a.path.length) return "indo: " + ATIV[a.ativ].frase;
    return ATIV[a.ativ].frase;
  }
  let tUi = null;
  function mudou(a) {
    desenharSinal(a); luzes();
    clearTimeout(tUi);
    tUi = setTimeout(() => { if (aberto) { if (abaDet === "agora") abrir(aberto, true); } else lado(); }, 60);
  }
  function estrutura() {
    box.innerHTML =
      '<div class="esc-barra"><p>Sua equipe, cada uma cuidando de uma área do negócio. Clica nas coisas da sala e nas agentes.</p>' +
      '<div class="esc-acoes"><button class="esc-btn" id="escAtualizar">Atualizar</button><button class="esc-btn" id="escCores">Cores do escritório</button><button class="esc-btn" id="escPers">Personalizar equipe</button>' +
      '<button class="esc-btn esc-escuro" id="escFechamento">Reunião de segunda</button></div></div>' +
      '<div class="jg-jogador" id="jgJogador"></div>' +
      '<div class="jg-saude" id="escNumeros"></div>' +
      '<div class="esc-grade"><div class="esc-sala"><svg id="escSala" viewBox="-318 -205 750 630" xmlns="' + NS + '"></svg><div class="jg-confete" id="jgConfete"></div>' +
      '<div class="jg-ferramentas">' +
        '<button data-ferr="livro" title="Livro de conquistas"><svg viewBox="0 0 24 24"><path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v15H5.5C4.7 19 4 18.3 4 17.5z" fill="#E4A2A8"/><path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H13v15h5.5c.8 0 1.5-.7 1.5-1.5z" fill="#F4C84E"/><path d="M12 4v16" stroke="#7A5644" stroke-width="1.6"/></svg><span>Conquistas</span></button>' +
        '<button data-ferr="mural" title="Os números do painel"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3" fill="#EAF2F9"/><path d="M7 16v-4M11 16V8M15 16v-6M19 16v-2" stroke="#3F6E99" stroke-width="2.2" stroke-linecap="round"/></svg><span>Números</span></button>' +
        '<button data-ferr="radar" title="Radar de pautas"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#EAF2F9" stroke="#A9CBEB" stroke-width="1.5"/><path d="M12 12L20 9A9 9 0 0 0 16 4z" fill="#7FA6CC"/><circle cx="8" cy="14" r="1.6" fill="#C4453C"/></svg><span>Radar</span></button>' +
        '<button data-ferr="reuniao" title="Reunião de segunda"><svg viewBox="0 0 24 24"><ellipse cx="12" cy="14" rx="9" ry="5" fill="#B9B3E6"/><circle cx="6" cy="8" r="2.4" fill="#E4A2A8"/><circle cx="12" cy="6.5" r="2.4" fill="#A9CBEB"/><circle cx="18" cy="8" r="2.4" fill="#B9D39A"/></svg><span>Reunião</span></button>' +
      "</div>" +
      '<div class="jg-janela" id="jgJanela" hidden><div class="jg-jan-topo" id="jgJanTopo"><b id="jgJanTit"></b><button id="jgJanX" title="Fechar">×</button></div><div class="jg-jan-corpo" id="jgJanCorpo"></div></div>' +
      '<div class="jg-livro-fundo" id="jgLivro" hidden></div>' +
      '</div><div class="esc-lado" id="escLado"></div></div>' +
      '<div class="esc-cartao jg-jornada" id="jgJornada"></div>' +
      '<div class="esc-cartao" id="escMuralCartao"><h3>Mural do escritório <small id="escLido"></small></h3><div class="esc-mural" id="escMural"></div></div>' +
      '<div class="esc-cartao"><h3>A equipe <small>clica numa agente pra ver a trilha, as metas e a carreira dela</small></h3><div class="esc-cards" id="escCards"></div></div>' +
      '<div class="jg-toast" id="jgToast" hidden></div>' +
      '<div class="esc-overlay" id="jgModalProvador" hidden><div class="esc-modal"><h3 id="jgProvTit">Provador</h3><div class="esc-sub" id="jgProvSub"></div><div class="jg-prov" id="jgProv"></div>' +
      '<div class="esc-modal-pe"><span></span><div class="esc-acoes"><button class="esc-btn" id="jgProvCancelar">Cancelar</button><button class="esc-btn esc-escuro" id="jgProvSalvar">Vestir</button></div></div></div></div>' +
      '<div class="esc-overlay" id="jgModalFech" hidden><div class="esc-modal" id="jgFech"></div></div>' +
      '<div class="esc-overlay" id="escModalEquipe" hidden><div class="esc-modal"><h3>Personalizar equipe</h3><div class="esc-sub">Troca o nome, a cor e o acessório, e liga ou desliga cada agente. Quem é desligado sai pela porta e a mesa fica vazia.</div><div id="escLinhas"></div>' +
      '<div class="esc-modal-pe"><button class="esc-btn" id="escEqPadrao">Voltar ao padrão</button><div class="esc-acoes"><button class="esc-btn" id="escEqCancelar">Cancelar</button><button class="esc-btn esc-escuro" id="escEqSalvar">Salvar</button></div></div></div></div>' +
      '<div class="esc-overlay" id="escModalCores" hidden><div class="esc-modal"><h3>Cores do escritório</h3><div class="esc-sub">Escolhe um tema pronto ou pinta cada parte do seu jeito.</div>' +
      '<div class="esc-temas" id="escTemas"></div><div class="esc-tema-grade"><div id="escPartes"></div><div class="esc-previa"><svg id="escPrevia" viewBox="-318 -205 750 630" xmlns="' + NS + '"></svg></div></div>' +
      '<div class="esc-modal-pe"><span></span><div class="esc-acoes"><button class="esc-btn" id="escCorCancelar">Cancelar</button><button class="esc-btn esc-escuro" id="escCorSalvar">Salvar cores</button></div></div></div></div>';
    svg = document.getElementById("escSala");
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
    document.getElementById("escPers").onclick = abrirEquipe;
    document.getElementById("escCores").onclick = abrirCores;
    document.getElementById("escEqCancelar").onclick = () => (document.getElementById("escModalEquipe").hidden = true);
    document.getElementById("escEqPadrao").onclick = () => { rascunho = PADRAO.map((p) => ({ id: p.id, nome: p.nome, cor: p.cor, tipo: p.tipo, ativo: true, papel: p.papel })); desenharLinhas(); };
    document.getElementById("escEqSalvar").onclick = salvarEquipe;
    document.getElementById("escCorCancelar").onclick = () => { document.getElementById("escModalCores").hidden = true; };
    document.getElementById("escCorSalvar").onclick = () => { TEMA = Object.assign({}, temaRasc); gravarConfig(); montar(); document.getElementById("escModalCores").hidden = true; };
    document.getElementById("jgProvCancelar").onclick = () => (document.getElementById("jgModalProvador").hidden = true);
    document.getElementById("jgProvSalvar").onclick = salvarProvador;
  }

  // ---------- barra do jogador + saúde das áreas ----------
  function jogador() {
    const el = document.getElementById("jgJogador"); if (!el) return;
    const n = nivelDe(G.xp), ini = NIVEIS[n], fim = NIVEIS[n + 1] || NIVEIS[n] + 1000, pct = Math.min(100, ((G.xp - ini) / (fim - ini)) * 100);
    el.innerHTML = '<div class="jg-nivel"><span>' + (n + 1) + '</span></div>' +
      '<div class="jg-xp"><div class="jg-xp-tit"><b>Nível ' + (n + 1) + " · " + TITULOS[n] + '</b><small>' + nBR(G.xp) + " / " + nBR(fim) + ' XP</small></div>' +
      '<div class="jg-barra"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
      '<div class="jg-dica">Faltam ' + nBR(fim - G.xp) + " XP pro nível " + (n + 2) + "." + (AG.some((a) => penaDia(a.id)) ? ' <span class="jg-perde">Atrasos estão tirando ' + AG.reduce((s, a) => s + penaDia(a.id), 0) + " XP por dia.</span>" : "") + '</div></div>' +
      (() => { const f = funcDoMes(); return '<div class="jg-func">' + mini(f, "-44 -110 88 118") + '<div><small>Funcionária do mês</small><b>' + esc(f.nome) + "</b><span>" + sinalN(ga(f.id).mes) + " XP em " + nomeMes(mesAtual()) + "</span></div></div>"; })() +
      '<div class="jg-seq"><b>' + plural(G.sequencia, "dia", "dias") + '</b><small>de sequência</small><div class="jg-folgas">' + Array.from({ length: 3 }, (_, i) => '<i class="' + (i < G.folgas ? "on" : "") + '"></i>').join("") + '</div><small>' + G.folgas + " folgas guardadas</small></div>";
  }
  const corSaude = (v) => (v >= 80 ? "#2D7A4F" : v >= 60 ? "#7FA6CC" : v >= 45 ? "#D9A441" : "#C4453C");
  const palavraSaude = (v) => (v >= 80 ? "Ótima" : v >= 60 ? "Boa" : v >= 45 ? "Atenção" : "Precisa de ti");
  function numeros() {
    jogador();
    const el = document.getElementById("escNumeros"); if (!el) return;
    el.innerHTML = AG.filter((a) => !a.guia).map((a) => { const v = SAUDE[a.id] || 0;
      return '<button class="jg-area" data-id="' + a.id + '">' + mini(a) + '<div class="jg-area-txt"><div class="jg-area-tit"><b>' + esc(a.papel) + "</b><span style=\"color:" + corSaude(v) + '">' + palavraSaude(v) + '</span></div>' +
        '<div class="jg-barra jg-fina"><i style="width:' + v + "%;background:" + corSaude(v) + '"></i></div></div></button>'; }).join("");
    el.querySelectorAll("[data-id]").forEach((b) => (b.onclick = () => abrir(b.dataset.id)));
  }

  // ---------- painel lateral ----------
  let abaDet = "trilha";
  function lado() {
    aberto = null;
    const el = document.getElementById("escLado"); if (!el) return;
    el.innerHTML = '<h3>Agora <small>ao vivo</small></h3><ul class="esc-agora">' +
      AG.map((a) => { const c = CARGOS[cargoAg(a.id)][0], r = risco(a.id);
        return '<li class="' + (a.ativo ? "" : "esc-off") + '" data-id="' + a.id + '">' + mini(a) + '<div style="min-width:0"><b>' + esc(a.nome) + ' <span class="jg-cargo-mini">' + c + '</span></b><div class="esc-faz">' + (r ? '<span class="jg-perde">pode cair de cargo em ' + plural(r, "dia", "dias") + "</span>" : a.guia ? "tem uma missão pra ti" : faz(a)) + "</div></div>" +
          (a.ativo && a.badge ? '<span class="esc-badge">' + a.badge + "</span>" : a.guia ? '<span class="jg-losango">!</span>' : "") + "</li>"; }).join("") + "</ul>";
    el.querySelectorAll("[data-id]").forEach((li) => li.addEventListener("click", () => abrir(li.dataset.id)));
  }
  const estrelasHtml = (n) => '<span class="jg-estrelas">' + "★".repeat(Math.min(n, 12)) + "</span>";
  function abrir(id, manter) {
    aberto = id; const a = ag(id), g = ga(id), el = document.getElementById("escLado");
    if (!manter && a.guia) abaDet = "trilha";
    const cg = cargoDe(g.xp), P_ = penas(id), r = risco(id);
    const abas = [["trilha", a.guia ? "Jornada" : a.assistente ? "Tarefas" : "Trilha"], ["metas", "Metas"], ["carreira", "Carreira"], ["recados", "Recados"], ["agora", "Agora"]];
    el.innerHTML = '<button class="esc-voltar" id="escVoltar">← ver a equipe toda</button>' +
      '<div class="esc-det-topo">' + mini(a, "-44 -104 88 112") + '<div><div class="esc-det-nome">' + esc(a.nome) + '</div><div class="esc-det-papel">' + esc(a.papel) + '</div>' +
      '<span class="jg-cargo">' + CARGOS[cg][0] + "</span> " + '<span class="jg-xp-ag">' + nBR(g.xp) + " XP</span>" + (g.vezes ? ' <span class="jg-estrelas" title="Vezes que foi funcionária do mês">' + "🏆".repeat(Math.min(g.vezes, 5)) + "</span>" : "") + "</div></div>" +
      '<div class="esc-recado">' + esc(a.update) + "</div>" +
      (P_.length ? '<div class="jg-pena"><b>Perdendo ' + penaDia(id) + " XP por dia</b>" + P_.map((p) => "<div>−" + p[1] + " · " + esc(p[0]) + "</div>").join("") + (r ? "<div class=\"jg-pena-risco\">Se continuar assim, cai pra " + CARGOS[cg - 1][0] + " em " + plural(r, "dia", "dias") + " e perde os itens do cargo.</div>" : "") + "</div>" : "") +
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
  function corpoTarefas() {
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
      '<div class="jg-nota">' + (cg ? "Se o XP ficar abaixo de " + nBR(base) + ", ela cai pra " + CARGOS[cg - 1][0] + " e perde os itens desse cargo." : "Ela ainda está no primeiro cargo, então não tem pra onde cair.") + "</div>" +
      '<div class="jg-sub">Itens liberados</div><div class="jg-itens">' + ITENS_SKIN.map((it) => '<span class="' + (it.cargo <= cg ? "on" : "") + '">' + (it.cargo <= cg ? "" : "🔒 ") + esc(it.nome) + (it.cargo <= cg ? "" : " · " + CARGOS[it.cargo][0]) + "</span>").join("") + "</div>" +
      '<div class="jg-passo-btns"><button class="esc-btn esc-escuro" id="jgProvador">Abrir o provador</button></div>';
  }
  function corpoRecados(a) {
    const L = RECADOS[a.id] || [];
    return '<div class="jg-sub">Deixa aqui o que mudou. Na reunião de segunda, o Claude lê os recados e atualiza a trilha e as metas da ' + esc(a.nome) + ".</div>" +
      '<textarea id="jgRecadoTxt" rows="3" placeholder="Ex.: a turma fundadora vai ficar pra fevereiro"></textarea><div class="jg-passo-btns"><button class="esc-btn esc-escuro" id="jgRecadoOk">Deixar recado</button></div>' +
      (L.length ? '<ul class="jg-recados">' + L.slice().reverse().map((r) => '<li><div>' + esc(r.txt) + '</div><small>' + diaCurto(r.em) + " · " + (r.lido ? '<span class="jg-lido">✓ ' + esc(r.lido) + "</span>" : "esperando a reunião de segunda") + "</small></li>").join("") + "</ul>" : '<div class="esc-vazio">Nenhum recado ainda.</div>');
  }
  function corpoAgora(a) {
    const meus = ITENS.filter((i) => i.quem === a.id);
    return (a.hoje.length ? '<div class="esc-rot">Hoje eu fiz</div><ul class="esc-lista">' + a.hoje.map((h) => "<li>" + esc(h) + "</li>").join("") + "</ul>" : "") +
      (meus.length ? '<div class="esc-rot">No mural</div><ul class="esc-lista">' + meus.map((i) => "<li>" + (i.tipo === "atencao" ? "⚠ " : "") + esc(i.texto) + "</li>").join("") + "</ul>" : "") +
      '<div class="esc-rot">Mandar pra</div><div class="esc-chips">' + ["pc", "reuniao", "mural", "pensando", "cafe"].map((k) => '<button class="esc-chip ' + (a.ativ === k ? "esc-on" : "") + '" data-ir="' + k + '">' + ATIV[k].nome + "</button>").join("") + "</div>";
  }
  function ligarCorpo(a, g) {
    const el = document.getElementById("escLado"), q = (s) => el.querySelector(s);
    if (q("#jgConcluir")) q("#jgConcluir").onclick = () => concluir(a);
    if (q("#jgTarOk")) {
      const add = () => { const t = q("#jgTarTxt").value.trim(); if (!t) return;
        novaTarefa(t, q("#jgTarData").value || null).then(() => { reTati(a); toast("A Tati anotou: “" + t + "”."); }); };
      q("#jgTarOk").onclick = add; q("#jgTarTxt").onkeydown = (e) => { if (e.key === "Enter") add(); };
    }
    el.querySelectorAll("[data-tar]").forEach((b) => (b.onclick = () => { b.disabled = true; marcarTarefa(a, b.dataset.tar).then(() => reTati(a)); }));
    if (q("[data-ir-aba]")) q("[data-ir-aba]").onclick = () => { const p = trilhaDe(a)[G.trilha[a.id] || 0]; irAba(abaDoPasso(p) || a.aba); };
    if (q("#jgProvador")) q("#jgProvador").onclick = () => provador(a);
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
      c.querySelectorAll("[data-aba-real]").forEach((b) => (b.onclick = () => { if (b.dataset.abaReal) { fecharJanela(); irAba(b.dataset.abaReal); } }));
      c.querySelectorAll("[data-radar]").forEach((b) => (b.onclick = janelaRadar));
      c.querySelectorAll("[data-guia]").forEach((b) => (b.onclick = () => { concluir(a); atualizarTudo(); }));
      c.querySelectorAll("[data-tar]").forEach((b) => (b.onclick = () => { b.disabled = true; marcarTarefa(a, b.dataset.tar).then(atualizarTudo); }));
      const add = c.querySelector("#jgJTarOk");
      if (add) { const f = () => { const i = c.querySelector("#jgJTar"), t = i.value.trim(); if (!t) return; novaTarefa(t, hoje()).then(() => { atualizarTudo(); toast("A Tati anotou."); }); };
        add.onclick = f; c.querySelector("#jgJTar").onkeydown = (e) => { if (e.key === "Enter") f(); }; }
      c.querySelector("[data-ver]").onclick = () => { fecharJanela(); abaDet = "trilha"; abrir(a.id, true); document.getElementById("escLado").scrollIntoView({ behavior: "smooth", block: "nearest" }); };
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
    abrirJanela("Mural do escritório · os números", html, (c) => {
      c.querySelectorAll("[data-quem]").forEach((li) => { if (li.dataset.quem) li.onclick = () => janelaPend(ag(li.dataset.quem)); });
      c.querySelector("[data-dash]").onclick = () => { fecharJanela(); irAba("gp-dashboard"); };
    }, janelaMural);
  }

  // ---------- radar de pautas ----------
  // Virar ideia = o mesmo Salvar da aba Insights (vai pro Brainstorm já etiquetada).
  // Descartar = a mesma lista de descartadas da aba Insights.
  function janelaRadar() {
    const todas = todasPautas(), novas = todas.filter((p) => !statusPauta(p)), decididas = todas.filter((p) => statusPauta(p)), faro = ag("faro");
    const ST = { ideia: ["No Brainstorm", "#2D7A4F"], depois: ["Pra depois", "#D9A441"], descartada: ["Descartada", "#9a948c"] };
    const D = DADOS || {}, quandoRodou = D.pautas && D.pautas.updated_at ? (isoDe(new Date(D.pautas.updated_at)) === hoje() ? "hoje às " + hora(D.pautas.updated_at) : "em " + diaCurto(isoDe(new Date(D.pautas.updated_at)))) : "";
    const html = '<div class="jg-sub">' + (quandoRodou ? "O " + esc(faro.nome) + " rodou o radar " + quandoRodou + ". " : "") + "Tu decide o que fazer com cada pauta.</div>" +
      (novas.length ? novas.map((p) => { const o = p.origem || {};
        return '<div class="jg-pauta"><div class="jg-pauta-tags"><em>' + esc(p.etiqueta || (p.tipo === "continuidade" ? "Continuidade" : "Radar externo")) + "</em><small>" + esc([o.fonte, o.referencia].filter(Boolean).join(" · ")) + (o.performance ? " · " + esc(o.performance) : "") + "</small></div><b>" + esc(p.titulo) + "</b>" +
          (p.angulo ? '<span class="jg-pauta-ang">' + esc(p.angulo) + "</span>" : "") +
          '<div class="jg-pend-btns"><button class="esc-btn esc-escuro" data-pauta="' + esc(p.id) + '" data-st="ideia">Virar ideia · +10 XP</button><button class="esc-btn" data-pauta="' + esc(p.id) + '" data-st="depois">Pra depois</button><button class="esc-btn jg-btn-leve" data-pauta="' + esc(p.id) + '" data-st="descartada">Descartar</button></div></div>'; }).join("")
        : '<div class="jg-pend jg-pend-ok"><div><b>' + (todas.length ? "Radar zerado!" : "Nenhuma pauta no radar.") + "</b><span>" + (todas.length ? "Tudo decidido. " : "") + "Amanhã às 7h30 o " + esc(faro.nome) + " traz mais.</span></div></div>") +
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
  const ROT_ABA = { "gp-quadro": "Produção", "fin-fluxo-caixa": "Fluxo de Caixa", "comercial-oportunidades": "Oportunidades", "comercial-disparos": "Prospecção", "cc-instagram": "Instagram", "cc-tiktok": "TikTok", "cc-youtube": "YouTube", "cc-publicacao": "Publicação", "cc-insights": "Metricool", "cc-brainstorm": "Brainstorm", "cc-linkbio": "Link da bio", "gp-tarefas": "Tarefas", "crm-contratos": "Campanhas", "comercial-empresas": "Marcas", "gp-dashboard": "Dashboard" };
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
  function conquistas() {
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
        { n: "Primeira promoção", d: "Uma agente subiu de cargo.", feito: dyn("promo", AG.some((a) => cargoAg(a.id) >= 2)), em: em("promo") },
        { n: "Funcionária do mês", d: "Alguém levou o troféu no fim do mês.", feito: dyn("func", vezesFunc >= 1), em: em("func") },
        { n: "Lista zerada", d: "A Tati sem nenhuma pendência.", feito: !!(TAREFAS.length > 0 && !pendentes().length), em: "hoje" },
        { n: "Primeira Diretora", d: "Uma agente chegou a 1.000 XP.", feito: dyn("diretora", maxXp >= 1000) || [maxXp, 1000], em: em("diretora") },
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
    if (cargoDe(g.xp) > cAntes) setTimeout(() => { confete(); toast(a.nome + " foi promovida a " + CARGOS[cargoDe(g.xp)][0] + "! Abre o provador pra escolher o item novo."); montar(); numeros(); cartoes(); lado(); abrir(a.id, true); }, 900);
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
  function provador(a) {
    provAg = a; provRasc = Object.assign({}, ga(a.id).visual);
    document.getElementById("jgProvTit").textContent = "Provador da " + a.nome;
    desenharProvador(); document.getElementById("jgModalProvador").hidden = false;
  }
  function desenharProvador() {
    const a = provAg, cg = cargoAg(a.id), fake = Object.assign({}, a, { visual: provRasc });
    document.getElementById("jgProvSub").textContent = "Cargo atual: " + CARGOS[cg][0] + ". Cada cargo novo libera itens. Escolhe um por lugar.";
    document.getElementById("jgProv").innerHTML = '<div class="jg-prov-fig">' + mini(fake, "-44 -110 88 118") + "</div><div>" +
      LUGARES.map(([lug, rot]) => '<div class="esc-campo"><label>' + rot + '</label><div class="jg-itens">' +
        ['<button class="' + (!provRasc[lug] ? "on" : "") + '" data-lug="' + lug + '" data-it="">Nada</button>'].concat(ITENS_SKIN.filter((it) => it.lugar === lug).map((it) =>
          '<button class="' + (provRasc[lug] === it.id ? "on" : "") + '" data-lug="' + lug + '" data-it="' + it.id + '" ' + (it.cargo > cg ? "disabled" : "") + ">" + (it.cargo > cg ? "🔒 " : "") + esc(it.nome) + (it.cargo > cg ? " · " + CARGOS[it.cargo][0] : "") + "</button>")).join("") + "</div></div>").join("") + "</div>";
    document.querySelectorAll("#jgProv [data-lug]").forEach((b) => (b.onclick = () => { provRasc[b.dataset.lug] = b.dataset.it || undefined; desenharProvador(); }));
  }
  function salvarProvador() {
    ga(provAg.id).visual = provRasc; gravarJogo(); document.getElementById("jgModalProvador").hidden = true;
    montar(); abrir(provAg.id, true); cartoes(); numeros(); toast(provAg.nome + " trocou de visual!");
  }
  function jornadaCartao() {
    const el = document.getElementById("jgJornada"); if (!el) return;
    const L = passosJornada(), feito = G.trilha.luma || 0, atual = L[feito], luma = ag("luma");
    el.innerHTML = '<h3>Jornada ativa <small>missão grande · prêmio: ' + esc(JORNADA.premio) + "</small></h3>" +
      '<div class="jg-jorn">' + mini(luma, "-44 -104 88 112") + '<div class="jg-jorn-meio"><div class="jg-jorn-tit">' + esc(JORNADA.nome) + "</div>" +
      '<div class="jg-fases">' + JORNADA.fases.map((fa, i) => { const f = atual ? atual.fase : 99; return '<div class="' + (i < f ? "ok" : i === f ? "on" : "") + '"><b>' + (i + 1) + "</b><span>" + esc(fa.nome) + "</span><small>" + fa.ate + "</small></div>"; }).join("") + "</div>" +
      (atual ? '<div class="jg-jorn-agora"><b>Próximo passo:</b> ' + esc(atual.t) + "</div>" : '<div class="jg-jorn-agora"><b>Jornada completa!</b></div>') + "</div>" +
      '<button class="esc-btn esc-escuro" id="jgFalarLuma">Falar com a ' + esc(luma.nome) + "</button></div>";
    document.getElementById("jgFalarLuma").onclick = () => { abaDet = "trilha"; abrir("luma", true); document.getElementById("escLado").scrollIntoView({ behavior: "smooth", block: "nearest" }); };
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
      (destaque ? '<div class="jg-fech-dest">' + mini(destaque, "-44 -104 88 112") + "<div><small>Funcionária do mês (até agora)</small><b>" + esc(destaque.nome) + " · " + esc(destaque.papel) + "</b><span>" + sinalN(ga(destaque.id).mes) + " XP em " + nomeMes(mesAtual()) + ". Se fechar o mês na frente, leva o troféu e +100 XP.</span></div></div>" : "") +
      '<div class="jg-sub">Saúde das áreas</div><div class="jg-fech-saude">' + AG.filter((a) => !a.guia).map((a) => '<div><span>' + esc(a.papel) + '</span><div class="jg-barra jg-fina"><i style="width:' + SAUDE[a.id] + "%;background:" + corSaude(SAUDE[a.id]) + '"></i></div></div>').join("") + "</div>" +
      '<div class="jg-sub">Recados esperando a reunião · ' + pend.length + "</div>" +
      (pend.length ? '<ul class="jg-recados">' + pend.map(({ a, r }) => "<li><div><b>" + esc(a.nome) + ":</b> " + esc(r.txt) + "</div><small>" + diaCurto(r.em) + "</small></li>").join("") + "</ul>" : '<div class="esc-vazio">Nenhum recado novo. Deixa um na aba Recados de qualquer agente.</div>') +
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
    el.innerHTML = AG.map((a) => { const g = ga(a.id), M = metasDe(a.id), L = trilhaDe(a);
      return '<div class="esc-card" data-id="' + a.id + '"><div class="esc-fig">' + mini(a, "-42 -110 84 116") + "</div>" +
        "<h4>" + esc(a.nome) + '</h4><div class="esc-papel">' + esc(a.papel) + '</div><div class="jg-card-cargo">' + CARGOS[cargoDe(g.xp)][0] + " · " + nBR(g.xp) + " XP" + (funcDoMes() === a ? " 🏆" : "") + "</div>" +
        (risco(a.id) ? '<div class="jg-card-risco">pode cair em ' + plural(risco(a.id), "dia", "dias") + "</div>" : "") +
        '<div class="jg-card-lin"><span>' + (a.guia ? "Jornada" : a.assistente ? "Pendentes" : "Trilha") + "</span><b>" + (a.assistente ? pendentes().length : (G.trilha[a.id] || 0) + "/" + L.length) + '</b></div><div class="jg-card-lin"><span>Metas</span><b>' + M.filter(metaOk).length + "/" + M.length + "</b></div></div>"; }).join("");
    el.querySelectorAll(".esc-card").forEach((c) => c.addEventListener("click", () => { abrir(c.dataset.id); document.getElementById("escLado").scrollIntoView({ behavior: "smooth", block: "nearest" }); }));
  }
  function interpretarBadges() { AG.forEach((a) => { a.badge = a.ativo ? qtdPend(a.id) : 0; }); }
  function ligar(a, on) {
    a.ativo = on; gravarConfig(); montar();
    if (on) entrar(a); else sair(a);
    interpretarBadges(); AG.forEach(desenharSinal); mural(); numeros(); cartoes();
  }

  // ---------------- personalizar equipe ----------------
  let rascunho = null;
  function abrirEquipe() { rascunho = AG.map((a) => ({ id: a.id, nome: a.nome, cor: a.cor, tipo: a.tipo, ativo: a.ativo, papel: a.papel })); desenharLinhas(); document.getElementById("escModalEquipe").hidden = false; }
  function desenharLinhas() {
    const el = document.getElementById("escLinhas");
    el.innerHTML = rascunho.map((r, k) => '<div class="esc-linha-ag" data-k="' + k + '">' + mini(r, "-42 -104 84 110") +
      '<div class="esc-campo"><label>Nome</label><input type="text" data-c="nome" value="' + esc(r.nome) + '" maxlength="14"><div style="font-size:.72rem;color:#545454;margin-top:4px">' + esc(r.papel) + "</div></div>" +
      '<div class="esc-campo"><label>Cor</label><div class="esc-cores">' + CORES_AG.map((c) => '<button type="button" class="esc-cor ' + (c === r.cor ? "esc-on" : "") + '" data-cor="' + c + '" style="background:' + c + '"></button>').join("") + "</div></div>" +
      '<div class="esc-campo"><label>Acessório</label><select data-c="tipo">' + Object.entries(ACESS).map(([k2, v]) => '<option value="' + k2 + '" ' + (k2 === r.tipo ? "selected" : "") + ">" + v + "</option>").join("") + "</select></div>" +
      '<label class="esc-chave"><input type="checkbox" data-c="ativo" ' + (r.ativo ? "checked" : "") + "><span></span>Ativo</label></div>").join("");
    el.querySelectorAll(".esc-linha-ag").forEach((l) => {
      const r = rascunho[l.dataset.k];
      l.querySelector("[data-c=nome]").oninput = (e) => (r.nome = e.target.value);
      l.querySelector("[data-c=tipo]").onchange = (e) => { r.tipo = e.target.value; desenharLinhas(); };
      l.querySelector("[data-c=ativo]").onchange = (e) => (r.ativo = e.target.checked);
      l.querySelectorAll("[data-cor]").forEach((c) => (c.onclick = () => { r.cor = c.dataset.cor; desenharLinhas(); }));
    });
  }
  function salvarEquipe() {
    const mud = [];
    rascunho.forEach((r) => { const a = ag(r.id); a.nome = (r.nome || "").trim() || a.nome; a.cor = r.cor; a.tipo = r.tipo; if (a.ativo !== r.ativo) mud.push([a, r.ativo]); });
    mud.forEach(([a, on]) => (a.ativo = on));
    gravarConfig(); montar();
    mud.forEach(([a, on]) => (on ? entrar(a) : sair(a)));
    document.getElementById("escModalEquipe").hidden = true;
    interpretarBadges(); AG.forEach(desenharSinal); numeros(); mural(); cartoes(); aberto ? abrir(aberto) : lado();
  }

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
    m.querySelectorAll("[data-tema]").forEach((b) => (b.onclick = () => { const t = TEMAS[b.dataset.tema]; PARTES.forEach(([k]) => (temaRasc[k] = t[k])); desenharCores(); }));
    m.querySelectorAll("[data-parte]").forEach((b) => (b.onclick = () => { temaRasc[b.dataset.parte] = b.dataset.cor; desenharCores(); }));
    m.querySelectorAll("[data-parte-livre]").forEach((i) => (i.oninput = () => { temaRasc[i.dataset.parteLivre] = i.value; previa(); }));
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
    await carregarDados();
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
    if (montado) { atualizar(); return; }
    if (carregando) return; carregando = true;
    box.innerHTML = '<div class="esc-vazio">Abrindo o escritório…</div>';
    const cfg = await lerConfig();
    montarEquipe(cfg);
    await lerJogo();
    await carregarDados();
    estrutura();
    processarDia(); interpretar();
    AG.forEach(colocar);
    montar(); numeros(); lado(); mural(); cartoes(); jornadaCartao();
    if (!jogoOk) toast("Não consegui ler o progresso do jogo no painel. Ele fica guardado só neste navegador por enquanto.");
    montado = true; carregando = false;
  }
  setInterval(rotina, 3000);
  setInterval(papo, 2600);
  setInterval(() => { if (montado && !aba.hidden && !document.hidden) atualizar(); }, 5 * 60 * 1000);
  requestAnimationFrame(quadro);
  botaoNav.addEventListener("click", mostrar);
  try { if (localStorage.getItem("painelAbaAtiva") === "escritorio") mostrar(); } catch (e) {}
  window.ESCRITORIO = { mostrar, atualizar };
})();
