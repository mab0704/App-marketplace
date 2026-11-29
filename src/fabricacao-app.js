(function () {
  const F = window.Fabricacao;
  const KEY = 'fabricacao-v1';
  const $ = (id) => document.getElementById(id);
  const brl = (v) => (Number.isFinite(v) ? v : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const UNID = { m: 'm', m2: 'm²', kg: 'kg', un: 'un', chapa: 'chapa', barra: 'barra', l: 'L' };

  let dados = { cfg: {}, insumos: [], produtos: [], atual: null, linhas: [] };
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d) dados = { ...dados, ...d };
  } catch (_) {}

  function salvar() {
    try { localStorage.setItem(KEY, JSON.stringify(dados)); } catch (_) {}
  }

  function toast(msg) {
    let t = document.getElementById('toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toast';
      t.className = 'toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2400);
  }

  /* ---------- Valores base ---------- */
  const campos = { 'cfg-hora': 'valorHora', 'cfg-indiretos': 'indiretosPct', 'cfg-comissao': 'comissaoPct', 'cfg-taxa': 'taxaFixa', 'cfg-imposto': 'impostoPct', 'cfg-acos': 'acosPct', 'cfg-margem': 'margemMinPct' };
  for (const [id, k] of Object.entries(campos)) {
    $(id).value = dados.cfg[k] ?? '';
    $(id).addEventListener('input', () => {
      dados.cfg[k] = $(id).value;
      salvar();
      renderResultado();
    });
  }

  /* ---------- Insumos ---------- */
  function renderInsumos() {
    const alvo = $('lista-insumos');
    if (!dados.insumos.length) {
      alvo.innerHTML = '<li class="row muted" style="justify-content:center">Nenhum insumo cadastrado.</li>';
      return;
    }
    alvo.innerHTML = dados.insumos
      .map((i) => `<li class="row" style="justify-content:space-between">
        <span style="min-width:0"><strong>${esc(i.nome)}</strong><br /><span class="muted">${brl(i.preco)} por ${UNID[i.unidade] || i.unidade}</span></span>
        <button class="chip-btn" type="button" data-del-ins="${esc(i.id)}" style="color:var(--bad)">Excluir</button>
      </li>`)
      .join('');
  }

  $('ins-add').addEventListener('click', () => {
    const nome = $('ins-nome').value.trim();
    const preco = Number(String($('ins-preco').value).replace(',', '.'));
    if (!nome || !(preco >= 0)) {
      toast('Informe nome e preço do insumo.');
      return;
    }
    dados.insumos.push({ id: uid(), nome, unidade: $('ins-unidade').value, preco });
    $('ins-nome').value = '';
    $('ins-preco').value = '';
    salvar();
    renderInsumos();
    renderLinhas();
    toast('Insumo adicionado');
  });

  $('lista-insumos').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-del-ins]');
    if (!b) return;
    const ins = dados.insumos.find((i) => i.id === b.dataset.delIns);
    if (!ins || !confirm(`Excluir "${ins.nome}"?`)) return;
    dados.insumos = dados.insumos.filter((i) => i.id !== ins.id);
    salvar();
    renderInsumos();
    renderLinhas();
    renderResultado();
  });

  /* ---------- Produto ---------- */
  function renderSelProdutos() {
    const sel = $('prod-sel');
    sel.innerHTML = '<option value="">+ Novo produto</option>' + dados.produtos
      .map((p) => `<option value="${esc(p.id)}" ${p.id === dados.atual ? 'selected' : ''}>${esc(p.nome)}</option>`).join('');
  }

  function linhaHTML(ln, idx) {
    const opts = dados.insumos
      .map((i) => `<option value="${esc(i.id)}" ${i.id === ln.insumoId ? 'selected' : ''}>${esc(i.nome)}</option>`).join('');
    return `<div class="line">
      <div class="line-top"><select class="sel" data-l="${idx}" data-campo="insumoId"><option value="">Escolha o insumo</option>${opts}</select>
        <button class="line-del" type="button" data-rem="${idx}" aria-label="Remover">×</button></div>
      <div class="line-grid">
        <label class="fld"><span>Quantidade (fórmula)</span><input class="txt" data-l="${idx}" data-campo="formula" type="text" value="${esc(ln.formula)}" placeholder="2*L + 4*A" /></label>
        <label class="fld"><span>Perda (%)</span><input class="txt" data-l="${idx}" data-campo="perdaPct" type="number" inputmode="decimal" step="0.1" value="${esc(ln.perdaPct)}" placeholder="0" /></label>
      </div>
    </div>`;
  }

  function renderLinhas() {
    $('linhas').innerHTML = dados.linhas.length
      ? dados.linhas.map(linhaHTML).join('')
      : '<p class="hint">Adicione os insumos que entram nesse produto.</p>';
  }

  function carregarProduto(id) {
    const p = dados.produtos.find((x) => x.id === id);
    dados.atual = p ? p.id : null;
    $('prod-nome').value = p ? p.nome : '';
    $('prod-horas').value = p ? p.horasFormula : '';
    dados.linhas = p ? p.linhas.map((l) => ({ ...l })) : [];
    renderLinhas();
    renderResultado();
  }

  $('prod-sel').addEventListener('change', (ev) => {
    carregarProduto(ev.target.value);
    salvar();
  });

  $('linha-add').addEventListener('click', () => {
    if (!dados.insumos.length) {
      toast('Cadastre um insumo antes.');
      return;
    }
    dados.linhas.push({ insumoId: dados.insumos[0].id, formula: '', perdaPct: 0 });
    renderLinhas();
    renderResultado();
  });

  $('linhas').addEventListener('input', (ev) => {
    const el = ev.target;
    const idx = Number(el.dataset.l);
    if (Number.isNaN(idx) || !dados.linhas[idx]) return;
    dados.linhas[idx][el.dataset.campo] = el.value;
    renderResultado();
  });
  $('linhas').addEventListener('change', (ev) => {
    const el = ev.target;
    const idx = Number(el.dataset.l);
    if (el.dataset.campo === 'insumoId' && dados.linhas[idx]) {
      dados.linhas[idx].insumoId = el.value;
      renderResultado();
    }
  });
  $('linhas').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-rem]');
    if (!b) return;
    dados.linhas.splice(Number(b.dataset.rem), 1);
    renderLinhas();
    renderResultado();
  });

  ['prod-nome', 'prod-horas', 'medida-L', 'medida-A'].forEach((id) => $(id).addEventListener('input', renderResultado));

  $('prod-salvar').addEventListener('click', () => {
    const nome = $('prod-nome').value.trim();
    if (!nome) {
      toast('Dê um nome ao produto.');
      return;
    }
    const registro = {
      id: dados.atual || uid(),
      nome,
      horasFormula: $('prod-horas').value,
      linhas: dados.linhas.map((l) => ({ ...l })),
    };
    const idx = dados.produtos.findIndex((p) => p.id === registro.id);
    if (idx >= 0) dados.produtos[idx] = registro;
    else dados.produtos.push(registro);
    dados.atual = registro.id;
    salvar();
    renderSelProdutos();
    toast('Produto salvo');
  });

  $('prod-excluir').addEventListener('click', () => {
    if (!dados.atual) {
      carregarProduto('');
      return;
    }
    const p = dados.produtos.find((x) => x.id === dados.atual);
    if (!p || !confirm(`Excluir "${p.nome}"?`)) return;
    dados.produtos = dados.produtos.filter((x) => x.id !== p.id);
    dados.atual = null;
    salvar();
    renderSelProdutos();
    carregarProduto('');
    toast('Produto excluído');
  });

  /* ---------- Resultado ---------- */
  function renderResultado() {
    const cfg = {
      valorHora: Number(String(dados.cfg.valorHora || 0).replace(',', '.')),
      indiretosPct: Number(String(dados.cfg.indiretosPct || 0).replace(',', '.')),
    };
    const medidas = { L: $('medida-L').value, A: $('medida-A').value };
    const produto = { nome: $('prod-nome').value, horasFormula: $('prod-horas').value, linhas: dados.linhas };
    const r = F.custoFabricacao(produto, dados.insumos, cfg, medidas);

    $('res-total').textContent = brl(r.total);
    $('res-horas').textContent = `${r.horas.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} h`;

    const avisos = [];
    if (!dados.insumos.length) avisos.push('Cadastre os insumos para calcular o material.');
    if (!$('medida-L').value || !$('medida-A').value) avisos.push('Informe largura e altura para calcular.');
    if (r.invalidas) avisos.push('Há fórmula inválida. Use só L, A, números, + - * / e parênteses.');
    if (dados.linhas.some((l) => !l.insumoId)) avisos.push('Escolha o insumo em cada linha.');
    $('avisos').innerHTML = avisos.map((a) => `<div class="warn-box" style="margin-bottom:10px">${esc(a)}</div>`).join('');

    const linhasTbl = r.linhas.map((l) => `<tr class="sub"><td>${esc(l.nome)} (${l.qtd && !Number.isNaN(l.qtd) ? l.qtd.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : '-'} ${UNID[l.unidade] || l.unidade}, perda ${l.perdaPct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)</td><td>${brl(Number.isNaN(l.custo) ? 0 : l.custo)}</td></tr>`).join('');
    $('tbl-custos').innerHTML = `
      ${linhasTbl}
      <tr><td><strong>Material</strong></td><td>${brl(r.materiais)}</td></tr>
      <tr><td><strong>Mão de obra</strong></td><td>${brl(r.maoDeObra)}</td></tr>
      <tr><td><strong>Indiretos</strong></td><td>${brl(r.indiretos)}</td></tr>`;

    const margem = Number(String(dados.cfg.margemMinPct || 20).replace(',', '.')) || 20;
    const imposto = Number(String(dados.cfg.impostoPct || 0).replace(',', '.'));
    const num = (k) => Number(String(dados.cfg[k] || 0).replace(',', '.'));

    const pRev = F.precoMinimo(r.total, { impostoPct: imposto, margemMinPct: margem, incluiAds: false });
    const pMkt = F.precoMinimo(r.total, {
      comissaoPct: num('comissaoPct'), taxaFixa: num('taxaFixa'), impostoPct: imposto,
      acosPct: num('acosPct'), margemMinPct: margem, incluiAds: true,
    });
    $('p-revenda').textContent = r.total > 0 && pRev ? brl(pRev) : 'R$ 0,00';
    $('p-market').textContent = r.total > 0 && pMkt ? brl(pMkt) : 'R$ 0,00';
  }

  renderInsumos();
  renderSelProdutos();
  carregarProduto(dados.atual || '');
  renderResultado();
})();
