// As humanas do studio em 3D de massinha: junta e colore, na hora, as peças fotografadas pela fabrica-3d.js.
(function () {
  const G = window.GENTE, corpo2d = G.corpo, busto2d = G.busto, PASTA = window.GENTE_PASTA || "imagens/gente/", NADA = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
  G.CABELOS = [["longo", "Longo"], ["franja", "Com franja"], ["ondas", "Ondulado"], ["cachos", "Cachos"], ["black", "Crespo"], ["trancas", "Tranças"], ["rabo", "Rabo de cavalo"], ["coque2", "Coque"], ["coques", "Dois coques"], ["chanel", "Chanel"], ["curto", "Curtinho"], ["topete", "Topete"], ["lenco", "Lenço"]];
  G.ROUPAS = [["blazer", "Blazer"], ["camisa", "Camisa"], ["moletom", "Moletom"], ["jeans", "Jaqueta jeans"], ["college", "Jaqueta college"], ["camiseta", "Camiseta"], ["vestido", "Vestido"], ["colete", "Colete"]];
  G.BRINCOS = [["", "Sem brinco"], ["perola", "Pérola"], ["argola", "Argola"]];
  G.CORES = ["#D98A94", "#C4544C", "#C08A5A", "#EFC46A", "#5F9470", "#6D97C4", "#8E84CF", "#3F4048", "#F3EDE4"];
  const TAM = { b: [480, 500, 124], c: [204, 306, 53.5] }, ALTO = { black: 1.6, topete: 1.28, cachos: 1.14, ondas: 1.08, lenco: 1.12, franja: 1.08, chanel: 1.08 };
  const PECAS = new Map(), PRONTO = new Map(), FILA = new Map();
  const carrega = (n) => { if (!PECAS.has(n)) PECAS.set(n, new Promise((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0); ok(x.getImageData(0, 0, i.width, i.height).data); }; i.onerror = () => { PECAS.delete(n); no(new Error("faltou a peça " + n)); }; i.src = PASTA + n + ".webp"; })); return PECAS.get(n); };
  const DEC = new Float32Array(256).map((_, i) => (i / 255) * (i / 255) * 3);
  const FIM = new Uint8ClampedArray(4097).map((_, i) => { const c = (i / 4096) * 4; return Math.pow(Math.min(1, ((c * (1 + c * 0.12)) / (1 + c * 0.32)) * 1.02), 1 / 2.2) * 255; });
  const lin = (h) => { const n = parseInt(String(h).slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.pow(v / 255, 2.2)); };
  const LE = { cor: "#F3CDB0", cab: "#1F1715", tipo: "ondas", roupa: "camisa", pano: "#5F9470", brinco: "", sardas: "1", olho: "cilios" };
  const ficha = (a) => { const b = a.id === "luma" ? LE : a, v = a.id === "luma" ? {} : a.visual || {}; return { pele: b.cor || "#E8BE9F", cab: b.cab || "#3A241B", tipo: G.CABELOS.some((c) => c[0] === b.tipo) ? b.tipo : "longo", roupa: G.ROUPAS.some((c) => c[0] === b.roupa) ? b.roupa : "blazer", pano: b.pano || "#D98A94", brinco: b.brinco || "", olho: b.olho || "cilios", sardas: !!b.sardas, v }; };
  const chave = (q) => [q.pele, q.cab, q.tipo, q.roupa, q.pano, q.brinco, q.olho, q.sardas ? "s" : "", q.v.rosto || "", q.v.cabeca || "", q.v.corpo || ""].join("_").replace(/#/g, "");
  const SARDAS = [[-0.42, -0.24], [-0.54, -0.2], [-0.52, -0.31], [-0.31, -0.2], [0.42, -0.24], [0.54, -0.2], [0.52, -0.31], [0.31, -0.2]];
  // modo "b" (busto) ou "c" (corpo) · cara 0 normal, 1 piscando, 2 falando
  async function junta(q, modo, cara) {
    const [w, h, esc] = TAM[modo], s = modo + "0", cheio = q.tipo === "black" || q.tipo === "cachos", L = [["pele" + (q.olho === "simples" && cara !== 1 ? "-s" : "") + "-" + modo + (modo === "b" ? cara : 0), q.pele, 0], ["cab-" + q.tipo + "-" + s, q.cab, 1], ["roupa-" + q.roupa + "-" + s, q.pano, 0]];
    if (q.roupa === "vestido") L.push(["roupa-vestido-pele-" + s, q.pele, 0]);
    const ac = (n, dy) => L.push(["ace-" + n + "-" + s, "#FFFFFF", 1, dy || 0]);
    if (q.brinco && q.tipo !== "lenco") ac(q.brinco); if (q.v.rosto === "oculos") ac("oculos"); if (q.v.cabeca === "fone") ac(cheio ? "foneg" : "fone"); if (q.v.cabeca === "coroa") ac("coroa", -Math.round(((ALTO[q.tipo] || 1.02) - 1) * esc)); if (q.v.corpo === "cachecol" || q.v.corpo === "cracha") ac(q.v.corpo);
    if (q.so) L.splice(0, L.length, ...L.filter((l) => q.so.test(l[0])));
    const D = await Promise.all(L.map((l) => carrega(l[0]))), C = L.map((l) => lin(l[1])), N = L.length, W2 = w * 2, zs = new Float64Array(N), ids = new Int32Array(N), os = new Int32Array(N);
    const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), im = x.createImageData(w, h), O = im.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let n = 0, sombra = 1; const o0 = 4 * (j * W2 + i);
      for (let k = 0; k < N; k++) { const dy = L[k][3] || 0, jj = j - dy; if (jj < 0 || jj >= h) continue; const o = 4 * (jj * W2 + i), r = o + 4 * h * W2; if (L[k][2]) sombra *= D[k][r + 4 * w] / 255; if (!D[k][r]) continue; const z = D[k][r + 1] * 256 + D[k][r + 2]; let m = n++; while (m > 0 && zs[m - 1] < z) { zs[m] = zs[m - 1]; ids[m] = ids[m - 1]; os[m] = os[m - 1]; m--; } zs[m] = z; ids[m] = k; os[m] = o; }
      if (!n) continue; let R = 0, Gg = 0, B = 0, A = 0;
      for (let m = 0; m < n; m++) { const k = ids[m], d = D[k], o = os[m], e = o + 4 * w, a = d[o + 4 * h * W2] / 255, cc = C[k], f = L[k][2] ? 1 : sombra; R = R * (1 - a) + a * f * (DEC[d[o]] * cc[0] + DEC[d[e]]); Gg = Gg * (1 - a) + a * f * (DEC[d[o + 1]] * cc[1] + DEC[d[e + 1]]); B = B * (1 - a) + a * f * (DEC[d[o + 2]] * cc[2] + DEC[d[e + 2]]); A = A + a * (1 - A); }
      const t = o0 / 4 - j * w, F = (v) => FIM[Math.min(4096, (v / A) * 1024) | 0]; O[4 * t] = F(R); O[4 * t + 1] = F(Gg); O[4 * t + 2] = F(B); O[4 * t + 3] = A * 255;
    }
    if (q.sardas) SARDAS.forEach(([a, b]) => { const cx = w / 2 + a * esc, cy = h / 2 - (b - (modo === "b" ? -0.1 : -0.86)) * esc, r = 0.017 * esc; for (let j = Math.floor(cy - r - 1); j <= cy + r + 1; j++) for (let i = Math.floor(cx - r - 1); i <= cx + r + 1; i++) { const f = Math.max(0, Math.min(1, r + 0.5 - Math.hypot(i - cx, j - cy))) * 0.6, p = 4 * (j * w + i), o = 4 * (j * W2 + i) + 4 * h * W2, z = D[0][o + 1] * 256 + D[0][o + 2], zc = D[1][o] ? D[1][o + 1] * 256 + D[1][o + 2] : 1e9; if (zc < z) continue; O[p] *= 1 - f * 0.3; O[p + 1] *= 1 - f * 0.45; O[p + 2] *= 1 - f * 0.55; } });
    x.putImageData(im, 0, 0); return c;
  }
  const PRONTAS = window.GENTE_PRONTA || {};
  const id3 = (q, modo, cara) => modo + cara + "|" + chave(q);
  // devolve o endereço da imagem; se ainda não está pronta, devolve uma vazia e troca assim que ficar
  function pega(q, modo, cara) {
    const id = id3(q, modo, cara), f = PRONTAS[chave(q)]; if (f) return 'href="' + PASTA + "pronta-" + f + "-" + modo + cara + '.webp"';
    if (PRONTO.has(id)) return 'href="' + PRONTO.get(id) + '"';
    if (!FILA.has(id)) FILA.set(id, junta(q, modo, cara).then((c) => { const u = c.toDataURL("image/webp", 0.92); if (PRONTO.size > 80) PRONTO.delete(PRONTO.keys().next().value); PRONTO.set(id, u); document.querySelectorAll('[data-h3="' + id + '"]').forEach((e) => { e.setAttribute("href", u); e.removeAttribute("data-h3"); }); return u; }).catch((e) => console.warn(e.message)).finally(() => FILA.delete(id)));
    return 'data-h3="' + id + '" href="' + NADA + '"';
  }
  G.junta3d = junta; G.ficha3d = ficha; G.chave3d = chave;
  G.adianta = (a) => { const q = ficha(a); return Promise.all([0, 1, 2].map((c) => (pega(q, "b", c), FILA.get(id3(q, "b", c))))); };
  const humana = (a) => !G.QUEM[a.id];
  G.corpo = (a) => humana(a) ? '<ellipse rx="20" ry="5" fill="#14110D" opacity=".12"/><image ' + pega(ficha(a), "c", 0) + ' x="-34" y="-97" width="68" height="102"/>' : corpo2d(a);
  // só a foto, parada: provador da lojinha
  G.foto = (a, vb, m) => '<svg viewBox="' + (vb || "0 0 240 250") + '" aria-hidden="true"><image ' + pega(ficha(a), m || "b", 0) + (m === "c" ? ' width="204" height="306"/></svg>' : ' width="240" height="250"/></svg>');
  let nn = 0;
  G.busto = (a) => {
    if (!humana(a)) return busto2d(a); const q = ficha(a), k = "hu" + nn++, img = (c, x) => "<image " + pega(q, "b", c) + ' width="240" height="250" ' + (x || "") + "/>";
    return '<svg class="busto h3" viewBox="0 0 240 250" aria-hidden="true"><defs><clipPath id="' + k + 'o"><rect x="74" y="106" width="92" height="29"/></clipPath><clipPath id="' + k + 'b"><rect x="96" y="138" width="48" height="26"/></clipPath></defs><g class="h3-todo">' + img(0) + img(1, 'class="h3-pisca" clip-path="url(#' + k + 'o)"') + img(2, 'class="h3-boca" clip-path="url(#' + k + 'b)"') + "</g></svg>";
  };
})();
