// A equipe em versão bichinho de massinha: desenho próprio. Humanas são só a dona e a Lê (gente.js).
(function () {
  const G = window.GENTE, corpoGente = G.corpo, bustoGente = G.busto;
  const tom = (hex, p) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(p < 0 ? v * (1 + p) : v + (255 - v) * p), h = (v) => v.toString(16).padStart(2, "0"); return "#" + h(f(n >> 16)) + h(f((n >> 8) & 255)) + h(f(n & 255)); };
  const p = (d, f, x) => '<path d="' + d + '" fill="' + f + '"' + (x ? " " + x : "") + "/>";
  const ln = (d, c, w) => '<path d="' + d + '" stroke="' + c + '" stroke-width="' + w + '" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
  const bola = (x, y, r, f) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"/>';
  // corpo de bolota, olhinhos escuros, bracinhos curtos
  const BICHOS = {
    bia: { cor: "#A08BDD", pano: "#F4C84E", coisa: "prancheta",
      corpo: "M120 48C82 48 66 78 62 108C56 140 24 176 24 232C24 290 66 312 120 312C174 312 216 290 216 232C216 176 184 140 178 108C174 78 158 48 120 48Z", tras: (u) => bola(74, 60, 20, u) + bola(166, 60, 20, u) + bola(74, 61, 9, "#E3B9D6") + bola(166, 61, 9, "#CFA0C4") },
    tati: { cor: "#63B9A6", pano: "#E98A6B", coisa: "bloco",
      corpo: "M120 50C62 50 24 110 24 186C24 270 62 312 120 312C178 312 216 270 216 186C216 110 178 50 120 50Z", tras: () => ln("M120 58Q119 42 122 33", "#3E8A63", 7) + p("M122 36Q90 38 86 13Q117 7 122 36Z", "#86C77F") + p("M122 36Q126 5 156 9Q154 37 122 36Z", "#66AE66") },
    mel: { cor: "#E8964A", pano: "#8C3B34", coisa: "pasta",
      corpo: "M132 22C124 54 214 96 218 196C220 272 182 312 120 312C58 312 20 272 22 196C26 104 104 74 132 22Z" },
    nina: { cor: "#93AE7C", pano: "#33435C", coisa: "calculadora", oculos: true,
      corpo: "M82 56H158C190 56 204 76 206 108L214 236C216 286 190 312 150 312H90C50 312 24 286 26 236L34 108C36 76 50 56 82 56Z", tras: () => p("M58 74Q46 50 56 30Q78 38 86 62Z", "#EFE2C6") + p("M182 74Q194 50 184 30Q162 38 154 62Z", "#DCCBA8") },
    rosa: { cor: "#E58DA0", pano: "#5F86BE", coisa: "celular",
      corpo: "M120 56C70 56 48 92 46 134C44 168 22 190 22 234C22 290 66 312 120 312C174 312 218 290 218 234C218 190 196 168 194 134C192 92 170 56 120 56Z", tras: (u) => [[58, 98, 22], [74, 68, 25], [106, 50, 27], [140, 50, 27], [168, 72, 24], [183, 102, 20]].map((c) => bola(...c, u)).join("") },
    faro: { cor: "#5F92D2", pano: "#D9655F", coisa: "camera", nariz: true,
      corpo: "M120 48C74 48 54 84 52 126C50 164 26 190 26 234C26 290 66 312 120 312C174 312 214 290 214 234C214 190 190 164 188 126C186 84 166 48 120 48Z", frente: (u, e) => p("M76 56C40 44 12 84 17 130C21 162 48 164 57 140C65 118 64 88 76 56Z", e) + p("M164 56C200 44 228 84 223 130C219 162 192 164 183 140C175 118 176 88 164 56Z", e) },
  };
  let nn = 0;
  const COISA = {
    prancheta: '<g transform="rotate(8 200 232)"><rect x="176" y="198" width="50" height="62" rx="6" fill="#A8744A"/><rect x="182" y="206" width="38" height="48" rx="2" fill="#fff"/><rect x="190" y="192" width="22" height="12" rx="4" fill="#8B9099"/>' + ln("M188 220h26M188 231h26M188 242h16", "#C9C2B8", 3) + "</g>",
    bloco: '<rect x="180" y="204" width="42" height="48" rx="5" fill="#F4C84E"/>' + ln("M188 218h26M188 229h26M188 240h15", "#B08A2A", 3),
    pasta: '<path d="M190 212v-10h20v10" stroke="#6B3F2A" stroke-width="5" fill="none"/><rect x="170" y="210" width="60" height="44" rx="8" fill="#8A5638"/><rect x="170" y="226" width="60" height="5" fill="#6B3F2A"/><rect x="194" y="222" width="12" height="13" rx="3" fill="#F4C84E"/>',
    calculadora: '<rect x="180" y="198" width="42" height="56" rx="7" fill="#3A3F4A"/><rect x="186" y="204" width="30" height="13" rx="3" fill="#CFE5D4"/>' + [0, 1, 2].map((y) => [0, 1, 2].map((x) => '<rect x="' + (187 + x * 10.5) + '" y="' + (223 + y * 9) + '" width="7" height="6" rx="1.500" fill="' + (x === 2 ? "#F4C84E" : "#fff") + '"/>').join("")).join(""),
    celular: '<rect x="186" y="198" width="32" height="56" rx="7" fill="#2F2F35"/><rect x="190" y="204" width="24" height="42" rx="2" fill="#FBEDEE"/>' + p("M202 235q-9 -7 -9 -13q0 -5 5 -5q3 0 4 3q1 -3 4 -3q5 0 5 5q0 6 -9 13z", "#D95C70"),
    camera: '<rect x="172" y="208" width="56" height="40" rx="8" fill="#35363C"/><rect x="190" y="200" width="20" height="11" rx="3" fill="#35363C"/>' + bola(200, 228, 14, "#8B9099") + bola(200, 228, 9.5, "#1D2A3A") + bola(197, 225, 3, "#BFD8F0"),
  };
  function desenho(a, falante) {
    const b = BICHOS[a.id], k = "bx" + nn++, C = b.cor, Ce = tom(C, -0.24), Cf = tom(C, -0.42), cg = a.cg == null ? 1 : a.cg, u = "url(#" + k + "m)", ub = "url(#" + k + "b)", P = cg >= 4 ? "#33343C" : b.pano, Pe = tom(P, -0.16);
    const grad = (id, cx, cy, r) => '<radialGradient id="' + k + id + '" gradientUnits="userSpaceOnUse" cx="' + cx + '" cy="' + cy + '" r="' + r + '"><stop offset="0" stop-color="' + tom(C, 0.26) + '"/><stop offset=".45" stop-color="' + C + '"/><stop offset="1" stop-color="' + Ce + '"/></radialGradient>';
    let s = "<defs>" + grad("m", 88, 78, 210) + grad("b", 60, 170, 190) + '<linearGradient id="' + k + 's" x1="0" x2="1"><stop offset=".62" stop-color="' + Cf + '" stop-opacity="0"/><stop offset="1" stop-color="' + Cf + '" stop-opacity=".38"/></linearGradient><radialGradient id="' + k + 'l"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><clipPath id="' + k + 'c"><path d="' + b.corpo + '"/></clipPath></defs>';
    // pezinhos
    s += [[84, u], [156, Ce]].map(([x, f]) => '<ellipse cx="' + x + '" cy="312" rx="31" ry="18" fill="' + f + '"/>').join("");
    s += '<g class="g-bicho">' + (b.tras ? b.tras(u) : "") + p(b.corpo, u) + '<g clip-path="url(#' + k + 'c)"><ellipse cx="116" cy="262" rx="62" ry="54" fill="' + tom(C, 0.4) + '" opacity=".38"/>' + p(b.corpo, "url(#" + k + "s)") + "</g>" + '<ellipse cx="88" cy="88" rx="34" ry="24" fill="url(#' + k + 'l)" opacity=".7" transform="rotate(-30 88 88)"/>';
    // acessório de cada cargo: crachá, lenço, broche, gravata e o traje de direção
    if (cg === 0) s += ln("M74 180L120 232L166 180", "#D9655F", 5) + '<rect x="101" y="228" width="38" height="44" rx="7" fill="#fff" stroke="#C9C2B8" stroke-width="2"/>' + bola(120, 244, 8, C) + ln("M110 261h20", "#C9C2B8", 3);
    if (cg >= 1) s += '<g clip-path="url(#' + k + 'c)">' + (cg >= 4 ? p("M0 184Q120 226 240 184V330H0Z", P) + p("M90 200L120 262L150 200Q120 214 90 200Z", "#FBF8F3") + ln("M88 199L120 262L152 199M120 264V312", "#E9B93C", 4) : p("M0 170Q120 214 240 170V192Q120 236 0 192Z", P) + p("M0 187Q120 231 240 187V192Q120 236 0 192Z", Pe)) + "</g>";
    if (cg === 1 || cg === 2) s += p("M112 206L94 246L114 240L122 252L132 210Z", Pe) + bola(120, 207, 10, P);
    if (cg >= 2) s += bola(68, 226, 12, "#F4C84E") + p("M68 218l2.400 5.200 5.600.600 -4.200 3.900 1.200 5.600 -5 -2.900 -5 2.900 1.200 -5.600 -4.200 -3.900 5.600 -.600z", "#fff");
    if (cg >= 3) s += p("M120 208L92 192Q84 212 92 232ZM120 208L148 192Q156 212 148 232Z", cg >= 4 ? "#E9B93C" : "#33343C") + bola(120, 210, 9, cg >= 4 ? "#C9962A" : "#1F2026");
    s += b.frente ? b.frente(u, u) : "";
    // rosto
    if (b.nariz) s += '<ellipse cx="120" cy="150" rx="36" ry="24" fill="' + tom(C, 0.45) + '"/><ellipse cx="120" cy="138" rx="12" ry="8" fill="#2B2530"/><ellipse cx="117" cy="135.500" rx="3.500" ry="2" fill="#fff" opacity=".7"/>';
    s += [78, 162].map((x) => '<ellipse cx="' + x + '" cy="141" rx="13" ry="8" fill="#E2505F" opacity=".24"/>').join("");
    s += [97, 143].map((x) => '<g transform="translate(' + x + ' 119)"><g class="g-olho"><g class="g-iris"><ellipse rx="11" ry="13.500" fill="#241A20"/>' + bola(-3.5, -5, 4, "#fff") + bola(3.5, 5, 2, "#8C7680") + '</g></g><g class="g-palpebra" opacity="0">' + ln("M-10 1Q0 9 10 1", "#241A20", 5) + "</g></g>").join("");
    if (b.oculos) s += '<g fill="rgba(255,255,255,.2)" stroke="#33292C" stroke-width="5.500"><circle cx="95" cy="119" r="22"/><circle cx="145" cy="119" r="22"/></g>' + ln("M117 116q3 -3 6 0M73 114L52 109M167 114L188 109", "#33292C", 5.5);
    s += '<g transform="translate(0 ' + (b.nariz ? 8 : 0) + ')"><g class="g-boca-f">' + ln("M109 145Q120 156 131 145", "#3A2530", 4.5) + "</g>" + (falante ? '<g class="g-boca-a">' + p("M106 144Q120 140 134 144Q134 164 120 164T106 144Z", "#5E1F2B") + '<ellipse cx="120" cy="159" rx="8" ry="4" fill="#EE8390"/></g>' : "") + "</g>";
    // bracinhos; no busto, o direito acena
    s += ln("M43 196C26 210 22 226 27 242", Ce, 38) + ln("M42 194C25 208 21 224 26 239", ub, 34);
    if (falante) s += '</g><g class="g-mao">' + ln("M200 262C222 248 228 226 222 200", Ce, 38) + ln("M199 261C221 247 227 225 221 199", C, 34) + "</g>";
    else s += ln("M198 196C214 210 218 224 212 238", Ce, 34) + '<g transform="translate(6 -4)">' + COISA[b.coisa] + '</g><ellipse cx="200" cy="246" rx="15" ry="13" fill="' + C + '"/></g>';
    return s;
  }
  G.corpo = (a) => (BICHOS[a.id] ? '<ellipse rx="27" ry="6" fill="#14110D" opacity=".12"/><g transform="translate(-33.600 -90) scale(.28)">' + desenho(a, false) + "</g>" : corpoGente(a));
  G.busto = (a) => (BICHOS[a.id] ? '<svg class="busto bicho" viewBox="0 0 240 250" aria-hidden="true">' + desenho(a, true) + "</svg>" : bustoGente(a));
  G.BICHOS = BICHOS;
})();
