// O que ainda falta hoje e o texto de cada aviso. As contas seguem as do app.
// deno-lint-ignore-file no-explicit-any
const iso = (d: Date) => d.toISOString().slice(0, 10), dt = (s: string) => new Date(s + "T12:00:00Z");
const mais = (s: string, n: number) => { const d = dt(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const dif = (a: string, b: string) => Math.round((+dt(b) - +dt(a)) / 864e5);
const TP: any = { h: 3600, min: 60, s: 1 }, MES = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split(" ");
const obj = (x: any) => x && typeof x === "object" && !Array.isArray(x) ? x : {};
export function monta(r: any) {
  const S: any = { config: {}, habitos: {}, regs: {}, vida: {}, metas: {} };
  for (const [c, i, d] of r.docs) if (S[c]) S[c][i] = d;
  for (const g of r.grupos ?? []) {
    if (g.dono === r.eu.id || !g.def) continue;
    const i = "g" + g.dono.replace(/-/g, "") + "-" + g.id, o = S[g.col][i] ?? {};
    if (!o.fora) S[g.col][i] = g.col === "habitos" ? { ...o, ...g.def } : { ...g.def, ordem: o.ordem, marc: o.marc, lixo: o.lixo };
  }
  return S;
}
export function faltam(S: any, dia: string) {
  const C = S.config.app ?? {}, dom = C.inicio === "dom";
  const al = (h: any) => (+h.alvo || (h.tipo === "sair" ? 0 : 1)) * (TP[h.un] || 1), per = (h: any) => ["semana", "mes"].includes(h.per) ? h.per : "dia";
  const val = (i: string, d: string) => +(S.regs[i + "_" + d.slice(0, 4)]?.v?.[d]) || 0;
  const ini = (p: string, d: string) => p === "semana" ? mais(d, -((dt(d).getUTCDay() + 7 - (dom ? 0 : 1)) % 7)) : d.slice(0, 7) + "-01";
  const fim = (p: string, a: string) => p === "semana" ? mais(a, 6) : mais(iso(new Date(Date.UTC(+a.slice(0, 4), +a.slice(5, 7), 1, 12))), -1);
  const hoje: string[] = [], aperto: string[] = [], todos: string[] = [];
  const L = Object.entries(S.habitos).filter(([, h]: any) => !h.arq && !h.lixo && !h.fora && h.nome && h.tipo !== "sair" && !(h.ini > dia) && !(h.fim && h.fim < dia)).sort((a: any, b: any) => (a[1].ordem ?? 99) - (b[1].ordem ?? 99)) as any[];
  for (const [i, h] of L) {
    const D = obj(h.dias), v = D.v || [], ok = (d: string) => val(i, d) > 0 && val(i, d) >= al(h);
    if (per(h) !== "dia") {
      const a = ini(per(h), dia), b = fim(per(h), a); let s = 0; for (let d = a; d <= dia; d = mais(d, 1)) s += val(i, d);
      const resta = dif(dia, b) + 1, falta = h.un === "vez" || !h.un ? al(h) - s : s < al(h) ? 1 : 0;
      if (falta > 0 && !val(i, dia) && resta <= falta) aperto.push(h.nome); continue;
    }
    if (["nsem", "nmes", "nporx"].includes(D.t)) {
      const x = D.x || 7, base = D.ini || h.ini || dia, a = D.t === "nporx" ? mais(base, Math.floor(dif(base, dia) / x) * x) : ini(D.t === "nsem" ? "semana" : "mes", dia), b = D.t === "nporx" ? mais(a, x - 1) : fim(D.t === "nsem" ? "semana" : "mes", a);
      let n = 0; for (let d = a; d <= dia; d = mais(d, 1)) if (ok(d)) n++;
      if (!ok(dia) && n < (D.n || 1) && dif(dia, b) + 1 <= (D.n || 1) - n) aperto.push(h.nome); continue;
    }
    const at = D.t === "sem" ? v.includes((dt(dia).getUTCDay() + 6) % 7) : D.t === "mes" ? v.includes(+dia.slice(8)) : D.t === "cadax" ? v.includes((dif(D.ini || h.ini, dia) % D.x + D.x) % D.x + 1) : true;
    if (at) { todos.push(h.nome); if (!ok(dia)) hoje.push(h.nome); }
  }
  const feito = (i: string) => { const h = S.habitos[i]; return !!h && (per(h) === "dia" ? val(i, dia) > 0 && val(i, dia) >= al(h) : val(i, dia) > 0); };
  const desafios = Object.values(S.metas).filter((m: any) => {
    if (m.cat !== "desafio" || m.lixo || m.feita || !m.ini || dia < m.ini || dia > mais(m.ini, (+m.dur || 1) - 1)) return false;
    const it = Object.entries(obj(m.hab)).filter(([, x]: any) => !x.x && (x.h || x.t)), k = it.length ? it : [["_", {}]];
    return k.some(([n, x]: any) => m.marc?.eu?.[dia]?.[n] !== true && !(x.h && feito(x.h)));
  }).map((m: any) => m.nome);
  return { hoje, aperto, todos, desafios };
}
const lista = (l: string[]) => { const a = l.slice(0, 4), r = l.length - a.length; return r > 0 ? a.join(", ") + ` e mais ${r}` : a.length > 1 ? a.slice(0, -1).join(", ") + " e " + a.at(-1) : a[0] ?? ""; };
export function texto(x: any, r: any) {
  const S = monta(r), C = S.config.app ?? {}, dia = x.dia as string, f = (t: string, b: string, ir = "") => ({ titulo: t.slice(0, 120), texto: b.slice(0, 280), chave: "hab:" + x.tipo + (x.ref ?? ""), ir });
  if (x.tipo === "teste") return f("Tudo certo!", "É assim que os lembretes vão chegar.");
  if (x.tipo === "cut") return f(`${x.de} cutucou você`, x.h ? `Bora fazer ${x.h}?` : "Bora?", "grupo");
  if (x.tipo === "hab") {
    const h = S.habitos[x.ref]; if (!h || !h.nome) return null;
    const v = +(S.regs[x.ref + "_" + dia.slice(0, 4)]?.v?.[dia]) || 0, a = (+h.alvo || 1) * (TP[h.un] || 1), q = faltam({ ...S, habitos: { [x.ref]: h } }, dia);
    if (v >= a && h.tipo !== "sair") return null;
    const D = obj(h.dias); if (["sem", "mes", "cadax"].includes(D.t) && !["semana", "mes"].includes(h.per) && !q.todos.length) return null;
    return f(h.nome, "Está na hora. Toque para marcar.");
  }
  if (x.tipo === "mes") {
    const ini = +dia.slice(8) === 3, m = ini ? mais(dia.slice(0, 7) + "-01", -1).slice(0, 7) : dia.slice(0, 7), y = m.slice(0, 4), dez = m.slice(5) === "12", ok = (i: string) => { const z = S.vida[i]?.fech; return !!(z?.d || z?.x); };
    const n = MES[+m.slice(5) - 1], p = MES[+m.slice(5) % 12];
    // dezembro de 2026 é a retrospectiva; de 2027 em diante ela vem depois do fechamento de dezembro
    if (dez && (m === "2026-12" || ok(m))) return ok(m === "2026-12" ? m : y + "-13") ? null : f(ini ? `${y} ainda está aberto` : `Hora da retrospectiva de ${y}`, `Reveja a teia do ano, as metas e escolha o foco de ${p}.`, "fecha");
    if (ok(m)) return null;
    return f(ini ? `${n[0].toUpperCase() + n.slice(1)} ainda está aberto` : `Hora de fechar ${n}`, `Dê as notas da sua teia, reveja as metas e escolha o foco de ${p}.`, "fecha");
  }
  if (x.tipo === "prazo") {
    const l: string[] = []; let t = "";
    for (const m of Object.values(S.metas) as any[]) if (!m.lixo && !m.feita) for (const a of Object.values(obj(m.acoes)) as any[]) if (!a.x && !a.d && a.t && a.p === dia) { l.push(a.t); t = m.nome; }
    return l.length ? f(l.length > 1 ? `${l.length} prazos para hoje` : "Prazo para hoje", l.length > 1 ? lista(l) : `${l[0]} (${t})`, "metas") : null;
  }
  const q = faltam(S, dia);
  if (x.tipo === "manha") { const l = [...q.todos, ...q.aperto]; return l.length ? f(`Bom dia${r.eu.nome ? ", " + r.eu.nome : ""}!`, `Hoje: ${lista(l)}.`) : null; }
  const l = [...q.hoje, ...q.aperto], n = l.length, d = q.desafios;
  if (!n && !d.length) return null;
  const ap = q.aperto.length ? ` Para bater a meta, ${lista(q.aperto)} ${q.aperto.length > 1 ? "precisam" : "precisa"} ser hoje.` : "";
  return n ? f(n > 1 ? `Faltam ${n} hábitos hoje` : "Falta 1 hábito hoje", `${lista(l)}.${ap}${d.length ? ` E o desafio ${d[0]}.` : ""}`) : f("Seu desafio de hoje", `Ainda falta marcar ${lista(d)}.`, "desafios");
}
