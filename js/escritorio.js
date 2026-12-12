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
  const PADRAO = [
    { id: "faro", nome: "Faro", papel: "Radar de pautas", cor: "#A9CBEB", tipo: "antena", aba: "cc-brainstorm", rotAba: "Brainstorm", quando: "todo dia, 7h30" },
    { id: "rosa", nome: "Rosa", papel: "Instagram", cor: "#E4A2A8", tipo: "laco", aba: "cc-instagram", rotAba: "Instagram", quando: "todo dia de manhã" },
    { id: "tico", nome: "Tico", papel: "YouTube", cor: "#EBCB86", tipo: "orelhas", aba: "cc-youtube", rotAba: "YouTube", quando: "todo dia de manhã" },
    { id: "toco", nome: "Toco", papel: "TikTok", cor: "#C98463", tipo: "bone", aba: "cc-tiktok", rotAba: "TikTok", quando: "todo dia de manhã" },
    { id: "cora", nome: "Cora", papel: "Publicação", cor: "#7A5644", tipo: "coque", aba: "cc-publicacao", rotAba: "Publicação", quando: "a cada minuto" },
    { id: "lili", nome: "Lili", papel: "DMs e comentários", cor: "#B9D39A", tipo: "broto", aba: "cc-instagram", rotAba: "Instagram", quando: "na hora que chega" },
    { id: "mel",  nome: "Mel",  papel: "Prospecção de marcas", cor: "#EFE6DA", tipo: "alta", aba: "comercial-disparos", rotAba: "Prospecção", quando: "quando tem disparo" },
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
  async function lerConfig() {
    try { const { data } = await sb.from("painel_config").select("valor").eq("chave", "escritorio").maybeSingle(); return data ? data.valor : null; } catch (e) { return null; }
  }
  let tGravar = null;
  function gravarConfig() {
    clearTimeout(tGravar);
    tGravar = setTimeout(async () => {
      const valor = { agentes: AG.map((a) => ({ id: a.id, nome: a.nome, cor: a.cor, tipo: a.tipo, ativo: a.ativo })), tema: TEMA };
      try { const r = await sb.from("painel_config").upsert({ chave: "escritorio", valor }); if (r.error) throw r.error; }
      catch (e) { alert("Não consegui salvar o escritório: " + (e.message || e)); }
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
  async function carregarDados() {
    const ini = new Date(); ini.setHours(0, 0, 0, 0);
    const iniHoje = ini.toISOString();
    const sete = new Date(Date.now() - 7 * 864e5).toISOString();
    const quinze = new Date(Date.now() - 15 * 864e5).toISOString();
    const h = hoje(), em3 = isoDe(new Date(Date.now() + 3 * 864e5));
    const [ig, yt, tk, central, fila, pubErros, pubFeitos, bot, coment, leads, melhor, followups, emails, emailErros, prazos, entregas, token] = await Promise.all([
      seguro(sb.from("ig_conta_diaria").select("dia,seguidores,entraram,sairam,alcance").order("dia", { ascending: false }).limit(10)),
      seguro(sb.from("yt_conta_diaria").select("dia,seguidores,views_total").order("dia", { ascending: false }).limit(10)),
      seguro(sb.from("tk_conta_diaria").select("dia,seguidores,views_total").order("dia", { ascending: false }).limit(10)),
      seguro(sb.from("central_conteudo").select("chave,updated_at").order("updated_at", { ascending: false }).limit(1)),
      seguro(sb.from("pub_posts").select("id,titulo_interno,redes,agendado_para,status").in("status", ["agendado", "pendente", "publicando"]).order("agendado_para", { ascending: true }).limit(20)),
      seguro(sb.from("pub_posts").select("id,titulo_interno,status,updated_at").in("status", ["erro", "parcial"]).gte("updated_at", quinze).limit(20)),
      seguro(sb.from("pub_posts").select("id", { count: "exact", head: true }).eq("status", "publicado").gte("publicado_em", sete)),
      seguro(sb.from("ig_bot_sends").select("mid", { count: "exact", head: true }).gte("ts", iniHoje)),
      seguro(sb.from("ig_comentarios").select("comment_id", { count: "exact", head: true }).gte("ts", sete).or("respondido.is.null,respondido.eq.false").or("ignorado.is.null,ignorado.eq.false")),
      seguro(sb.from("ig_leads").select("ig_user_id", { count: "exact", head: true }).gte("created_at", sete)),
      seguro(sb.from("ig_posts").select("media_id,publicado_em,formato,alcance,legenda").gte("publicado_em", quinze).order("alcance", { ascending: false, nullsFirst: false }).limit(1)),
      seguro(sb.from("oportunidades").select("id,contato,proximo_followup,etapa").lte("proximo_followup", h).is("motivo_perda", null).neq("etapa", "Fechado").order("proximo_followup", { ascending: true }).limit(30)),
      seguro(sb.from("disparo_envios").select("id", { count: "exact", head: true }).eq("status", "enviado").gte("enviado_em", sete)),
      seguro(sb.from("disparo_envios").select("id", { count: "exact", head: true }).not("erro", "is", null).gte("created_at", sete)),
      seguro(sb.from("quadro_cards").select("id,titulo,prazo").is("concluido_em", null).not("prazo", "is", null).lte("prazo", em3).order("prazo", { ascending: true }).limit(20)),
      seguro(sb.from("entregas").select("id", { count: "exact", head: true }).eq("status", "aguardando")),
      seguro(sb.from("ig_token_status").select("last_ok,last_error,expires_at").limit(1)),
    ]);
    const d = (r) => (r && r.data) || [];
    const c = (r) => (r && typeof r.count === "number" ? r.count : 0);
    DADOS = {
      ig: d(ig), yt: d(yt), tk: d(tk), central: d(central)[0] || null, fila: d(fila), pubErros: d(pubErros), pubFeitos: c(pubFeitos),
      bot: c(bot), coment: c(coment), leads: c(leads), melhor: d(melhor)[0] || null, followups: d(followups), emails: c(emails), emailErros: c(emailErros),
      prazos: d(prazos), entregas: c(entregas), token: d(token)[0] || null, lidoEm: new Date(),
    };
    interpretar();
  }

  // Transforma os dados em recados, "hoje eu fiz", insights e pontos de atenção.
  function interpretar() {
    const D = DADOS, h = hoje(), agora = new Date();
    ITENS = [];
    const ag = (id) => AG.find((a) => a.id === id);
    const add = (tipo, quem, texto, abaAlvo) => ITENS.push({ tipo, quem, texto, aba: abaAlvo || (quem && ag(quem) ? ag(quem).aba : null) });
    const conta = (rows) => {
      if (!rows.length) return null;
      const u = rows[0], ant = rows[1] || null, sem = rows.find((r) => diasEntre(r.dia, u.dia) >= 7) || rows[rows.length - 1];
      return { u, dia: ant ? (u.seguidores || 0) - (ant.seguidores || 0) : 0, semana: (u.seguidores || 0) - (sem.seguidores || 0),
        views: u.views_total != null && sem.views_total != null ? Number(u.views_total) - Number(sem.views_total) : null, atraso: diasEntre(u.dia, h) > 1 };
    };
    const rede = (id, rows, nomeRede, unidade) => {
      const a = ag(id), k = conta(rows);
      if (!k) { a.update = "Ainda não tenho números do " + nomeRede + "."; a.hoje = []; a.dormindo = true; add("atencao", id, "O " + nomeRede + " ainda não tem nenhuma coleta guardada."); return; }
      a.dormindo = k.atraso;
      a.update = "Estamos com " + nBR(k.u.seguidores) + " " + unidade + ": " + sinalN(k.dia) + " no último dia e " + sinalN(k.semana) + " na semana." +
        (k.views != null && k.views > 0 ? " Foram " + nBR(k.views) + " visualizações novas na semana." : "");
      a.hoje = ["Coletei os números de " + diaCurto(k.u.dia)];
      if (k.u.entraram != null) a.hoje.push("Entraram " + nBR(k.u.entraram) + " e saíram " + nBR(k.u.sairam || 0));
      if (k.atraso) add("atencao", id, "A coleta do " + nomeRede + " não roda desde " + diaCurto(k.u.dia) + ".");
      else if (k.semana !== 0) add("insight", id, nomeRede + ": " + sinalN(k.semana) + " " + unidade + " na semana" + (k.views ? ", " + nBR(k.views) + " views novas" : "") + ".");
    };
    rede("rosa", D.ig, "Instagram", "seguidores");
    rede("tico", D.yt, "YouTube", "inscritos");
    rede("toco", D.tk, "TikTok", "seguidores");
    if (D.melhor && D.melhor.alcance) {
      ag("rosa").hoje.push("O post que mais alcançou nas últimas 2 semanas chegou a " + nBR(D.melhor.alcance) + " pessoas");
      const leg = String(D.melhor.legenda || "").split("\n")[0].slice(0, 60);
      add("insight", "rosa", "Melhor post das últimas 2 semanas: " + nBR(D.melhor.alcance) + " de alcance" + (leg ? " (“" + leg + (leg.length >= 60 ? "…" : "") + "”)" : "") + ".");
    }
    if (D.token && D.token.last_ok === false) add("atencao", "rosa", "A conexão com o Instagram deu erro: " + (D.token.last_error || "confira o token") + ".");

    // Faro (radar)
    const faro = ag("faro");
    if (D.central) {
      const dia = isoDe(new Date(D.central.updated_at));
      faro.dormindo = dia !== h && agora.getHours() >= 9;
      faro.update = dia === h ? "Rodei o radar hoje às " + hora(D.central.updated_at) + " e atualizei a Central." : "A última vez que rodei foi em " + diaCurto(dia) + ".";
      faro.hoje = dia === h ? ["Li as criadoras da lista", "Atualizei a Central às " + hora(D.central.updated_at)] : [];
      if (faro.dormindo) add("atencao", "faro", "O radar de pautas não rodou hoje (último: " + diaCurto(dia) + "). O computador precisa estar ligado às 7h30.");
    } else { faro.update = "Ainda não encontrei a Central."; faro.hoje = []; }

    // Cora (publicação)
    const cora = ag("cora");
    const prox = D.fila.find((p) => p.agendado_para && new Date(p.agendado_para) > new Date(Date.now() - 36e5));
    cora.update = prox ? "Próximo post: “" + (prox.titulo_interno || "sem título") + "” " + quando(prox.agendado_para) + (prox.redes && prox.redes.length ? " (" + prox.redes.join(", ") + ")" : "") + "."
      : "A fila está vazia: nenhum post agendado pelo painel.";
    cora.hoje = [plural(D.fila.length, "post na fila", "posts na fila"), plural(D.pubFeitos, "post publicado na semana", "posts publicados na semana")];
    cora.dormindo = false;
    if (D.pubErros.length) add("atencao", "cora", plural(D.pubErros.length, "post deu erro", "posts deram erro") + " na publicação: " + D.pubErros.slice(0, 2).map((p) => "“" + (p.titulo_interno || "sem título") + "”").join(", ") + ".");
    if (prox) add("insight", "cora", "Próximo post " + quando(prox.agendado_para) + ": “" + (prox.titulo_interno || "sem título") + "”.");
    else add("insight", "cora", "A fila de Publicação está vazia.");

    // Lili (DMs)
    const lili = ag("lili");
    lili.dormindo = false;
    lili.update = "Hoje mandei " + plural(D.bot, "mensagem automática", "mensagens automáticas") + "." + (D.leads ? " Entraram " + plural(D.leads, "contato novo", "contatos novos") + " na semana." : "");
    lili.hoje = ["Respondi os comentários com palavra-chave", plural(D.bot, "DM enviada hoje", "DMs enviadas hoje")];
    if (D.coment) add("atencao", "lili", plural(D.coment, "comentário da semana está", "comentários da semana estão") + " sem resposta.");
    if (D.leads) add("insight", "lili", plural(D.leads, "contato novo", "contatos novos") + " pelas automações na semana.");

    // Mel (prospecção)
    const mel = ag("mel");
    mel.dormindo = false;
    mel.update = (D.emails ? "Mandei " + plural(D.emails, "e-mail de prospecção", "e-mails de prospecção") + " na semana." : "Nenhum disparo de prospecção na semana.") +
      (D.followups.length ? " Tem " + plural(D.followups.length, "follow-up vencido", "follow-ups vencidos") + " esperando você." : "");
    mel.hoje = [plural(D.emails, "e-mail na semana", "e-mails na semana"), plural(D.followups.length, "follow-up pra hoje ou atrasado", "follow-ups pra hoje ou atrasados")];
    if (D.followups.length) add("atencao", "mel", plural(D.followups.length, "follow-up de marca vencido", "follow-ups de marca vencidos") + (D.followups[0].contato ? " (o mais antigo: " + D.followups[0].contato + ", " + diaCurto(D.followups[0].proximo_followup) + ")" : "") + ".", "comercial-oportunidades");
    if (D.emailErros) add("atencao", "mel", plural(D.emailErros, "e-mail de prospecção falhou", "e-mails de prospecção falharam") + " na semana.");
    if (D.emails) add("insight", "mel", plural(D.emails, "e-mail de prospecção enviado", "e-mails de prospecção enviados") + " na semana.");

    // Escritório (sem agente)
    if (D.prazos.length) {
      const venc = D.prazos.filter((p) => p.prazo < h).length;
      add("atencao", null, (venc ? plural(venc, "vídeo com prazo vencido", "vídeos com prazo vencido") + " e " : "") + plural(D.prazos.length - venc, "vídeo vence", "vídeos vencem") + " até " + diaCurto(isoDe(new Date(Date.now() + 3 * 864e5))) + ": " + D.prazos.slice(0, 2).map((p) => "“" + p.titulo + "”").join(", ") + ".", "gp-quadro");
    }
    if (D.entregas) add("insight", null, plural(D.entregas, "entrega esperando", "entregas esperando") + " aprovação da marca.", "gp-quadro");

    AG.forEach((a) => { a.badge = a.ativo ? ITENS.filter((i) => i.tipo === "atencao" && i.quem === a.id).length : 0; if (!a.ativo) a.dormindo = false; });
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
      '<path d="M-3 ' + (oy + 6) + ' q3 2.6 6 0" stroke="#2a1d17" stroke-width="1.5" fill="none" stroke-linecap="round"/>';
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
    s += planoY(0.8, 0, 3.9, m, "esc-quadro-mural");
    s += planoY(7.6, 0, 3.9, '<rect width="' + 3.4 * S + '" height="' + 2.0 * S + '" rx="4" fill="#fff" stroke="#E2E3E6" stroke-width="1.5"/><rect x="5" y="5" width="' + (3.4 * S - 10) + '" height="' + (2.0 * S - 10) + '" rx="2" fill="' + (escuro(par) ? "#2A3550" : "#EAF2F9") + '"/>' +
      (escuro(par) ? '<circle cx="86" cy="18" r="6" fill="#F4E7B8"/><g fill="#fff"><circle cx="24" cy="16" r="1"/><circle cx="50" cy="30" r="1"/><circle cx="70" cy="12" r="1"/><circle cx="34" cy="44" r="1"/></g>'
        : '<g fill="#fff"><ellipse cx="30" cy="22" rx="13" ry="5"/><ellipse cx="40" cy="19" rx="9" ry="6"/><ellipse cx="88" cy="44" rx="10" ry="4"/></g>') +
      '<rect x="' + (1.7 * S - 1.5) + '" y="5" width="3" height="' + (2 * S - 10) + '" fill="#fff"/>');
    s += planoY(13.0, 0, 3.7, '<circle r="11" fill="#fff" stroke="#3A3A3A" stroke-width="2"/><line x1="0" y1="0" x2="0" y2="-7" stroke="#3A3A3A" stroke-width="1.8" stroke-linecap="round"/><line x1="0" y1="0" x2="5" y2="2" stroke="#3A3A3A" stroke-width="1.8" stroke-linecap="round"/>');
    s += planoX(0, 7.6, 3.4, '<rect width="' + 2.9 * S + '" height="' + 1.6 * S + '" rx="4" fill="#2B2B2E"/><text x="9" y="15" font-family="Poppins" font-weight="600" font-size="7" fill="#fff" letter-spacing=".4">REUNIÃO DE PAUTA</text><text x="9" y="25" font-family="Mulish" font-size="5.5" fill="#B7B2AA">toda segunda, 9h</text>' +
      '<rect x="9" y="33" width="40" height="3" rx="1.5" fill="#E4A2A8"/><rect x="9" y="39" width="58" height="3" rx="1.5" fill="#A9CBEB"/><rect x="9" y="45" width="30" height="3" rx="1.5" fill="#B9D39A"/>');
    const porta = tom(par, -0.08);
    s += planoX(0, 9.75, 2.9, '<rect width="' + 1.4 * S + '" height="' + 2.9 * S + '" rx="3" fill="' + porta + '" stroke="' + tom(par, -0.14) + '"/><rect x="5" y="5" width="' + (1.4 * S - 10) + '" height="' + 1.3 * S + '" rx="2" fill="' + tom(par, -0.03) + '"/><rect x="5" y="' + (1.45 * S + 5) + '" width="' + (1.4 * S - 10) + '" height="' + 1.3 * S + '" rx="2" fill="' + tom(par, -0.03) + '"/><circle cx="' + (1.4 * S - 9) + '" cy="' + 1.45 * S + '" r="2.6" fill="#3A3A3A"/>');
    s += poly(circ(2.6, 7.0, 1.9, 0, 36), T.tapete, 'stroke="' + tom(T.tapete, -0.05) + '"');
    return s;
  }
  function cadeira(i, T) { const [x, y] = MESAS[i], f = faces(T.cadeira); return cubo(x + 0.47, y - 1.02, 0.4, 0.56, 0.1, 0.72, f) + cubo(x + 0.45, y - 0.95, 0.38, 0.6, 0.55, 0.07, f) + cubo(x + 0.72, y - 0.7, 0, 0.06, 0.06, 0.38, f); }
  const NOTE = ["#4A4A4D", "#3A3A3A", "#2F2F31"];
  function mesa(i, T) {
    const [x, y] = MESAS[i], dono = AG.find((a) => a.mesa === i), on = dono && dono.ativo, f = faces(T.mesa);
    let s = cubo(x, y, 0, 0.08, 0.9, 0.82, f) + cubo(x + 1.42, y, 0, 0.08, 0.9, 0.82, f) + cubo(x + 0.08, y + 0.8, 0.25, 1.34, 0.05, 0.57, f);
    const corNome = on ? (escuro(T.mesa) ? "#FFFFFF" : "#14110D") : "#B7B2AA";
    s += planoY(x + 0.08, y + 0.85, 0.82, '<text x="' + (1.34 * S) / 2 + '" y="' + ((0.57 * S) / 2 + 3) + '" text-anchor="middle" font-family="Poppins" font-weight="600" font-size="7" letter-spacing=".6" fill="' + corNome + '">' + esc((dono ? dono.nome : "").toUpperCase()) + "</text>");
    s += cubo(x, y, 0.82, 1.5, 0.9, 0.07, f);
    const t = P(x + 0.75, y + 0.45, 1.25);
    s += '<ellipse data-brilho="' + i + '" cx="' + t[0] + '" cy="' + (t[1] - 6) + '" rx="24" ry="14" fill="#DCEBFA" opacity="0" style="transition:opacity .6s"/>';
    s += cubo(x + 0.45, y + 0.2, 0.89, 0.6, 0.42, 0.03, ["#E1E2E5", "#CFD0D4", "#C4C5CA"]);
    if (on) { s += cubo(x + 0.45, y + 0.6, 0.92, 0.6, 0.035, 0.4, NOTE); const c = P(x + 0.75, y + 0.635, 1.12); s += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="2" fill="#6A6A6E"/>'; }
    else s += cubo(x + 0.45, y + 0.2, 0.92, 0.6, 0.42, 0.02, NOTE);
    if (i % 2 === 0) { s += cubo(x + 1.12, y + 0.25, 0.89, 0.18, 0.18, 0.16, ["#fff", "#EDEEF0", "#E2E3E6"]); const c = P(x + 1.21, y + 0.34, 1.1);
      s += '<ellipse cx="' + (c[0] - 3) + '" cy="' + (c[1] - 4) + '" rx="3" ry="6" fill="#9cc67a" transform="rotate(-20 ' + (c[0] - 3) + " " + (c[1] - 4) + ')"/><ellipse cx="' + (c[0] + 3) + '" cy="' + (c[1] - 4) + '" rx="3" ry="6" fill="#8DB86B" transform="rotate(20 ' + (c[0] + 3) + " " + (c[1] - 4) + ')"/>'; }
    else s += cubo(x + 1.15, y + 0.3, 0.89, 0.13, 0.13, 0.14, ["#fff", "#EDEEF0", "#E2E3E6"]);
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
    return '<g class="esc-quadro-mural">' + e([3.1, 0, 3.9], -40, -42, "#C4453C", "Mural", "insights e pontos de atenção") + "</g>" +
      e([9.4, 0, 3.9], -50, -42, ATIV.pensando.cor, "Janela", "pra pensar com calma") +
      e([0, 6.2, 3.4], -112, -50, ATIV.reuniao.cor, "Sala de reunião", "toda segunda, 9h") +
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
      g.addEventListener("click", () => abrir(a.id)); r.cena.appendChild(g); a.el = g;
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
    tUi = setTimeout(() => { numeros(); if (aberto) abrir(aberto, true); else lado(); cartoes(); }, 60);
  }
  function estrutura() {
    box.innerHTML =
      '<div class="esc-barra"><p>Sua equipe de agentes, cada um na sua mesa. Os números vêm do painel de verdade.</p>' +
      '<div class="esc-acoes"><button class="esc-btn" id="escAtualizar">Atualizar</button><button class="esc-btn" id="escReuniao">Chamar reunião</button>' +
      '<button class="esc-btn" id="escCores">Cores do escritório</button><button class="esc-btn esc-escuro" id="escPers">Personalizar equipe</button></div></div>' +
      '<div class="esc-numeros" id="escNumeros"></div>' +
      '<div class="esc-grade"><div class="esc-sala"><svg id="escSala" viewBox="-318 -205 750 630" xmlns="' + NS + '"></svg></div><div class="esc-lado" id="escLado"></div></div>' +
      '<div class="esc-cartao" id="escMuralCartao"><h3>Mural do escritório <small id="escLido"></small></h3><div class="esc-mural" id="escMural"></div></div>' +
      '<div class="esc-cartao"><h3>A equipe <small>clica num agente pra ver o que ele fez</small></h3><div class="esc-cards" id="escCards"></div></div>' +
      '<div class="esc-overlay" id="escModalEquipe" hidden><div class="esc-modal"><h3>Personalizar equipe</h3><div class="esc-sub">Troca o nome, a cor e o acessório, e liga ou desliga cada agente. Quem é desligado sai pela porta e a mesa fica vazia.</div><div id="escLinhas"></div>' +
      '<div class="esc-modal-pe"><button class="esc-btn" id="escEqPadrao">Voltar ao padrão</button><div class="esc-acoes"><button class="esc-btn" id="escEqCancelar">Cancelar</button><button class="esc-btn esc-escuro" id="escEqSalvar">Salvar</button></div></div></div></div>' +
      '<div class="esc-overlay" id="escModalCores" hidden><div class="esc-modal"><h3>Cores do escritório</h3><div class="esc-sub">Escolhe um tema pronto ou pinta cada parte do seu jeito.</div>' +
      '<div class="esc-temas" id="escTemas"></div><div class="esc-tema-grade"><div id="escPartes"></div><div class="esc-previa"><svg id="escPrevia" viewBox="-318 -205 750 630" xmlns="' + NS + '"></svg></div></div>' +
      '<div class="esc-modal-pe"><span></span><div class="esc-acoes"><button class="esc-btn" id="escCorCancelar">Cancelar</button><button class="esc-btn esc-escuro" id="escCorSalvar">Salvar cores</button></div></div></div></div>';
    svg = document.getElementById("escSala");
    svg.addEventListener("click", (e) => { if (e.target.closest(".esc-quadro-mural")) document.getElementById("escMuralCartao").scrollIntoView({ behavior: "smooth", block: "start" }); });
    document.getElementById("escAtualizar").onclick = atualizar;
    document.getElementById("escReuniao").onclick = () => chamarReuniao(25000);
    document.getElementById("escPers").onclick = abrirEquipe;
    document.getElementById("escCores").onclick = abrirCores;
    document.getElementById("escEqCancelar").onclick = () => (document.getElementById("escModalEquipe").hidden = true);
    document.getElementById("escEqPadrao").onclick = () => { rascunho = PADRAO.map((p) => ({ id: p.id, nome: p.nome, cor: p.cor, tipo: p.tipo, ativo: true, papel: p.papel })); desenharLinhas(); };
    document.getElementById("escEqSalvar").onclick = salvarEquipe;
    document.getElementById("escCorCancelar").onclick = () => { document.getElementById("escModalCores").hidden = true; };
    document.getElementById("escCorSalvar").onclick = () => { TEMA = Object.assign({}, temaRasc); gravarConfig(); montar(); document.getElementById("escModalCores").hidden = true; };
  }
  function numeros() {
    const at = AG.filter((a) => a.ativo), pc = at.filter((a) => a.ativ === "pc" && !a.path.length).length;
    const nAt = ITENS.filter((i) => i.tipo === "atencao").length, nIn = ITENS.filter((i) => i.tipo === "insight").length;
    document.getElementById("escNumeros").innerHTML =
      '<div class="esc-numero"><b>' + at.length + "/" + AG.length + "</b><span>agentes ativos</span></div>" +
      '<div class="esc-numero"><b>' + pc + "</b><span>no computador agora</span></div>" +
      '<div class="esc-numero"><b>' + nIn + "</b><span>insights no mural</span></div>" +
      '<div class="esc-numero' + (nAt ? " esc-alerta" : "") + '"><b>' + nAt + "</b><span>pontos de atenção</span></div>";
  }
  function lado() {
    aberto = null;
    const el = document.getElementById("escLado"); if (!el) return;
    el.innerHTML = '<h3>Agora <small>ao vivo</small></h3><ul class="esc-agora">' +
      AG.map((a) => '<li class="' + (a.ativo ? "" : "esc-off") + '" data-id="' + a.id + '">' + mini(a) + '<div style="min-width:0"><b>' + esc(a.nome) + '</b><div class="esc-faz">' + faz(a) + "</div></div>" + (a.ativo && a.badge ? '<span class="esc-badge">' + a.badge + "</span>" : "") + "</li>").join("") + "</ul>";
    el.querySelectorAll("[data-id]").forEach((li) => li.addEventListener("click", () => abrir(li.dataset.id)));
  }
  function abrir(id) {
    aberto = id; const a = ag(id), f = fraseDe(a), el = document.getElementById("escLado");
    const meus = ITENS.filter((i) => i.quem === id);
    el.innerHTML = '<button class="esc-voltar" id="escVoltar">← ver a equipe toda</button>' +
      '<div class="esc-det-topo">' + mini(a, "-44 -104 88 112") + '<div><div class="esc-det-nome">' + esc(a.nome) + '</div><div class="esc-det-papel">' + esc(a.papel) + " · " + esc(a.quando) + "</div>" +
      '<span class="esc-pilula"><span class="esc-dot" style="background:' + f.cor + '"></span>' + faz(a) + "</span></div></div>" +
      '<div class="esc-recado">' + (a.ativo ? esc(a.update) : "Estou desligado. Me liga de novo quando quiser que eu volte pro escritório.") + "</div>" +
      (a.ativo && a.hoje.length ? '<div class="esc-rot">Hoje eu fiz</div><ul class="esc-lista">' + a.hoje.map((h) => "<li>" + esc(h) + "</li>").join("") + "</ul>" : "") +
      (a.ativo && meus.length ? '<div class="esc-rot">No mural</div><ul class="esc-lista">' + meus.map((i) => "<li>" + (i.tipo === "atencao" ? "⚠ " : "") + esc(i.texto) + "</li>").join("") + "</ul>" : "") +
      '<div class="esc-rot">Mandar pra</div><div class="esc-chips">' + ["pc", "reuniao", "mural", "pensando", "cafe"].map((k) => '<button class="esc-chip ' + (a.ativo && a.ativ === k ? "esc-on" : "") + '" data-ir="' + k + '" ' + (a.ativo ? "" : "disabled") + ">" + ATIV[k].nome + "</button>").join("") + "</div>" +
      '<div class="esc-linha-btn"><button class="esc-btn esc-escuro" id="escAbrirAba">Abrir ' + esc(a.rotAba) + "</button>" +
      '<label class="esc-chave"><input type="checkbox" id="escAtivoDet" ' + (a.ativo ? "checked" : "") + "><span></span>Ativo</label></div>";
    document.getElementById("escVoltar").onclick = lado;
    el.querySelectorAll("[data-ir]").forEach((b) => (b.onclick = () => { a.volta = b.dataset.ir === "pc" ? 0 : Date.now() + 20000; ir(a, b.dataset.ir); }));
    document.getElementById("escAbrirAba").onclick = () => irAba(a.aba);
    document.getElementById("escAtivoDet").onchange = (e) => ligar(a, e.target.checked);
  }
  function ligar(a, on) {
    a.ativo = on; gravarConfig(); montar();
    if (on) entrar(a); else sair(a);
    interpretarBadges(); AG.forEach(desenharSinal); mural(); numeros(); cartoes();
  }
  function interpretarBadges() { AG.forEach((a) => { a.badge = a.ativo ? ITENS.filter((i) => i.tipo === "atencao" && i.quem === a.id).length : 0; }); }
  function mural() {
    const el = document.getElementById("escMural"); if (!el) return;
    const lido = document.getElementById("escLido");
    if (lido) lido.textContent = DADOS ? "atualizado às " + hora(DADOS.lidoEm) : "carregando…";
    const quemVe = (i) => !i.quem || (ag(i.quem) && ag(i.quem).ativo);
    const bloco = (tipo, titulo, cor, vazio) => {
      const lista = ITENS.filter((i) => i.tipo === tipo && quemVe(i));
      return '<div><h4><span class="esc-dot" style="background:' + cor + '"></span>' + titulo + " · " + lista.length + "</h4>" +
        (lista.length ? '<ul class="esc-itens">' + lista.map((i) => {
          const a = i.quem ? ag(i.quem) : null;
          return '<li class="esc-item ' + (tipo === "atencao" ? "esc-atencao" : "") + '">' +
            (a ? mini(a) : '<span class="esc-pino"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#545454" stroke-width="2" stroke-linecap="round"><path d="M12 17v5"/><path d="M9 10.8V5h6v5.8l2 2.2H7z"/></svg></span>') +
            '<div><div>' + esc(i.texto) + '</div><div class="esc-quem">' + (a ? esc(a.nome) + " · " + esc(a.papel) : "Escritório") + "</div></div>" +
            (i.aba ? '<button class="esc-link" data-aba="' + i.aba + '">Abrir</button>' : "<span></span>") + "</li>";
        }).join("") + "</ul>" : '<div class="esc-vazio">' + vazio + "</div>") + "</div>";
    };
    el.innerHTML = bloco("atencao", "Pontos de atenção", "#C4453C", "Nada pedindo atenção agora. Pode respirar.") + bloco("insight", "Insights", "#7FA6CC", "Ainda sem insights hoje.");
    el.querySelectorAll("[data-aba]").forEach((b) => (b.onclick = () => irAba(b.dataset.aba)));
  }
  function cartoes() {
    const el = document.getElementById("escCards"); if (!el) return;
    el.innerHTML = AG.map((a) => { const f = fraseDe(a);
      return '<div class="esc-card ' + (a.ativo ? "" : "esc-off") + '" data-id="' + a.id + '"><div class="esc-fig">' + mini(a, "-42 -104 84 110") + "</div>" +
        "<h4>" + esc(a.nome) + '</h4><div class="esc-papel">' + esc(a.papel) + '</div><div class="esc-faz"><span class="esc-dot" style="background:' + f.cor + '"></span>' + faz(a) + "</div>" +
        '<label class="esc-chave" data-parar="1"><input type="checkbox" data-liga="' + a.id + '" ' + (a.ativo ? "checked" : "") + "><span></span>" + (a.ativo ? "Ativo" : "Inativo") + "</label></div>"; }).join("");
    el.querySelectorAll(".esc-card").forEach((c) => c.addEventListener("click", (e) => { if (e.target.closest("[data-parar]")) return; abrir(c.dataset.id); document.getElementById("escLado").scrollIntoView({ behavior: "smooth", block: "nearest" }); }));
    el.querySelectorAll("[data-liga]").forEach((i) => i.addEventListener("change", (e) => ligar(ag(i.dataset.liga), e.target.checked)));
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
    await carregarDados();
    AG.forEach((a) => {
      if (!a.ativo || a.fora) return;
      if (a.dormindo && a.ativ === "pc" && !a.path.length) ir(a, "dormindo");
      else if (!a.dormindo && a.ativ === "dormindo" && !a.path.length) ir(a, "pc");
    });
    if (svg) { const r = svg.querySelector(".esc-fixo"); if (r) r.innerHTML = fixo(TEMA); }
    AG.forEach(desenharSinal); numeros(); mural(); cartoes(); aberto ? abrir(aberto) : lado();
    if (b) { b.disabled = false; b.textContent = "Atualizar"; }
  }
  async function mostrar() {
    if (montado) { atualizar(); return; }
    if (carregando) return; carregando = true;
    box.innerHTML = '<div class="esc-vazio">Abrindo o escritório…</div>';
    const cfg = await lerConfig();
    montarEquipe(cfg);
    await carregarDados();
    estrutura();
    AG.forEach(colocar);
    montar(); numeros(); lado(); mural(); cartoes();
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
