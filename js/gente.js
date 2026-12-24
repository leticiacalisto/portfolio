// As pessoas do studio, desenhadas do zero: GENTE.corpo (sala) e GENTE.busto (falas, com movimento).
(function () {
  const tom = (hex, p) => { const n = parseInt(String(hex).slice(1), 16), f = (v) => Math.round(p < 0 ? v * (1 + p) : v + (255 - v) * p), h = (v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0"); return "#" + h(f(n >> 16)) + h(f((n >> 8) & 255)) + h(f(n & 255)); };
  const QUEM = {
    bia: { pele: "#E9B48F", cab: "#4A2C20", tipo: "coque2", roupa: "colete", cor: "#8E84CF", coisa: "prancheta" },
    tati: { pele: "#8A5638", cab: "#231612", tipo: "chanel", roupa: "cardigan", cor: "#57AD9C", coisa: "bloco" },
    mel: { pele: "#F3CBAE", cab: "#B9793C", tipo: "longo", roupa: "blazer", cor: "#C08A5A", coisa: "pasta" },
    nina: { pele: "#C78E68", cab: "#2A1D1A", tipo: "curto", roupa: "terno", cor: "#4F7A5C", coisa: "calculadora", oculos: true },
    rosa: { pele: "#F0C2A2", cab: "#8C3B34", tipo: "rabo", roupa: "jeans", cor: "#E08C9A", coisa: "celular" },
    faro: { pele: "#D9A27C", cab: "#2C211D", tipo: "topete", roupa: "moletom", cor: "#5E8FC2", coisa: "camera", barba: true },
    luma: { pele: "#F3CDB0", cab: "#1F1715", tipo: "ondas", roupa: "camisa", cor: "#5F9470" },
  };
  const CABELOS = [["longo", "Longo"], ["cachos", "Cachos"], ["black", "Crespo"], ["coque2", "Coque"], ["rabo", "Rabo de cavalo"], ["chanel", "Chanel"], ["curto", "Curtinho"], ["topete", "Topete"]];
  const ROUPAS = [["blazer", "Blazer"], ["camisa", "Camisa"], ["moletom", "Moletom"], ["jeans", "Jaqueta jeans"], ["vestido", "Vestido"], ["colete", "Colete"]];
  const CORES = ["#D98A94", "#C08A5A", "#EFC46A", "#7FA88A", "#6D97C4", "#8E84CF", "#3F4048"];
  const ficha = (a) => Object.assign({}, QUEM[a.id] || { pele: a.cor || "#E8BE9F", cab: a.cab || "#3A241B", tipo: a.tipo || "longo", roupa: a.roupa || "blazer", cor: a.pano || "#D98A94" }, { v: a.visual || {}, cg: a.cg == null ? 1 : a.cg, func: !!QUEM[a.id] && a.id !== "luma" });
  let nn = 0;
  const bolas = (L, r, c, c2) => L.map((p, i) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (p[2] || r) + '" fill="' + (i % 3 ? c : c2) + '"/>').join("");
  const p = (d, f, x) => '<path d="' + d + '" fill="' + f + '"' + (x ? " " + x : "") + "/>";
  const ln = (d, c, w) => '<path d="' + d + '" stroke="' + c + '" stroke-width="' + w + '" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';

  // ---------- corpo inteiro, pés em 0,0 ----------
  function corpo(a) {
    const q = ficha(a), P = q.pele, Ps = tom(P, -0.14), C = q.cab, Cs = tom(C, -0.28), Cl = tom(C, 0.13), R = q.cor, Rs = tom(R, -0.16);
    const saia = q.roupa === "vestido" || q.roupa === "blazer" && a.id === "mel", calca = { colete: "#5B6F92", jeans: "#F4EEE6", moletom: "#474B55", cardigan: "#E9DFD0", terno: tom(R, -0.12), camisa: "#6E86A8" }[q.roupa] || "#3F4048";
    const chefe = q.func && q.cg >= 3, pano = chefe ? (q.cg >= 4 ? "#33343C" : tom(R, -0.3)) : null;
    const tras = {
      longo: p("M-24 -50Q-28 -20 -22 -20H22Q28 -20 24 -50Z", Cs), chanel: p("M-25 -54Q-29 -33 -23 -32H23Q29 -33 25 -54Z", Cs), rabo: p("M14 -70Q38 -70 32 -40Q30 -27 24 -26Q27 -44 15 -56Z", Cs),
      cachos: bolas([[-24, -58], [24, -58], [-27, -47], [27, -47], [-26, -36], [26, -36], [-20, -28], [20, -28]], 8, C, Cl), black: bolas([[0, -62, 25], [-20, -62, 15], [20, -62, 15], [-23, -49, 11], [23, -49, 11]], 0, C, C), coque2: '<circle cy="-79" r="8.500" fill="' + C + '"/>' + p("M2 -87a8.500 8.500 0 0 1 0 17z", Cs),
    }[q.tipo] || "";
    const franja = {
      curto: p("M-24 -46V-58Q-24 -77 0 -77Q24 -77 24 -58V-46L20 -52V-58Q4 -56 -8 -66Q-12 -58 -20 -57V-52Z", C) + p("M6 -76.500Q24 -76 24 -58V-46L20 -52V-58Q12 -57 6 -59Z", Cs),
      topete: p("M-23 -50V-60Q-27 -78 -4 -79Q14 -86 21 -74Q26 -68 23 -50L20 -58Q17 -64 4 -64Q-12 -63 -18 -66L-20 -57Z", C) + p("M12 -80.500Q26 -74 23 -50L20 -58Q17 -64 8 -64Z", Cs),
      chanel: p("M-24 -44V-58Q-24 -77 0 -77Q24 -77 24 -58V-44L20 -48V-60H-20V-48Z", C) + p("M6 -76.500Q24 -76 24 -58V-44L20 -48V-60H6Z", Cs),
      cachos: bolas([[-20, -61], [-13, -70], [-3, -74], [8, -73], [18, -66], [23, -57, 5.500]], 7.500, C, Cl),
      black: bolas([[-20, -63], [-11, -70], [0, -72], [11, -70], [20, -63]], 8.500, C, C),
    }[q.tipo] || p("M-24 -44V-58Q-24 -77 0 -77Q24 -77 24 -58V-44Q22 -52 19 -58Q6 -58 -4 -68Q-8 -58 -19 -56Q-22 -52 -24 -44Z", C) + p("M8 -76.500Q24 -75 24 -58V-44Q22 -52 19 -58Q13 -58 8 -61Z", Cs);
    const T = "M-11 -37H11Q14 -37 14 -33L15 -13H-15L-14 -33Q-14 -37 -11 -37Z", meio = "M1 -37H11Q14 -37 14 -33L15 -13H1Z", br = "#FFFFFF";
    const gola = p("M-6 -37H6L0 -30Z", P);
    const sobre = (c) => p("M-11 -37H-5L-2 -13H-15L-14 -33Q-14 -37 -11 -37Z", c) + p("M11 -37H5L2 -13H15L14 -33Q14 -37 11 -37Z", tom(c, -0.13));
    let tr = {
      colete: p(T, br) + p(meio, "#EDEBF3") + gola + sobre(R) + ln("M-10 -21h5M5 -21h5", Rs, 1.6), cardigan: p(T, br) + [-32, -27, -22, -17].map((y) => '<rect x="-7" y="' + y + '" width="14" height="2" fill="#D9655F"/>').join("") + gola + sobre(R),
      blazer: p(T, br) + gola + sobre(R) + p("M-5 -37L-9 -31L-3 -22ZM5 -37L9 -31L3 -22Z", tom(R, 0.2)), terno: p(T, br) + p("M-2 -34h4l1.500 13L0 -18l-3.500 -3z", "#E3B95B") + sobre(R) + p("M-5 -37L-9 -31L-3 -22ZM5 -37L9 -31L3 -22Z", tom(R, 0.16)),
      jeans: p(T, R) + p(meio, Rs) + gola + sobre("#7593BC") + ln("M-12 -28h5M7 -28h5", "#F2C879", 1.200), moletom: p(T, R) + p(meio, Rs) + p("M-9 -38Q0 -28 9 -38L7 -34Q0 -26 -7 -34Z", tom(R, 0.22)) + p("M-7 -22H7L9 -14H-9Z", tom(R, 0.1)), camisa: p(T, R) + p(meio, Rs) + p("M-7 -38L0 -31L7 -38L4 -29L0 -31L-4 -29Z", br) + ln("M0 -30V-14", tom(R, -0.3), 0.900),
      vestido: p("M-10 -37H10Q12 -37 13 -31L19 -8H-19L-13 -31Q-12 -37 -10 -37Z", R) + p("M1 -37H10Q12 -37 13 -31L19 -8H1Z", Rs) + gola,
    }[q.roupa];
    if (chefe && !["blazer", "terno"].includes(q.roupa)) tr += sobre(pano) + p("M-5 -37L-9 -31L-3 -22ZM5 -37L9 -31L3 -22Z", q.cg >= 4 ? "#E3B95B" : tom(pano, 0.18)); else if (q.cg >= 4 && q.func) tr += ln("M-5 -37L-9 -31L-3 -22M5 -37L9 -31L3 -22", "#F4C84E", 1.500);
    if (q.func && q.cg === 0 || q.roupa === "cardigan") tr += ln("M-5 -36L0 -25L5 -36", "#D9655F", 1.200) + '<rect x="-3.500" y="-26" width="7" height="8.500" rx="1.400" fill="#fff" stroke="#B9B2A8" stroke-width=".7"/><circle cy="-23" r="1.500" fill="' + Ps + '"/>';
    if (q.func && q.cg >= 2) tr += '<circle cx="-9" cy="-28" r="2" fill="#F4C84E" stroke="#C9A64A" stroke-width=".6"/>';
    const manga = chefe ? pano : { colete: br, jeans: "#7593BC" }[q.roupa] || R, braco = (s) => '<rect x="' + (s < 0 ? -19.500 : 13) + '" y="-36" width="6.500" height="16" rx="3.200" fill="' + (s < 0 ? manga : tom(manga, -0.13)) + '"/><circle cx="' + s * 16.300 + '" cy="-18.500" r="3.500" fill="' + (s < 0 ? P : Ps) + '"/>';
    const coisa = { prancheta: '<g transform="rotate(-8 18 -20)"><rect x="13" y="-28" width="12" height="15" rx="1.500" fill="#B07C4F"/><rect x="14.500" y="-26" width="9" height="11.500" fill="#fff"/><rect x="16.500" y="-29.500" width="5" height="3" rx="1" fill="#8b9099"/></g>', bloco: '<rect x="13" y="-26" width="10" height="11" rx="1" fill="#F4C84E"/>' + ln("M15 -23h6M15 -20h6", "#B08A2A", 1), pasta: '<rect x="11" y="-17" width="15" height="11" rx="2" fill="#7A4E2E"/>' + ln("M15.500 -17v-2.500h6v2.500", "#5A3820", 1.500) + '<rect x="17" y="-13" width="3" height="3" fill="#F4C84E"/>', calculadora: '<rect x="13" y="-27" width="8.500" height="12" rx="1.500" fill="#3F4048"/><rect x="14.500" y="-25.500" width="5.500" height="3" fill="#BFE0C4"/>', celular: '<rect x="14" y="-29" width="6.500" height="11.500" rx="1.500" fill="#2F2F31"/><circle cx="16" cy="-27" r=".9" fill="#7FA6CC"/>', camera: ln("M-7 -36L-4 -24M7 -36L4 -24", "#3A3A3A", 1.200) + '<rect x="-7" y="-26" width="14" height="9" rx="2" fill="#2F2F31"/><circle cy="-21.500" r="3.300" fill="#7FA6CC" stroke="#8b9099"/>' }[q.coisa] || "";
    const olho = (x) => '<rect x="' + (x - 2.300) + '" y="-56" width="4.600" height="6.800" rx="2" fill="#2A1C18"/><circle cx="' + (x + 0.700) + '" cy="-54.200" r="1" fill="#fff"/><rect x="' + (x - 4) + '" y="-61.500" width="8" height="2.300" rx="1.100" fill="' + Cs + '"/>';
    const v = q.v; let s = '<ellipse rx="22" ry="5" fill="#14110D" opacity=".1"/>' + tras;
    s += saia ? '<rect x="-8" y="-12" width="5.500" height="11" fill="' + P + '"/><rect x="2.500" y="-12" width="5.500" height="11" fill="' + Ps + '"/>' + (q.roupa === "blazer" ? p("M-14 -15H14L15 -6H-15Z", "#4A3A34") : "") : '<rect x="-12" y="-16" width="11" height="14" rx="2" fill="' + calca + '"/><rect x="1" y="-16" width="11" height="14" rx="2" fill="' + tom(calca, -0.1) + '"/>';
    s += p("M-13 1q0 -5 5 -5h5v5zM13 1q0 -5 -5 -5h-5v5z", "#3A2E2A") + braco(-1) + braco(1) + tr + coisa;
    s += '<rect x="-5" y="-41" width="10" height="6" fill="' + Ps + '"/><circle cx="-22" cy="-52" r="4.500" fill="' + P + '"/><circle cx="22" cy="-52" r="4.500" fill="' + Ps + '"/><circle cx="-22" cy="-52" r="2" fill="' + Ps + '"/>';
    s += '<rect x="-21.500" y="-73" width="43" height="36" rx="14" fill="' + P + '"/>' + p("M7 -73h.500a14 14 0 0 1 14 14v8a14 14 0 0 1 -14 14H4Q17 -44 13 -56Q12 -66 7 -73Z", Ps, 'opacity=".55"');
    if (q.barba) s += p("M-21.500 -54V-50Q-21 -36 0 -36Q21 -36 21.500 -50V-54Q18 -46 12 -46.500Q0 -49 -12 -46.500Q-18 -46 -21.500 -54Z", C);
    s += olho(-9) + olho(9) + '<ellipse cx="-14.500" cy="-46.500" rx="3.300" ry="2" fill="#E0737A" opacity=".35"/><ellipse cx="14.500" cy="-46.500" rx="3.300" ry="2" fill="#E0737A" opacity=".35"/>' + p("M-4 -45.500H4Q3.500 -41 0 -41T-4 -45.500Z", q.barba ? "#FFFFFF" : "#A8433F") + (q.barba ? "" : p("M-3.500 -45.500h7l-.600 1.400h-5.800z", "#fff")) + franja;
    if (q.oculos || v.rosto === "oculos") s += '<g fill="rgba(255,255,255,.28)" stroke="#3A2E2A" stroke-width="1.500"><rect x="-15" y="-58" width="12" height="10" rx="4"/><rect x="3" y="-58" width="12" height="10" rx="4"/></g>' + ln("M-3 -54h6", "#3A2E2A", 1.500);
    if (v.corpo === "cachecol") s += p("M-13 -39Q0 -32 13 -39L14 -33Q0 -26 -14 -33Z", "#C4453C") + '<rect x="4" y="-32" width="6" height="13" rx="2" fill="#A93A32"/>';
    if (v.corpo === "cracha") s += ln("M-6 -36L0 -25L6 -36", "#C4453C", 1.300) + '<rect x="-4" y="-26" width="8" height="9" rx="1.500" fill="#F4D77E" stroke="#C9A64A"/>';
    if (v.cabeca === "fone") s += ln("M-23 -54Q-23 -81 0 -81T23 -54", "#3A3A3A", 3.200) + '<rect x="-27" y="-59" width="7" height="13" rx="3" fill="#3A3A3A"/><rect x="20" y="-59" width="7" height="13" rx="3" fill="#3A3A3A"/>';
    if (v.cabeca === "coroa") s += p("M-11 -73V-84L-5 -78L0 -87L5 -78L11 -84V-73Z", "#F4C84E", 'stroke="#C9A64A"') + '<circle cy="-77" r="1.800" fill="#C4453C"/>';
    return s;
  }

  // ---------- busto grande das conversas ----------
  function busto(a) {
    const q = ficha(a), k = "bu" + nn++, P = q.pele, Ps = tom(P, -0.17), Pr = tom(P, -0.3), C = q.cab, Cs = tom(C, -0.32), Cl = tom(C, 0.16), R = q.cor, Rs = tom(R, -0.18), v = q.v;
    const g = (id, c1, c2, h) => '<linearGradient id="' + k + id + '" x1="0" y1="0" x2="' + (h ? 1 : 0.35) + '" y2="' + (h ? 0 : 1) + '"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient>', u = (id) => "url(#" + k + id + ")";
    const defs = "<defs>" + g("p", tom(P, 0.1), tom(P, -0.07)) + g("c", Cl, Cs) + g("r", tom(R, 0.1), Rs) + g("n", tom(P, -0.02), tom(P, -0.22)) + '<radialGradient id="' + k + 'b"><stop offset="0" stop-color="#DB5F62" stop-opacity=".42"/><stop offset="1" stop-color="#DB5F62" stop-opacity="0"/></radialGradient><radialGradient id="' + k + 'i"><stop offset=".35" stop-color="#2A1712"/><stop offset="1" stop-color="' + (a.id === "mel" || a.id === "rosa" ? "#6E7F45" : "#7A4A2B") + '"/></radialGradient></defs>';
    const cor = u("c");
    const mecha = (d) => ln(d, Cl, 3).replace("/>", ' opacity=".55"/>');
    const tras = {
      longo: p("M66 66C34 104 56 150 34 206C54 236 92 234 104 200H136C148 234 188 236 206 206C184 150 206 104 174 66Z", cor) + mecha("M58 118C52 156 56 182 46 206M184 118C190 156 186 182 196 206"),
      chanel: p("M62 74C40 112 46 160 60 178C78 186 94 180 98 164H142C146 180 162 186 180 178C194 160 200 112 178 74Z", cor) + mecha("M58 120C54 146 60 164 66 172M182 120C186 146 180 164 174 172"),
      rabo: '<g class="g-rabo">' + p("M150 42C204 34 224 92 208 150C202 176 188 190 176 192C190 158 184 108 158 78Z", cor) + mecha("M186 72C202 104 202 142 190 172") + "</g>" + '<ellipse cx="164" cy="56" rx="9" ry="13" transform="rotate(35 164 56)" fill="#F4C84E"/>',
      cachos: bolas([[62, 84, 23], [178, 84, 23], [50, 114, 23], [190, 114, 23], [48, 146, 23], [192, 146, 23], [58, 176, 21], [182, 176, 21], [76, 196, 17], [164, 196, 17]], 0, C, tom(C, 0.07)) + mecha("M42 104q10 -12 20 -4M38 140q10 -12 20 -4M50 172q9 -10 18 -3M182 104q10 -9 18 2M184 140q10 -9 18 2M174 172q9 -8 16 2"),
      black: bolas([[120, 78, 74], [66, 74, 34], [174, 74, 34], [58, 112, 28], [182, 112, 28], [84, 40, 30], [156, 40, 30]], 0, C, C) + mecha("M70 40q10 -9 20 -5M112 20q12 -5 20 1M160 36q10 1 15 9M46 84q3 -11 11 -13"),
      coque2: '<g class="g-rabo"><circle cx="120" cy="32" r="25" fill="' + cor + '"/>' + mecha("M104 28q10 -14 26 -8M108 42q14 4 24 -6") + "</g>", curto: p("M62 96C50 40 190 40 178 96C182 120 176 132 170 134H70C64 132 58 120 62 96Z", cor), topete: p("M64 98C56 58 184 58 176 98C178 112 174 122 170 124H70C66 122 62 112 64 98Z", cor),
    }[q.tipo] || "";
    const fr = {
      cachos: bolas([[74, 72, 15], [88, 58, 17], [108, 50, 18], [130, 50, 18], [151, 58, 17], [166, 73, 14]], 0, C, tom(C, 0.07)) + mecha("M80 54q9 -9 18 -3M102 44q10 -7 19 0M124 44q11 -6 19 2M146 54q10 -2 14 7"),
      black: bolas([[76, 70, 14], [92, 60, 15], [112, 55, 16], [132, 55, 16], [150, 60, 15], [165, 71, 13]], 0, C, C),
      chanel: p("M64 112C52 44 94 34 120 34C148 34 188 44 176 112C174 100 172 92 168 84C140 92 100 92 72 84C68 92 66 100 64 112Z", cor) + mecha("M92 50C88 62 88 74 90 82M118 44C116 60 116 74 118 84M146 48C150 60 150 74 148 82"),
      curto: p("M66 106C52 50 88 32 124 36C160 30 190 58 174 108C172 92 166 84 160 80C136 84 116 74 106 62C100 78 84 84 74 88C70 94 68 98 66 106Z", cor) + mecha("M104 50C114 66 134 74 156 72M90 56C86 66 82 72 76 78"),
      topete: p("M66 102C60 78 62 62 70 56C62 30 100 14 132 22C164 14 188 42 176 74C178 84 176 94 174 102C172 90 168 84 164 80C142 74 112 82 80 72C72 80 68 90 66 102Z", cor) + mecha("M84 58C104 32 136 30 162 46M94 66C116 48 142 48 166 62"),
    }[q.tipo] || p("M65 116C50 52 88 32 122 38C156 30 192 54 175 116C174 96 164 80 132 66C118 82 84 82 74 98C69 102 67 108 65 116Z", cor) + mecha("M126 48C148 54 166 72 170 92M108 52C94 62 80 70 74 84");
    const T = "M26 252C28 214 58 204 98 192Q120 214 142 192C182 204 212 214 214 252Z", br = "#FBF8F3", lado = (c) => p("M26 252C28 214 58 204 96 192L112 252Z", c) + p("M214 252C212 214 182 204 144 192L128 252Z", tom(c, -0.14)), lap = (c) => p("M96 192L78 214L92 220L112 252L118 236ZM144 192L162 214L148 220L128 252L122 236Z", c);
    let ro = {
      blazer: p(T, br) + lado(R) + lap(tom(R, 0.16)), terno: p(T, br) + p("M112 208h16l5 44h-26z", "#E3B95B") + p("M98 193L120 212L142 193L136 224L120 211L104 224Z", "#fff") + lado(R) + lap(tom(R, 0.14)), colete: p(T, br) + ln("M104 200Q120 214 136 200", "#DAD4CB", 3) + lado(R) + ln("M52 236h26M162 236h26", Rs, 3),
      cardigan: p(T, br) + [216, 228, 240].map((y) => '<rect x="92" y="' + y + '" width="56" height="5" fill="#D9655F"/>').join("") + lado(R) + ln("M98 196L114 252M142 196L126 252", tom(R, 0.25), 4), jeans: p(T, u("r")) + lado("#7593BC") + lap("#8FABD0") + ln("M46 232h28M166 232h28", "#F2C879", 2),
      moletom: p(T, u("r")) + p("M84 197Q120 236 156 197Q168 204 158 218Q120 250 82 218Q72 204 84 197Z", tom(R, 0.14)) + ln("M108 226v18M132 226v18", "#fff", 3), camisa: p(T, u("r")) + p("M96 190L120 214L144 190L154 206L134 228L120 214L106 228L86 206Z", tom(R, 0.35)) + ln("M120 216V252", Rs, 2) + '<circle cx="120" cy="234" r="2.500" fill="' + tom(R, -0.35) + '"/>',
      vestido: p("M44 252C44 224 62 212 84 206L92 224Q120 240 148 224L156 206C178 212 196 224 196 252Z", u("r")),
    }[q.roupa];
    const pele = q.roupa === "vestido" ? p("M40 252C42 220 66 206 98 192H142C174 206 198 220 200 252Z", u("p")) : "";
    if (q.func && q.cg >= 3 && !["blazer", "terno"].includes(q.roupa)) { const c = q.cg >= 4 ? "#33343C" : tom(R, -0.3); ro += lado(c) + lap(q.cg >= 4 ? "#E3B95B" : tom(c, 0.16)); }
    if (q.func && q.cg === 0 || q.roupa === "cardigan" || v.corpo === "cracha") ro += ln("M100 198L120 240L140 198", "#D9655F", 3) + '<rect x="109" y="236" width="22" height="20" rx="3" fill="' + (v.corpo === "cracha" ? "#F4D77E" : "#fff") + '" stroke="#B9B2A8"/>';
    if (q.func && q.cg >= 2) ro += '<circle cx="70" cy="228" r="5" fill="#F4C84E" stroke="#C9A64A"/>';
    if (q.coisa === "camera") ro += ln("M92 202L104 252M148 202L136 252", "#2F2F31", 4); if (a.id === "bia") ro += ln("M88 196Q120 228 152 196", "#3F4048", 6) + '<rect x="78" y="186" width="15" height="20" rx="6" fill="#3F4048"/><rect x="147" y="186" width="15" height="20" rx="6" fill="#3F4048"/>'; if (a.id === "mel") ro += ln("M104 200Q120 226 136 200", "#E3B95B", 2) + '<circle cx="120" cy="214" r="3.500" fill="#E3B95B"/>';
    if (v.corpo === "cachecol") ro += p("M84 184Q120 214 156 184L162 206Q120 238 78 206Z", "#C4453C") + p("M132 214h20l6 38h-22z", "#A93A32");
    const olho = (x, s) => '<g transform="translate(' + x + " 113) scale(" + s + ' 1)"><g class="g-olho">' + p("M-15 2Q-7 -13 8 -8Q15 -3 13 6Q6 13 -4 11Q-11 9 -15 2Z", "#fff") + '<g class="g-iris"><circle cx="1" cy="1" r="8.600" fill="' + u("i") + '"/><circle cx="1" cy="1" r="4.300" fill="#160B08"/></g>' + ln("M-16 2Q-7 -14 8 -9Q13 -6 14 -1", "#1F1210", q.barba ? 2.600 : 3.800) + (q.barba ? "" : ln("M-15 1L-20 -4M-13 -3L-17 -8", "#1F1210", 2.200)) + '</g><g class="g-palpebra">' + ln("M-15 3Q0 11 14 3", "#1F1210", 3.200) + "</g></g>";
    const brilho = '<g class="g-brilho"><circle cx="102" cy="110" r="2.600" fill="#fff"/><circle cx="144" cy="110" r="2.600" fill="#fff"/></g>';
    const sob = (x, s) => '<g class="g-sobra" transform="translate(' + x + " 91) scale(" + s + ' 1)">' + p(q.barba ? "M-17 5Q-6 -7 14 -1L13 5Q-4 0 -16 9Z" : "M-17 5Q-6 -7 14 1Q-4 -1 -16 7Z", Cs) + "</g>";
    const rosto = "M71 94C70 48 170 48 169 94C171 132 158 158 133 171Q120 177 107 171C82 158 69 132 71 94Z";
    let cab = p("M72 104q-13 -7 -14 9t16 19z", u("n")) + p("M168 104q13 -7 14 9t-16 19z", Ps) + ln("M64 112q5 0 6 8M176 112q-5 0 -6 8", Pr, 1.600) + p(rosto, u("p")) + p("M150 62C172 78 172 132 146 162Q140 169 133 171C158 158 171 132 169 94Q168 74 150 62Z", Ps, 'opacity=".5"');
    cab += '<ellipse cx="87" cy="137" rx="17" ry="11" fill="' + u("b") + '"/><ellipse cx="153" cy="137" rx="17" ry="11" fill="' + u("b") + '"/>';
    if (q.barba) cab += p("M71 108C72 146 84 162 104 172Q120 180 136 172C156 162 168 146 169 108C164 132 154 138 142 135Q120 126 98 135C86 138 76 132 71 108Z", cor);
    cab += p("M116 112Q112 130 110 134Q112 141 120 141T130 134Q127 130 124 112Q120 108 116 112Z", u("n"), 'opacity=".75"') + sob(97, 1) + sob(143, -1) + olho(97, 1) + olho(143, -1) + brilho;
    cab += '<g class="g-boca-f">' + p("M104 149Q112 146 120 149Q128 146 136 149Q129 161 120 161T104 149Z", q.barba ? "#C9716A" : "#C65F5C") + ln("M101 148Q120 157 139 148", "#8E3A38", 2) + "</g>" + '<g class="g-boca-a">' + p("M103 147Q120 143 137 147Q135 167 120 167T103 147Z", "#7A2A2A") + p("M107 147.500Q120 144.500 133 147.500L131 152.500Q120 151 109 152.500Z", "#fff") + '<ellipse cx="120" cy="163" rx="9" ry="4.500" fill="#E07A78"/></g>';
    if (q.tipo !== "cachos" && q.tipo !== "black") cab += p("M74 92C90 80 116 82 132 68C150 74 164 82 168 96C160 86 148 82 133 77C118 90 92 88 74 100Z", Pr, 'opacity=".28"');
    cab += fr;
    if (q.oculos || v.rosto === "oculos") cab += '<g fill="rgba(255,255,255,.16)" stroke="#3A2E2A" stroke-width="3"><rect x="75" y="97" width="40" height="32" rx="13"/><rect x="125" y="97" width="40" height="32" rx="13"/></g>' + ln("M115 110q5 -4 10 0", "#3A2E2A", 3);
    if (v.cabeca === "fone") cab += ln("M62 112C54 14 186 14 178 112", "#3A3A3A", 8) + '<rect x="50" y="96" width="19" height="36" rx="9" fill="#3A3A3A"/><rect x="171" y="96" width="19" height="36" rx="9" fill="#2F2F31"/>';
    if (v.cabeca === "coroa") cab += p("M84 50L78 16L100 32L120 6L140 32L162 16L156 50Q120 38 84 50Z", "#F4C84E", 'stroke="#C9A64A" stroke-width="2"') + '<circle cx="120" cy="34" r="5" fill="#C4453C"/>';
    // a mão entra em cena enquanto fala
    const mao = '<g class="g-mao">' + p("M196 262L186 226Q184 212 196 210L212 212Q220 214 219 226L222 262Z", ({ colete: br, jeans: "#7593BC", vestido: P }[q.roupa] || R)) + p("M188 214Q180 200 186 190Q190 186 193 192L195 198L194 174Q195 168 200 169Q204 170 204 176L205 192L208 170Q210 165 214 167Q218 169 217 175L215 194L220 182Q223 178 226 181Q229 184 227 190L219 214Q204 222 188 214Z", u("p")) + ln("M205 192v8M215 194l-2 7", Pr, 1.400) + "</g>";
    return '<svg class="busto" viewBox="0 0 240 250" aria-hidden="true">' + defs + '<g class="g-cab g-atras">' + tras + '</g><g class="g-corpo">' + pele + (q.roupa === "vestido" ? "" : "") + p("M102 152V190Q120 212 138 190V152Z", u("p")) + p("M102 160Q120 184 138 160V176Q120 194 102 176Z", Pr, 'opacity=".55"') + ro + '</g><g class="g-cab">' + cab + "</g>" + mao + "</svg>";
  }
  window.GENTE = { corpo, busto, CABELOS, ROUPAS, CORES, QUEM };
})();
