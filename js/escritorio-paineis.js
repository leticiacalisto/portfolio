(function () {
  const { E, salvar } = JOGO, U = JOGO.ui, { $, $$, esc } = U, T = JOGO.T;
  const cfg = (k) => { const r = T("painel_config").find((x) => x.chave === k); return r ? r.valor : null; };
  const diaDe = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), hoje = () => diaDe(new Date());

  // ---------- tarefas do dia: três por dia, conferidas pelo que foi salvo ----------
  const PREMIO = 2, XP = 5;
  const conta = { anota: () => (cfg("tarefas") || []).length, marca: () => T("oportunidades").length, etapa: () => T("quadro_subtarefas").filter((s) => s.status === "concluido").length, ideia: () => { const v = cfg("brainstorm_ideias"), L = Array.isArray(v) ? v : (v && v.ideias) || []; return L.filter((x) => !x.deletadaEm).length; } };
  const subiu = (k) => conta[k]() > (E.hoje.base[k] || 0), abriu = (t) => !!E.hoje.abas[t], vai = (t) => () => U.irPara(t);
  const DIA = {
    etapa: { ag: "bia", t: "Avance uma etapa de vídeo", d: "Roteiro, gravação, edição ou revisão.", faz: 1, tem: () => T("quadro_cards").some((c) => c.contrato_id && !c.concluido_em), ok: () => subiu("etapa"), ir: vai("gp-quadro") },
    resolve: { ag: "tati", t: "Resolva uma pendência", d: "Risque pelo menos uma da lista.", faz: 1, area: "tarefas", tem: () => (cfg("tarefas") || []).some((t) => !t.feita), ok: () => (cfg("tarefas") || []).some((t) => t.feita && t.feitaEm && diaDe(new Date(t.feitaEm)) === hoje()), ir: vai("gp-tarefas") },
    anota: { ag: "tati", t: "Anote uma pendência", d: "Tudo o que está anotado para de ocupar a cabeça.", faz: 1, area: "tarefas", ok: () => subiu("anota"), ir: vai("gp-tarefas") },
    marca: { ag: "mel", t: "Coloque uma marca nova na lista", d: "Uma por dia já faz diferença no fim do mês.", faz: 1, area: "comercial", ok: () => subiu("marca"), ir: vai("comercial-oportunidades") },
    ideia: { ag: "faro", t: "Guarde uma ideia", d: "Vale até ideia solta. Você decide depois o que fazer com ela.", faz: 1, area: "criadora", ok: () => subiu("ideia"), ir: vai("cc-brainstorm") },
    prazos: { ag: "bia", t: "Confira os prazos", d: "Passe na Produção e veja o que vence.", ok: () => abriu("gp-quadro"), ir: vai("gp-quadro") },
    caixa: { ag: "nina", t: "Olhe o Fluxo de Caixa", d: "Dois minutinhos pra saber como está o mês.", area: "financeiro", ok: () => abriu("fin-fluxo-caixa"), ir: vai("fin-fluxo-caixa") },
    radar: { ag: "faro", t: "Passe no radar de pautas", d: "Decida pelo menos uma pauta nova.", ok: () => abriu("radar"), ir: () => { passou("radar"); ESCRITORIO.radar(); } },
    planta: { ag: "luma", t: "Espie a planta da próxima obra", d: "Veja o que falta pro escritório crescer.", ok: () => abriu("obras"), ir: () => JOGO.obras() },
  };
  function sorteia() {
    const h = hoje(); if (E.hoje && E.hoje.d === h) return;
    const n = Math.floor(Date.now() / 864e5), gira = (L) => L.map((k, i) => L[(i + n) % L.length]), ks = Object.keys(DIA).filter((k) => (!DIA[k].area || E.areas[DIA[k].area]) && (!DIA[k].tem || DIA[k].tem()));
    const fazer = gira(ks.filter((k) => DIA[k].faz)).slice(0, 2), ver = gira(ks.filter((k) => !DIA[k].faz)).slice(0, 3 - fazer.length), base = {};
    Object.keys(conta).forEach((k) => (base[k] = conta[k]())); E.hoje = { d: h, ids: [...fazer, ...ver], feitas: {}, premio: false, base, abas: {} }; salvar();
  }
  function conferirDia() {
    if (!window.ESCRITORIO || !ESCRITORIO.pronto()) return; sorteia(); const H = E.hoje; let mudou = false;
    H.ids.forEach((k) => { if (H.feitas[k] || !DIA[k].ok()) return; H.feitas[k] = 1; mudou = true; E.xpFila.push([DIA[k].ag, XP]); U.aviso("Tarefa do dia feita: “" + DIA[k].t + "”. +" + XP + " XP"); });
    if (!H.premio && H.ids.every((k) => H.feitas[k])) { H.premio = true; mudou = true; E.moedas += PREMIO; U.confete(); U.aviso("As 3 tarefas de hoje estão feitas! +" + PREMIO + " moedas"); }
    if (mudou) salvar();
  }
  const passou = (t) => { if (!E.dentro) return; sorteia(); if (!E.hoje.abas[t]) { E.hoje.abas[t] = 1; salvar(); JOGO.conferir(); } };
  const quem = (id) => (window.ESCRITORIO ? ESCRITORIO.retrato(id + "-hud", ESCRITORIO.quem(id), "r") : "");
  function hojeHtml() {
    sorteia(); const H = E.hoje, n = H.ids.filter((k) => H.feitas[k]).length;
    return '<div class="dia-topo"><div><b>' + (n === 3 ? "Tudo feito por hoje!" : n ? "Falta" + (n === 2 ? " só uma" : "m duas") + " pro prêmio" : "Três tarefinhas e um prêmio") + '</b><div class="dia-linha" role="img" aria-label="' + n + ' de 3 feitas">' + [1, 2, 3].map((i) => '<i class="' + (i <= n ? "ok" : "") + '"></i>').join("") + '</div></div><div class="dia-bau ' + (H.premio ? "aberto" : "") + '">' + BAU(H.premio) + "<small>+" + PREMIO + ' moedas</small></div></div><ul class="hud-dia">' + H.ids.map((k) => { const x = DIA[k], ok = H.feitas[k]; return '<li class="' + (ok ? "ok" : "") + '" style="--mc:' + JOGO.corAg(x.ag) + '">' + quem(x.ag) + "<div><b>" + x.t + "</b><small>" + (ok ? "Feita! +" + XP + " XP" : x.d) + "</small></div>" + (ok ? '<span class="hud-ok" aria-label="Feita">✓</span>' : '<button type="button" class="jogo-bt f" data-dia="' + k + '">Bora</button>') + "</li>"; }).join("") + '</ul><p class="hud-nota">' + (H.premio ? "Prêmio do dia garantido. Amanhã chegam três novas." : "Cada uma vale " + XP + " XP. As três juntas dão " + PREMIO + " moedas.") + "</p>";
  }

  const BAU = (ab) => '<svg viewBox="0 0 64 56" aria-hidden="true">' + (ab ? '<path d="M10 24Q10 4 32 4T54 24z" fill="#8F623E"/><path d="M15 24Q17 9 32 9T49 24z" fill="#5E3D26"/><circle cx="24" cy="23" r="6" fill="#F9D562"/><circle cx="34" cy="20" r="6" fill="#F4C84E"/><circle cx="42" cy="24" r="6" fill="#F9D562"/>' : '<path d="M8 28V22Q8 8 22 8H42Q56 8 56 22V28z" fill="#C98F5C"/><path d="M12 20Q13 12 22 12H38" stroke="#E8BC8C" stroke-width="3" fill="none" stroke-linecap="round"/>') + '<rect x="8" y="27" width="48" height="24" rx="5" fill="#B27A4A"/><path d="M8 27h48v5H8z" fill="#8F623E"/><rect x="15" y="27" width="6" height="24" fill="#F0C048"/><rect x="43" y="27" width="6" height="24" fill="#F0C048"/><rect x="26" y="24" width="12" height="13" rx="3" fill="#F9D562"/><circle cx="32" cy="30" r="2.200" fill="#7A5644"/></svg>';

  // ---------- painéis ----------
  const TIT = { hoje: "Tarefas de hoje", missoes: "Jornada com a Luma", equipe: "A equipe", ajustes: "Ajustes do escritório" };
  let aberto = null, disse = "", tF;
  function painel(k) {
    const p = $("#hudPainel"); if (!p) return; document.body.classList.remove("hud-aberto-mais"); const j = $("#jgJanX"); if (j && !$("#jgJanela").hidden) j.click();
    if (JOGO.etapaAtual) JOGO.etapaAtual(); aberto = k; p.hidden = $("#hudFora").hidden = false; $("#hudTit").textContent = TIT[k]; $$(".hud-sec", p).forEach((s) => (s.hidden = s.dataset.sec !== k)); pintar(); $(".hud-corpo", p).scrollTop = 0; $("#hudX").focus({ preventScroll: true });
  }
  function fecharPainel() { aberto = null; const p = $("#hudPainel"); if (p) p.hidden = $("#hudFora").hidden = true; document.body.classList.remove("hud-aberto-mais"); pintar(); }
  function pintar() {
    if (!$("#hudLe") || !window.ESCRITORIO || !ESCRITORIO.pronto()) return; sorteia();
    const n = { aulas: 0, hoje: E.hoje.ids.filter((k) => !E.hoje.feitas[k]).length, missoes: 0, radar: ESCRITORIO.pautas(), equipe: 0, obras: JOGO.podeObra() ? "!" : 0 };
    $$("[data-conta]").forEach((b) => { let i = $("i", b); const v = n[b.dataset.conta]; if (v && !i) { b.insertAdjacentHTML("beforeend", "<i></i>"); i = $("i", b); } if (i) { i.hidden = !v; i.textContent = v || ""; } b.setAttribute("aria-expanded", b.dataset.painel ? b.dataset.painel === aberto : false); });
    if (aberto) { const s = $('.hud-sec[data-sec="' + aberto + '"] [data-vivo]'); if (s && !(aberto === "missoes" && s.contains(document.activeElement) && /TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.value)) { s.innerHTML = aberto === "hoje" ? hojeHtml() : JOGO.missoesHtml(aberto); JOGO.ligar(s); $$("[data-dia]", s).forEach((b) => (b.onclick = () => { fecharPainel(); DIA[b.dataset.dia].ir(); })); } }
    const m = JOGO.atual(), le = $("#hudLe");
    const tit = m ? m.t : "Tudo certo por aqui!", faz = m ? m.faz : "Que tal as tarefas de hoje?", chave = tit + faz;
    if (!$(".hud-fala", le)) le.innerHTML = '<div class="hud-fala"><button type="button" class="hud-busto" data-painel="missoes" title="Falar com a Luma">' + GENTE.busto(JOGO.LE) + '</button><div class="hud-balao"><div class="hud-txt"></div><div class="hud-acao"></div></div></div><div class="hud-obra"></div>';
    $(".hud-txt", le).innerHTML = "<small>" + (m ? "Jornada · passo " + m.passo + " de " + m.passos : "Jornada completa") + "</small><b>" + esc(tit) + "</b><p>" + esc(faz) + "</p>";
    $(".hud-acao", le).innerHTML = '<button class="jogo-bt" data-painel="hoje">Tarefas de hoje</button><button class="jogo-bt f" data-painel="missoes">Ver a jornada</button>'; $(".hud-obra", le).innerHTML = JOGO.faixaObra();
    if (chave !== disse) { disse = chave; const f = $(".hud-fala", le); f.classList.add("falando"); clearTimeout(tF); tF = setTimeout(() => f.classList.remove("falando"), 2600); }
    JOGO.ligar(le);
  }
  // cliques da tela (vale também pro que é redesenhado)
  document.addEventListener("click", (ev) => { const b = ev.target.closest && ev.target.closest("[data-painel],[data-mais],#hudX,#hudFora,.hud-dir button"); if (!b) return;
    if (b.id === "hudX" || b.id === "hudFora") return fecharPainel();
    if (b.hasAttribute("data-mais")) { const ab = document.body.classList.contains("hud-aberto-mais"); fecharPainel(); document.body.classList.toggle("hud-aberto-mais", !ab); return; }
    if (!b.dataset.painel) return fecharPainel();
    const k = b.dataset.painel; if (k === aberto) return fecharPainel(); if (k === "equipe") ESCRITORIO.lista(); painel(k); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && aberto) fecharPainel(); });
  document.addEventListener("click", (ev) => { const b = ev.target.closest && ev.target.closest(".item-nav[data-tab]"); if (b && !JOGO.trancada(b.dataset.tab)) setTimeout(() => passou(b.dataset.tab), 1200); });
  document.addEventListener("click", (ev) => { const b = ev.target.closest && ev.target.closest('[data-ferr="radar"]'); if (b) passou("radar"); });
  // o que ela acabou de fazer nas outras abas conta ao voltar pro escritório
  Object.assign(JOGO, { painel, fecharPainel, pintarTela: pintar, conferirDia, passou });
})();
