// =====================================================================
// ABA INSTAGRAM: PÚBLICO (Fase 3 do plano)
//  - Quem te segue x quem engajou no mês (idade, gênero, cidades, países)
//  - Horários: quando os seguidores ficam online (a Meta manda no horário
//    do Pacífico; aqui vira horário de Brasília) e o alcance real dos seus
//    posts por faixa de horário e dia da semana
//  - Teste da dobradinha: o Reel perde alcance quando sai outro post no
//    mesmo dia? (plano 2027: dobradinha seg, ter e sex)
// Dados: ig_publico e ig_posts (ig-coleta).
// =====================================================================
(function () {
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nBR = (n) => Number(n || 0).toLocaleString("pt-BR");
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const FUSO_BR = "America/Sao_Paulo";
  const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const DIAS_LONGOS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
  const GENERO = { F: "Mulheres", M: "Homens", U: "Não informado" };
  const PAISES = { BR: "Brasil", PT: "Portugal", US: "Estados Unidos", AR: "Argentina", PY: "Paraguai", ES: "Espanha", IT: "Itália", DE: "Alemanha", FR: "França", GB: "Reino Unido", JP: "Japão", UY: "Uruguai", CL: "Chile", MX: "México", AO: "Angola", CA: "Canadá", IE: "Irlanda", CH: "Suíça", BE: "Bélgica", NL: "Holanda" };
  const FAIXAS = [["Madrugada", 0, 6], ["Manhã", 6, 11], ["Almoço", 11, 14], ["Tarde", 14, 17], ["Fim de tarde", 17, 20], ["Noite", 20, 24]];

  let vez = 0;
  let formatoHora = "reel";

  // hora e dia da semana no horário de Brasília
  const partesBR = (iso) => {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: FUSO_BR, hour: "numeric", hour12: false, weekday: "short", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
    const v = (t) => (p.find((x) => x.type === t) || {}).value;
    return { hora: Number(v("hour")) % 24, dia: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(v("weekday")), data: v("year") + "-" + v("month") + "-" + v("day") };
  };
  // diferença em horas entre Brasília e outro fuso numa data
  function diferenca(fuso, iso) {
    const d = iso ? new Date(iso) : new Date();
    const hora = (tz) => Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hour12: false }).format(d)) % 24;
    let dif = hora(FUSO_BR) - hora(fuso);
    if (dif > 12) dif -= 24; if (dif < -12) dif += 24;
    return dif;
  }
  const mediana = (l) => { if (!l.length) return null; const s = l.slice().sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  async function publico(box) {
    const minha = ++vez;
    box.innerHTML = '<div class="cartao"><p class="igp-dica">Carregando...</p></div>';
    const [pub, posts] = await Promise.all([
      sb.from("ig_publico").select("*"),
      sb.from("ig_posts").select("media_id, publicado_em, formato, alcance, serie, link, miniatura, teste").order("publicado_em", { ascending: false }).limit(400),
    ]);
    if (minha !== vez) return;
    if (pub.error) { box.innerHTML = '<div class="cartao"><p class="rot-aviso alerta">Falta rodar o js/instagram-estrategia-setup.sql no Supabase (parte da Fase 3).</p></div>'; return; }
    const P = {}; (pub.data || []).forEach((r) => { P[r.chave] = r.dados; P[r.chave + "_em"] = r.atualizado; });
    // Reel teste só vai pra quem não segue: fica fora de horários e da dobradinha
    const lista = (posts.data || []).filter((p) => p.alcance != null && !p.teste);
    if (!P.seg_age) {
      box.innerHTML = '<div class="cartao"><p class="igp-dica">Os dados do público chegam na próxima coleta. Clique em "Atualizar agora" em qualquer outra vista.</p></div>';
      return;
    }
    box.innerHTML =
      '<div class="ige-barra-topo"><p class="igp-dica">Direto da Meta · seguidores agora e quem engajou neste mês · horários em Brasília</p></div>' +
      blocoQuem(P) + blocoHorarios(P, lista) + blocoDobradinha(lista);
    box.querySelectorAll("[data-fh]").forEach((b) => b.addEventListener("click", () => { formatoHora = b.dataset.fh; publico(box); }));
  }

  // ---------------- quem ----------------
  const val = (P, k) => ((P[k] && P[k].valores) || []);
  function blocoQuem(P) {
    const gen = val(P, "seg_gender"), genTot = gen.reduce((s, x) => s + x.v, 0);
    const genEng = val(P, "eng_gender"), genEngTot = genEng.reduce((s, x) => s + x.v, 0);
    const mulheres = pct((gen.find((x) => x.k === "F") || {}).v || 0, genTot);
    const mulheresEng = pct((genEng.find((x) => x.k === "F") || {}).v || 0, genEngTot);
    const idades = val(P, "seg_age").sort((a, b) => a.k.localeCompare(b.k));
    const idadesEng = val(P, "eng_age");
    const totI = idades.reduce((s, x) => s + x.v, 0), totIE = idadesEng.reduce((s, x) => s + x.v, 0);
    const maxI = Math.max(1, ...idades.map((x) => pct(x.v, totI)), ...idadesEng.map((x) => pct(x.v, totIE)));
    const cel = val(P, "seg_age_gender").sort((a, b) => b.v - a.v)[0];
    const celTot = val(P, "seg_age_gender").reduce((s, x) => s + x.v, 0);
    const cidades = val(P, "seg_city").sort((a, b) => b.v - a.v).slice(0, 8);
    const maxC = Math.max(1, ...cidades.map((x) => x.v));
    const paises = val(P, "seg_country").sort((a, b) => b.v - a.v);
    const totP = paises.reduce((s, x) => s + x.v, 0);
    const jovemEng = pct(((idadesEng.find((x) => x.k === "13-17") || {}).v || 0) + ((idadesEng.find((x) => x.k === "18-24") || {}).v || 0), totIE);
    const jovemSeg = pct(((idades.find((x) => x.k === "13-17") || {}).v || 0) + ((idades.find((x) => x.k === "18-24") || {}).v || 0), totI);
    const resumo = cel ? "Seu público principal: <b>" + esc(GENERO[cel.k.split("|")[1]] || "").toLowerCase() + " de " + esc(cel.k.split("|")[0]) + " anos</b> (" + pct(cel.v, celTot) + "% dos seguidores)." : "";
    const avisoJovem = jovemEng - jovemSeg >= 8
      ? " Quem engaja é mais novo que quem segue: " + jovemEng + "% tem até 24 anos, contra " + jovemSeg + "% dos seguidores. Os Reels estão chegando num público mais jovem, que nem sempre é cliente de marca."
      : "";

    return '<div class="igp-graficos">' +
      '<div class="cartao"><h2>Quem te segue</h2><p class="igp-dica">' + resumo + avisoJovem + "</p>" +
        '<div class="igpu-genero"><div><span>Mulheres</span><strong>' + mulheres + '%</strong><small>seguidores</small></div><div><span>Mulheres</span><strong>' + mulheresEng + '%</strong><small>quem engajou no mês</small></div></div>' +
        '<h3 class="igpu-sub">Idade</h3><div class="igpu-idades">' + idades.map((x) => {
          const e = idadesEng.find((y) => y.k === x.k) || { v: 0 };
          return '<div class="igpu-idade"><span>' + esc(x.k) + '</span><div class="igpu-par"><i class="seg" style="width:' + (pct(x.v, totI) / maxI) * 100 + '%"></i><b>' + pct(x.v, totI) + '%</b></div><div class="igpu-par"><i class="eng" style="width:' + (pct(e.v, totIE) / maxI) * 100 + '%"></i><b>' + pct(e.v, totIE) + "%</b></div></div>";
        }).join("") + "</div>" +
        '<div class="ige-legenda"><span><i style="background:var(--grafite)"></i>Seguidores</span><span><i style="background:#E4A2A8"></i>Quem engajou no mês</span></div>' +
      "</div>" +
      '<div class="cartao"><h2>Onde estão</h2><p class="igp-dica">' + pct((paises.find((x) => x.k === "BR") || {}).v || 0, totP) + "% no Brasil" +
        (paises[1] ? ", depois " + esc(PAISES[paises[1].k] || paises[1].k) + " (" + pct(paises[1].v, totP) + "%)" : "") + ". Bom argumento pra marca regional: mostre a cidade dela aqui.</p>" +
        '<div class="igc-fas">' + cidades.map((x) => '<div class="igc-fa"><span>' + esc(x.k.replace(/ \(state\)/, "").replace(", ", " · ")) + '</span><div class="ige-mini"><div><i style="width:' + (x.v / maxC) * 100 + '%"></i></div><span>' + nBR(x.v) + "</span></div><span></span></div>").join("") + "</div>" +
      "</div></div>";
  }

  // ---------------- horários ----------------
  function blocoHorarios(P, posts) {
    // mapa online convertido pra Brasília
    let online = null, melhor = null;
    if (P.online && P.online.horas) {
      const dif = diferenca(P.online.fuso || "America/Los_Angeles", P.online.dia);
      online = Array(24).fill(0);
      Object.entries(P.online.horas).forEach(([h, v]) => { online[(Number(h) + dif + 48) % 24] = Number(v) || 0; });
      let soma = -1;
      for (let h = 0; h < 24; h++) { const s = online[h] + online[(h + 1) % 24]; if (s > soma) { soma = s; melhor = h; } }
    }
    const maxO = online ? Math.max(1, ...online) : 1;
    const nota = (h) => (online ? pct(online[h], maxO) : null);

    // alcance real por faixa e por dia
    const doFormato = posts.filter((p) => (formatoHora === "reel" ? p.formato === "reel" : p.formato !== "reel"));
    const porFaixa = FAIXAS.map(([nome, a, b]) => { const l = doFormato.filter((p) => { const h = partesBR(p.publicado_em).hora; return h >= a && h < b; }).map((p) => p.alcance); return { nome, n: l.length, med: mediana(l) }; });
    const porDia = DIAS.map((nome, i) => { const l = doFormato.filter((p) => partesBR(p.publicado_em).dia === i).map((p) => p.alcance); return { nome, i, n: l.length, med: mediana(l) }; });
    const maxF = Math.max(1, ...porFaixa.map((x) => x.med || 0)), maxD = Math.max(1, ...porDia.map((x) => x.med || 0));
    const topFaixa = porFaixa.filter((x) => x.n >= 3).sort((a, b) => b.med - a.med)[0];
    const topDia = porDia.filter((x) => x.n >= 3).sort((a, b) => b.med - a.med)[0];
    const barra = (x, max) => '<div class="igpu-col"><div class="igpu-bar"><i style="height:' + (x.med ? Math.max(3, (x.med / max) * 100) : 0) + '%"></i></div><b>' + (x.med == null ? "·" : nBR(Math.round(x.med))) + "</b><span>" + esc(x.nome) + '</span><small>' + x.n + " post" + (x.n === 1 ? "" : "s") + "</small></div>";

    const frases = [];
    if (melhor != null) frases.push("Seus seguidores ficam mais online entre <b>" + melhor + "h e " + ((melhor + 2) % 24) + "h</b>. Às 12h tem " + nota(12) + "% do pico; às 18h, " + nota(18) + "%.");
    if (topFaixa) frases.push("Nos seus " + (formatoHora === "reel" ? "Reels" : "carrosséis e fotos") + ", o maior alcance típico veio no <b>" + topFaixa.nome.toLowerCase() + "</b>" + (topDia ? " e às <b>" + DIAS_LONGOS[topDia.i] + "s</b>" : "") + ".");
    frases.push("Os números de alcance usam a mediana, então um viral não distorce a conta. Faixa com menos de 3 posts ainda é palpite.");

    return '<div class="cartao"><div class="ige-barra-topo" style="margin:0"><div><h2>Melhores horários</h2><p class="igp-dica">' + frases.join(" ") + "</p></div>" +
        '<div class="alternador-visualizacao"><button type="button" class="btn-alternador' + (formatoHora === "reel" ? " ativo" : "") + '" data-fh="reel">Reels</button><button type="button" class="btn-alternador' + (formatoHora !== "reel" ? " ativo" : "") + '" data-fh="feed">Carrossel e foto</button></div></div>' +
      (online ? '<h3 class="igpu-sub">Seguidores online por hora</h3><div class="igpu-horas">' + online.map((v, h) =>
        '<div class="igpu-hora' + (h === 12 || h === 18 ? " plano" : "") + '" title="' + h + "h: " + nBR(v) + ' seguidores online"><i style="opacity:' + (0.12 + 0.88 * (v / maxO)).toFixed(2) + '"></i><span>' + h + "</span></div>").join("") +
        '</div><p class="igp-dica" style="margin-top:6px">Bordinha = os horários do plano (12h e 18h).</p>' : "") +
      '<div class="igp-graficos" style="margin-top:18px"><div><h3 class="igpu-sub">Alcance típico por horário de postagem</h3><div class="igpu-cols">' + porFaixa.map((x) => barra(x, maxF)).join("") + "</div></div>" +
        '<div><h3 class="igpu-sub">Alcance típico por dia da semana</h3><div class="igpu-cols">' + porDia.map((x) => barra(x, maxD)).join("") + "</div></div></div>" +
    "</div>";
  }

  // ---------------- dobradinha ----------------
  function blocoDobradinha(posts) {
    const porDia = new Map();
    posts.forEach((p) => { const d = partesBR(p.publicado_em).data; porDia.set(d, (porDia.get(d) || 0) + 1); });
    const reels = posts.filter((p) => p.formato === "reel");
    const sozinho = reels.filter((p) => porDia.get(partesBR(p.publicado_em).data) === 1).map((p) => p.alcance);
    const junto = reels.filter((p) => porDia.get(partesBR(p.publicado_em).data) > 1).map((p) => p.alcance);
    const mS = mediana(sozinho), mJ = mediana(junto);
    // dias do plano: dobradinha seg/ter/sex x reel sozinho qua/qui
    const diaDe = (p) => partesBR(p.publicado_em).dia;
    const planoDob = reels.filter((p) => [1, 2, 5].includes(diaDe(p))).map((p) => p.alcance);
    const planoSol = reels.filter((p) => [3, 4].includes(diaDe(p))).map((p) => p.alcance);
    const pouco = sozinho.length < 4 || junto.length < 4;
    let veredito, tipo;
    if (pouco) { veredito = "Ainda tem pouco post pra concluir (" + sozinho.length + " Reels sozinhos e " + junto.length + " com outro post no dia). Siga a grade do plano por umas 3 semanas que o resultado aparece aqui sozinho."; tipo = ""; }
    else {
      const r = mJ / Math.max(1, mS);
      if (r >= 0.9) { veredito = "A dobradinha <b>não está atrapalhando</b> o Reel: com outro post no dia ele alcança " + Math.round(r * 100) + "% do que alcança sozinho. Pode manter a grade."; tipo = "ok"; }
      else { veredito = "Com outro post no mesmo dia o Reel alcança <b>" + Math.round((1 - r) * 100) + "% menos</b>. Teste soltar o carrossel 18h ou mais tarde, longe do Reel das 12h, ou passe o carrossel pro dia seguinte."; tipo = "alerta"; }
    }
    const linha = (rot, l, m) => '<div class="ige-ritmo"><span>' + rot + "</span><strong>" + (m == null ? "·" : nBR(Math.round(m))) + "</strong> de alcance típico<br><small>" + l.length + " Reel" + (l.length === 1 ? "" : "s") + "</small></div>";
    return '<div class="cartao"><h2>Teste da dobradinha</h2><p class="igp-dica">O plano põe Reel e carrossel no mesmo dia na segunda, na terça e na sexta. Aqui a gente vê se o segundo post rouba alcance do Reel.</p>' +
      '<div class="ige-ritmos" style="margin-top:14px">' + linha("Reel sozinho no dia", sozinho, mS) + linha("Reel com outro post no dia", junto, mJ) + "</div>" +
      '<div class="ige-status ' + (tipo === "ok" ? "verde" : tipo === "alerta" ? "amarelo" : "") + '" style="' + (tipo ? "" : "background:var(--creme)") + '">' + veredito + "</div>" +
      '<p class="igp-dica" style="margin-top:10px">Pelos dias da grade: Reels de seg, ter e sex têm alcance típico de ' + (mediana(planoDob) == null ? "·" : nBR(Math.round(mediana(planoDob)))) + " (" + planoDob.length + "); de qua e qui, " + (mediana(planoSol) == null ? "·" : nBR(Math.round(mediana(planoSol)))) + " (" + planoSol.length + ").</p>" +
    "</div>";
  }

  window.IGPU = { publico };
})();
