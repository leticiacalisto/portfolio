// =====================================================================
// ABA FINANÇAS > NOTAS FISCAIS (NFS-e Nacional, serviço)
// Lista as campanhas faturadas com nota (contratos.faturamento = 'pj_nf')
// que ainda não têm nota, prepara a nota com os dados da marca, e emite,
// consulta e cancela pela função "nfse" (supabase/functions/nfse), que
// fala direto com a Sefin Nacional usando o certificado A1.
// Tabelas: notas_fiscais e nfse_config (js/notas-fiscais-setup.sql).
// "Teste" = Produção Restrita (nota sem valor fiscal); "Produção" = de verdade.
// =====================================================================
(function () {
  const botaoNav = document.querySelector('.item-nav[data-tab="fin-notas"]');
  const aba = document.getElementById("painel-fin-notas");
  if (!botaoNav || !aba || typeof sb === "undefined") return;
  const box = document.getElementById("nfConteudo");

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const dataBR = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "—");
  const hoje = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const digitos = (v) => String(v || "").replace(/\D/g, "");
  const fmtDoc = (v) => {
    const d = digitos(v);
    if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
    if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
    return v || "";
  };
  const aviso = (t) => (typeof mostrarAviso === "function" ? mostrarAviso(t) : alert(t));

  const STATUS = {
    rascunho: ["Rascunho", "nf-st-rascunho"],
    emitindo: ["Enviando…", "nf-st-verificar"],
    emitida: ["Emitida", "nf-st-emitida"],
    erro: ["Recusada", "nf-st-erro"],
    verificar: ["Verificar", "nf-st-verificar"],
    cancelada: ["Cancelada", "nf-st-cancelada"],
    externa: ["Emitida por fora", "nf-st-externa"],
  };

  let cfg = null;
  let notas = [];
  let contratos = [];
  let empresas = new Map();
  let faltaSetup = false;

  // ------------------------------------------------------------ dados
  async function carregar() {
    box.innerHTML = `<p class="nf-carregando">Carregando…</p>`;
    const [rc, rn, rk] = await Promise.all([
      sb.from("nfse_config").select("*").eq("id", 1).maybeSingle(),
      sb.from("notas_fiscais").select("*").order("created_at", { ascending: false }),
      sb.from("contratos").select("id, marca, nome, valor, data_assinatura, faturamento, emissao_nf, empresa_id, escopo, qtde_videos").order("data_assinatura", { ascending: false }),
    ]);
    faltaSetup = !!(rc.error || rn.error);
    if (faltaSetup) {
      box.innerHTML = `<div class="aviso-migracao-fluxo">Falta rodar <strong>js/notas-fiscais-setup.sql</strong> no Supabase (SQL Editor) pra liberar as notas fiscais.</div>`;
      return;
    }
    cfg = rc.data;
    notas = rn.data || [];
    contratos = (rk.data || []).filter((c) => c.faturamento === "pj_nf" || (!c.faturamento && c.emissao_nf));
    const ids = [...new Set(contratos.map((c) => c.empresa_id).filter(Boolean))];
    empresas = new Map();
    if (ids.length) {
      const { data } = await sb.from("empresas").select("id, nome, razao_social, cnpj, email").in("id", ids);
      (data || []).forEach((e) => empresas.set(e.id, e));
    }
    desenhar();
  }

  // ------------------------------------------------------------ tela
  function desenhar() {
    const producao = cfg.ambiente === "1";
    const valendo = notas.filter((n) => n.status === "emitida" && n.ambiente === "1");
    const ano = hoje().slice(0, 4), mes = hoje().slice(0, 7);
    const somaAno = valendo.filter((n) => String(n.competencia).startsWith(ano)).reduce((s, n) => s + Number(n.valor || 0), 0);
    const somaMes = valendo.filter((n) => String(n.competencia).startsWith(mes)).reduce((s, n) => s + Number(n.valor || 0), 0);
    const comNota = new Set(notas.filter((n) => n.contrato_id && ["emitida", "externa", "emitindo", "verificar"].includes(n.status) && (n.status === "externa" || n.ambiente === "1")).map((n) => n.contrato_id));
    const rascunhoDe = new Map(notas.filter((n) => n.contrato_id && ["rascunho", "erro"].includes(n.status)).map((n) => [n.contrato_id, n]));
    const pendentes = contratos.filter((c) => !comNota.has(c.id));
    const valorPend = pendentes.reduce((s, c) => s + Number(c.valor || 0), 0);
    const configurado = cfg.cnpj && cfg.c_trib_nac && cfg.p_tot_trib_sn != null;

    box.innerHTML = `
      <div class="nf-topo">
        <span class="nf-ambiente ${producao ? "producao" : "teste"}" title="${producao ? "As notas valem de verdade" : "Produção Restrita: notas de teste, sem valor fiscal"}">
          ${producao ? "Produção" : "Ambiente de teste"}</span>
        <span style="flex:1"></span>
        <button type="button" class="btn-ferramenta-tabela" id="nfBtnConfig" title="Configuração da nota e do certificado">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>
        </button>
        <button type="button" class="btn-novo-card" id="nfBtnAvulsa">+ Nota avulsa</button>
      </div>
      ${configurado ? "" : `<div class="nf-alerta">Antes da primeira nota, preencha a <a href="#" id="nfLinkConfig">configuração</a> (CNPJ, código do serviço e % de tributos) e cadastre o certificado.</div>`}
      <div class="cartoes-fluxo nf-cartoes">
        <div class="cartao-fluxo pendente"><span class="rotulo-cartao-fluxo">Falta emitir</span><span class="valor-cartao-fluxo">${brl(valorPend)}</span><span class="nota-cartao-fluxo">${pendentes.length} ${pendentes.length === 1 ? "campanha" : "campanhas"}</span></div>
        <div class="cartao-fluxo entradas"><span class="rotulo-cartao-fluxo">Emitido no mês</span><span class="valor-cartao-fluxo">${brl(somaMes)}</span><span class="nota-cartao-fluxo">pelo painel, em produção</span></div>
        <div class="cartao-fluxo previsto"><span class="rotulo-cartao-fluxo">Emitido em ${ano}</span><span class="valor-cartao-fluxo">${brl(somaAno)}</span><span class="nota-cartao-fluxo">${valendo.filter((n) => String(n.competencia).startsWith(ano)).length} notas</span></div>
      </div>

      <div class="painel-quadro-secao">
        <div class="topo-quadro topo-quadro-centro"><h2 style="margin-bottom:0;">Campanhas para emitir</h2></div>
        ${pendentes.length ? `<div class="tabela-cheia-wrap"><table class="tabela-contratos nf-tabela">
          <thead><tr><th>Campanha</th><th>Assinatura</th><th>Valor</th><th></th></tr></thead>
          <tbody>${pendentes.map((c) => {
            const r = rascunhoDe.get(c.id);
            return `<tr data-contrato="${c.id}">
              <td><strong>${esc(c.marca || c.nome || "—")}</strong>${r ? ` <span class="nf-status ${STATUS[r.status][1]}">${STATUS[r.status][0]}</span>` : ""}</td>
              <td>${dataBR(c.data_assinatura)}</td><td>${brl(c.valor)}</td>
              <td class="nf-acoes">
                <button type="button" class="nf-btn-link" data-externa="${c.id}" title="A nota desta campanha já foi emitida em outro lugar">Já emiti</button>
                <button type="button" class="btn-gerar-cards" data-preparar="${c.id}">${r ? "Abrir nota" : "Preparar nota"}</button>
              </td></tr>`;
          }).join("")}</tbody></table></div>`
        : `<p class="nf-vazio">Nenhuma campanha com nota pendente. 🎉</p>`}
      </div>

      <div class="painel-quadro-secao">
        <div class="topo-quadro topo-quadro-centro"><h2 style="margin-bottom:0;">Notas</h2></div>
        ${notas.filter((n) => n.status !== "externa").length ? `<div class="tabela-cheia-wrap"><table class="tabela-contratos nf-tabela">
          <thead><tr><th>Nº</th><th>Cliente</th><th>Competência</th><th>Valor</th><th>Situação</th><th></th></tr></thead>
          <tbody>${notas.filter((n) => n.status !== "externa").map(linhaNota).join("")}</tbody></table></div>`
        : `<p class="nf-vazio">Nenhuma nota ainda.</p>`}
      </div>`;
  }

  function linhaNota(n) {
    const [rotulo, classe] = STATUS[n.status] || [n.status, ""];
    const teste = n.ambiente === "2" ? ` <span class="nf-tag-teste" title="Produção Restrita: sem valor fiscal">teste</span>` : "";
    const msgs = (n.mensagens || []).map((m) => [m.codigo, m.descricao, m.complemento].filter(Boolean).join(" · ")).join("\n");
    const acoes = [];
    if (["rascunho", "erro"].includes(n.status)) acoes.push(`<button type="button" class="btn-gerar-cards" data-abrir="${n.id}">${n.status === "erro" ? "Corrigir" : "Abrir"}</button>`);
    if (n.status === "verificar" || n.status === "emitindo") acoes.push(`<button type="button" class="btn-gerar-cards" data-consultar="${n.id}">Consultar</button>`);
    if (n.status === "emitida") {
      acoes.push(`<button type="button" class="nf-btn-link" data-xml="${n.id}">XML</button>`);
      acoes.push(`<button type="button" class="nf-btn-link" data-chave="${n.id}" title="Copiar a chave de acesso">Chave</button>`);
      acoes.push(`<button type="button" class="nf-btn-link nf-perigo" data-cancelar="${n.id}">Cancelar</button>`);
    }
    if (["rascunho", "erro"].includes(n.status)) acoes.push(`<button type="button" class="nf-btn-link nf-perigo" data-excluir="${n.id}" title="Apagar rascunho">Apagar</button>`);
    return `<tr>
      <td>${n.numero_nfse ? esc(n.numero_nfse) : "—"}</td>
      <td><strong>${esc(n.tomador_nome || "—")}</strong><br><span class="nf-sub">${esc(fmtDoc(n.tomador_documento))}</span></td>
      <td>${dataBR(n.competencia)}</td>
      <td>${brl(n.valor)}</td>
      <td><span class="nf-status ${classe}" ${msgs ? `title="${esc(msgs)}"` : ""}>${rotulo}</span>${teste}${n.status === "erro" && msgs ? `<div class="nf-msg">${esc(msgs.split("\n")[0]).slice(0, 160)}</div>` : ""}</td>
      <td class="nf-acoes">${acoes.join("")}</td></tr>`;
  }

  // ------------------------------------------------------------ janelas
  function janela(titulo, corpo, botoes) {
    const ov = document.createElement("div");
    ov.className = "overlay-modal";
    ov.innerHTML = `<div class="modal-quadro modal-quadro-grande nf-modal"><h3>${titulo}</h3>${corpo}
      <div class="acoes-modal-quadro"><span style="flex-grow:1"></span>${botoes}</div></div>`;
    document.body.appendChild(ov);
    const fechar = () => ov.remove();
    ov.addEventListener("click", (e) => { if (e.target === ov) fechar(); });
    ov.querySelectorAll("[data-fechar]").forEach((b) => b.addEventListener("click", fechar));
    return { ov, fechar, $: (s) => ov.querySelector(s) };
  }

  function descricaoPadrao(c) {
    const base = (cfg.descricao_padrao || "").trim();
    if (!c) return base;
    const qtd = c.qtde_videos ? `${c.qtde_videos} ${c.qtde_videos === 1 ? "vídeo" : "vídeos"} UGC` : "conteúdo UGC";
    return base ? base.replace(/\{marca\}/gi, c.marca || "").replace(/\{qtd\}/gi, qtd) : `Produção de ${qtd} para a marca ${c.marca || ""}.`.trim();
  }

  async function abrirNota(nota, contrato) {
    let n = nota;
    if (!n && contrato) {
      const emp = empresas.get(contrato.empresa_id) || {};
      n = {
        contrato_id: contrato.id,
        tomador_documento: emp.cnpj || "",
        tomador_nome: emp.razao_social || emp.nome || contrato.marca || "",
        tomador_email: emp.email || "",
        descricao: descricaoPadrao(contrato),
        valor: contrato.valor,
        competencia: hoje(),
      };
    }
    n = n || { competencia: hoje(), descricao: descricaoPadrao(null) };
    const producao = cfg.ambiente === "1";
    const erroSefin = n.status === "erro" && (n.mensagens || []).length
      ? `<div class="nf-alerta nf-alerta-erro"><strong>A Sefin recusou:</strong><br>${(n.mensagens || []).map((m) => esc([m.codigo, m.descricao, m.complemento].filter(Boolean).join(" · "))).join("<br>")}</div>` : "";
    const j = janela(n.id ? "Nota fiscal" : "Nova nota fiscal", `
      ${erroSefin}
      <label>CNPJ ou CPF do cliente</label><input id="nfDoc" value="${esc(fmtDoc(n.tomador_documento))}" inputmode="numeric" placeholder="00.000.000/0000-00">
      <label>Razão social / nome</label><input id="nfNome" value="${esc(n.tomador_nome || "")}">
      <label>E-mail do cliente (a nota vai pra ele)</label><input id="nfEmail" type="email" value="${esc(n.tomador_email || "")}">
      <label>Descrição do serviço</label><textarea id="nfDesc" rows="4">${esc(n.descricao || "")}</textarea>
      <div class="nf-linha2">
        <div><label>Valor (R$)</label><input id="nfValor" inputmode="decimal" value="${n.valor != null ? Number(n.valor).toFixed(2).replace(".", ",") : ""}"></div>
        <div><label>Competência (data do serviço)</label><input id="nfComp" type="date" value="${esc(n.competencia || hoje())}"></div>
      </div>
      <p class="nf-dica">${producao ? "⚠️ Ambiente de <strong>produção</strong>: a nota vale de verdade." : "Ambiente de <strong>teste</strong>: a nota não tem valor fiscal."}</p>`,
      `<button type="button" class="btn-cancelar-quadro" data-fechar>Fechar</button>
       <button type="button" class="btn-cancelar-quadro" id="nfSalvar">Salvar rascunho</button>
       <button type="button" class="btn-salvar-quadro" id="nfEmitir">Conferir e emitir</button>`);

    const ler = () => ({
      contrato_id: n.contrato_id || null,
      tomador_documento: digitos(j.$("#nfDoc").value),
      tomador_nome: j.$("#nfNome").value.trim(),
      tomador_email: j.$("#nfEmail").value.trim() || null,
      descricao: j.$("#nfDesc").value.trim(),
      valor: Number(j.$("#nfValor").value.replace(/\./g, "").replace(",", ".")) || null,
      competencia: j.$("#nfComp").value || hoje(),
    });
    const problemas = (d) => {
      const p = [];
      if (![11, 14].includes(d.tomador_documento.length)) p.push("CNPJ/CPF do cliente");
      if (!d.tomador_nome) p.push("nome do cliente");
      if (!d.descricao) p.push("descrição");
      if (!(d.valor > 0)) p.push("valor");
      return p;
    };
    async function gravar() {
      const d = ler();
      d.updated_at = new Date().toISOString();
      if (n.id) {
        const { error } = await sb.from("notas_fiscais").update(d).eq("id", n.id);
        if (error) throw error;
        return n.id;
      }
      const { data, error } = await sb.from("notas_fiscais").insert({ ...d, status: "rascunho" }).select("id").single();
      if (error) throw error;
      n.id = data.id;
      return data.id;
    }
    j.$("#nfSalvar").addEventListener("click", async () => {
      try { await gravar(); j.fechar(); aviso("Rascunho salvo"); carregar(); } catch (e) { alert("Não consegui salvar: " + e.message); }
    });
    j.$("#nfEmitir").addEventListener("click", async () => {
      const d = ler();
      const p = problemas(d);
      if (p.length) return alert("Falta preencher: " + p.join(", ") + ".");
      const ok = confirm(`Conferi os dados?\n\nCliente: ${d.tomador_nome} (${fmtDoc(d.tomador_documento)})\nValor: ${brl(d.valor)}\nCompetência: ${dataBR(d.competencia)}\n\n${producao ? "PRODUÇÃO: a nota vai valer de verdade." : "TESTE: nota sem valor fiscal."}\n\nEmitir agora?`);
      if (!ok) return;
      const botao = j.$("#nfEmitir");
      botao.disabled = true; botao.textContent = "Emitindo…";
      try {
        const id = await gravar();
        const r = await chamar({ acao: "emitir", id });
        j.fechar();
        if (r.ok) aviso("Nota emitida ✓");
        else alert(r.erro + (r.mensagens ? "\n\n" + r.mensagens.map((m) => [m.codigo, m.descricao].filter(Boolean).join(" · ")).join("\n") : ""));
      } catch (e) {
        alert(e.message);
      } finally {
        carregar();
      }
    });
  }

  function abrirCancelamento(n) {
    const j = janela("Cancelar nota", `
      <p class="nf-dica">Nota ${esc(n.numero_nfse || "")} · ${esc(n.tomador_nome || "")} · ${brl(n.valor)}${n.ambiente === "2" ? " · teste" : ""}</p>
      <label>Motivo</label>
      <select id="nfMotivo"><option value="1">Erro na emissão</option><option value="2">Serviço não prestado</option><option value="9">Outros</option></select>
      <label>Justificativa (15 a 255 caracteres)</label><textarea id="nfJust" rows="3" maxlength="255"></textarea>
      <p class="nf-dica">O cancelamento não tem volta. Se o prazo da prefeitura já passou, a Sefin recusa e mostra o motivo.</p>`,
      `<button type="button" class="btn-cancelar-quadro" data-fechar>Voltar</button>
       <button type="button" class="btn-salvar-quadro nf-btn-perigo" id="nfConfCancel">Cancelar a nota</button>`);
    j.$("#nfConfCancel").addEventListener("click", async () => {
      const texto = j.$("#nfJust").value.trim();
      if (texto.length < 15) return alert("A justificativa precisa ter pelo menos 15 caracteres.");
      if (!confirm("Cancelar esta nota? Não dá pra desfazer.")) return;
      const b = j.$("#nfConfCancel");
      b.disabled = true; b.textContent = "Cancelando…";
      try {
        const r = await chamar({ acao: "cancelar", id: n.id, motivo: j.$("#nfMotivo").value, texto });
        j.fechar();
        if (r.ok) aviso("Nota cancelada");
        else alert(r.erro + (r.mensagens ? "\n\n" + r.mensagens.map((m) => [m.codigo, m.descricao].filter(Boolean).join(" · ")).join("\n") : ""));
      } catch (e) { alert(e.message); } finally { carregar(); }
    });
  }

  function abrirConfig() {
    const c = cfg;
    const j = janela("Configuração da nota", `
      <label>Ambiente</label>
      <select id="cfAmb"><option value="2" ${c.ambiente === "2" ? "selected" : ""}>Teste (Produção Restrita, sem valor fiscal)</option><option value="1" ${c.ambiente === "1" ? "selected" : ""}>Produção (notas de verdade)</option></select>
      <div class="nf-linha2">
        <div><label>CNPJ da empresa</label><input id="cfCnpj" value="${esc(fmtDoc(c.cnpj))}"></div>
        <div><label>Inscrição municipal</label><input id="cfIm" value="${esc(c.inscricao_municipal || "")}"></div>
      </div>
      <div class="nf-linha2">
        <div><label>Código de tributação nacional (6 dígitos)</label><input id="cfTrib" value="${esc(c.c_trib_nac || "")}" inputmode="numeric"></div>
        <div><label>% aproximado de tributos (Simples)</label><input id="cfPerc" value="${c.p_tot_trib_sn != null ? String(c.p_tot_trib_sn).replace(".", ",") : ""}" inputmode="decimal"></div>
      </div>
      <p class="nf-dica">Esses dois o contador confirma: o código do serviço que ele usa nas suas notas e a alíquota efetiva do Simples.</p>
      <div class="nf-linha2">
        <div><label>Código NBS (opcional)</label><input id="cfNbs" value="${esc(c.c_nbs || "")}" inputmode="numeric"></div>
        <div><label>Código municipal (opcional)</label><input id="cfMun" value="${esc(c.c_trib_mun || "")}"></div>
      </div>
      <div class="nf-linha2">
        <div><label>E-mail da empresa</label><input id="cfEmail" value="${esc(c.email || "")}"></div>
        <div><label>Telefone</label><input id="cfFone" value="${esc(c.fone || "")}"></div>
      </div>
      <label>Descrição padrão do serviço</label>
      <textarea id="cfDesc" rows="2" placeholder="Produção de {qtd} para a marca {marca}.">${esc(c.descricao_padrao || "")}</textarea>
      <p class="nf-dica">{marca} e {qtd} viram o nome da marca e a quantidade de vídeos da campanha. Série ${esc(c.serie)} · próximo número ${esc(c.proximo_numero)} · município ${esc(c.cod_municipio)} (Florianópolis).</p>

      <h4 class="nf-sec">Certificado digital A1</h4>
      <p class="nf-dica">O certificado fica guardado como <strong>segredo</strong> no Supabase, nunca no site. Escolha o arquivo .pfx abaixo: ele é convertido aqui no seu navegador (nada é enviado) e você cola o texto em Supabase → Edge Functions → Secrets, com o nome <code>NFSE_PFX_B64</code>. A senha vai num segredo chamado <code>NFSE_PFX_SENHA</code>.</p>
      <input type="file" id="cfPfx" accept=".pfx,.p12">
      <div id="cfPfxSaida" hidden><textarea id="cfPfxTexto" rows="3" readonly></textarea><button type="button" class="btn-gerar-cards" id="cfCopiar">Copiar texto do certificado</button></div>
      <div class="nf-diag"><button type="button" class="btn-gerar-cards" id="cfTestar">Testar certificado e conexão</button><span id="cfDiag"></span></div>`,
      `<button type="button" class="btn-cancelar-quadro" data-fechar>Cancelar</button>
       <button type="button" class="btn-salvar-quadro" id="cfSalvar">Salvar</button>`);

    j.$("#cfPfx").addEventListener("change", async (e) => {
      const arq = e.target.files[0];
      if (!arq) return;
      const bytes = new Uint8Array(await arq.arrayBuffer());
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      j.$("#cfPfxTexto").value = btoa(bin);
      j.$("#cfPfxSaida").hidden = false;
    });
    j.$("#cfCopiar").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(j.$("#cfPfxTexto").value); aviso("Copiado"); }
      catch { j.$("#cfPfxTexto").select(); document.execCommand("copy"); aviso("Copiado"); }
    });
    j.$("#cfTestar").addEventListener("click", async () => {
      const s = j.$("#cfDiag");
      s.textContent = "Testando…";
      try {
        const r = await chamar({ acao: "diagnostico" });
        if (!r.ok) { s.textContent = "❌ " + r.erro; return; }
        const venc = new Date(r.valido_ate).toLocaleDateString("pt-BR");
        s.innerHTML = `${r.conexao === "ok" ? "✅" : "⚠️"} ${esc(r.titular)} · válido até ${venc}`
          + (r.cnpj_confere ? "" : " · <strong>CNPJ diferente da configuração</strong>")
          + ` · conexão: ${esc(r.conexao)}`;
      } catch (e) { s.textContent = "❌ " + e.message; }
    });
    j.$("#cfSalvar").addEventListener("click", async () => {
      const amb = j.$("#cfAmb").value;
      if (amb === "1" && c.ambiente !== "1" && !confirm("Mudar para PRODUÇÃO? A partir daqui as notas emitidas valem de verdade. Só faça isso depois de testar no ambiente de teste.")) return;
      const perc = j.$("#cfPerc").value.trim();
      const d = {
        ambiente: amb,
        cnpj: digitos(j.$("#cfCnpj").value) || null,
        inscricao_municipal: j.$("#cfIm").value.trim() || null,
        c_trib_nac: digitos(j.$("#cfTrib").value) || null,
        p_tot_trib_sn: perc ? Number(perc.replace(",", ".")) : null,
        c_nbs: digitos(j.$("#cfNbs").value) || null,
        c_trib_mun: j.$("#cfMun").value.trim() || null,
        email: j.$("#cfEmail").value.trim() || null,
        fone: j.$("#cfFone").value.trim() || null,
        descricao_padrao: j.$("#cfDesc").value.trim() || null,
        updated_at: new Date().toISOString(),
      };
      const { error } = await sb.from("nfse_config").update(d).eq("id", 1);
      if (error) return alert("Não consegui salvar: " + error.message);
      j.fechar(); aviso("Configuração salva"); carregar();
    });
  }

  // ------------------------------------------------------------ função nfse
  async function chamar(corpo) {
    const { data, error } = await sb.functions.invoke("nfse", { body: corpo });
    if (error) {
      let msg = error.message;
      try { const j = await error.context.json(); msg = j.erro || msg; return { ok: false, ...j, erro: msg }; } catch { /* sem corpo */ }
      throw new Error(msg);
    }
    return data;
  }

  function baixar(nome, texto) {
    const url = URL.createObjectURL(new Blob([texto], { type: "application/xml" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: nome });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  // ------------------------------------------------------------ cliques
  box.addEventListener("click", async (e) => {
    const t = e.target.closest("button, a");
    if (!t) return;
    if (t.id === "nfBtnConfig" || t.id === "nfLinkConfig") { e.preventDefault(); return abrirConfig(); }
    if (t.id === "nfBtnAvulsa") return abrirNota(null, null);
    const porId = (id) => notas.find((n) => n.id === id);
    if (t.dataset.preparar) {
      const c = contratos.find((x) => x.id === t.dataset.preparar);
      const r = notas.find((n) => n.contrato_id === c.id && ["rascunho", "erro"].includes(n.status));
      return abrirNota(r || null, c);
    }
    if (t.dataset.externa) {
      const c = contratos.find((x) => x.id === t.dataset.externa);
      const num = prompt(`A nota da campanha ${c.marca || ""} já foi emitida em outro lugar.\nNúmero da nota (opcional):`, "");
      if (num === null) return;
      const emp = empresas.get(c.empresa_id) || {};
      const { error } = await sb.from("notas_fiscais").insert({
        contrato_id: c.id, status: "externa", numero_nfse: num.trim() || null, valor: c.valor,
        tomador_nome: emp.razao_social || emp.nome || c.marca, tomador_documento: digitos(emp.cnpj) || null,
      });
      if (error) return alert(error.message);
      return carregar();
    }
    if (t.dataset.abrir) return abrirNota(porId(t.dataset.abrir), null);
    if (t.dataset.cancelar) return abrirCancelamento(porId(t.dataset.cancelar));
    if (t.dataset.xml) {
      const n = porId(t.dataset.xml);
      return baixar(`NFSe-${n.numero_nfse || n.chave_acesso}.xml`, n.xml_nfse || "");
    }
    if (t.dataset.chave) {
      const n = porId(t.dataset.chave);
      try { await navigator.clipboard.writeText(n.chave_acesso); aviso("Chave copiada"); } catch { prompt("Chave de acesso:", n.chave_acesso); }
      return;
    }
    if (t.dataset.excluir) {
      if (!confirm("Apagar este rascunho?")) return;
      await sb.from("notas_fiscais").delete().eq("id", t.dataset.excluir);
      return carregar();
    }
    if (t.dataset.consultar) {
      t.disabled = true; t.textContent = "Consultando…";
      try {
        const r = await chamar({ acao: "consultar", id: t.dataset.consultar });
        if (!r.ok) alert(r.erro);
        else aviso(r.situacao === "emitida" ? "Nota emitida ✓" : "A Sefin não registrou: pode emitir de novo");
      } catch (err) { alert(err.message); }
      return carregar();
    }
  });

  botaoNav.addEventListener("click", carregar);
  if (!aba.hidden) carregar();
})();
