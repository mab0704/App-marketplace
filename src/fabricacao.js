/*
 * Custo de fabricação de peças sob medida (serralheria).
 * Funções puras, sem DOM.
 *
 * Medidas: L (largura) e A (altura), em metros.
 * Fórmulas aceitam só números, L, A, + - * / e parênteses.
 * Exemplo: "2*L + 4*A" para 2 m de comprimento por metro de largura e 4 m por metro de altura.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Fabricacao = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const num = (v) => {
    const x = Number(String(v ?? '').replace(',', '.'));
    return Number.isFinite(x) ? x : 0;
  };

  /** Avalia uma fórmula com L e A. Retorna 0 se vazia e NaN se inválida. */
  function avaliar(formula, L, A) {
    const f = String(formula ?? '').trim().replace(/,/g, '.');
    if (!f) return 0;
    if (!/^[0-9LA+\-*/().\s]+$/.test(f)) return NaN;
    try {
      const v = Function('L', 'A', `"use strict"; return (${f});`)(L, A);
      return Number.isFinite(v) ? v : NaN;
    } catch (_) {
      return NaN;
    }
  }

  /**
   * produto: { nome, horasFormula, linhas: [{ insumoId, formula, perdaPct }] }
   * insumos: [{ id, nome, unidade, preco }]
   * cfg: { valorHora, indiretosPct }
   * medidas: { L, A }
   */
  function custoFabricacao(produto, insumos, cfg, medidas) {
    const L = num(medidas.L);
    const A = num(medidas.A);
    const linhas = (produto.linhas || []).map((ln) => {
      const ins = insumos.find((i) => i.id === ln.insumoId);
      const qtd = avaliar(ln.formula, L, A);
      const perda = num(ln.perdaPct) / 100;
      const preco = ins ? num(ins.preco) : 0;
      const custo = Number.isNaN(qtd) ? NaN : qtd * (1 + perda) * preco;
      return { nome: ins ? ins.nome : '(insumo removido)', unidade: ins ? ins.unidade : '', qtd, perdaPct: perda * 100, preco, custo };
    });
    const horas = avaliar(produto.horasFormula, L, A);
    const materiais = linhas.reduce((s, l) => s + (Number.isNaN(l.custo) ? 0 : l.custo), 0);
    const maoDeObra = Number.isNaN(horas) ? 0 : horas * num(cfg.valorHora);
    const indiretos = (materiais + maoDeObra) * (num(cfg.indiretosPct) / 100);
    const total = materiais + maoDeObra + indiretos;
    const invalidas = linhas.some((l) => Number.isNaN(l.qtd)) || Number.isNaN(horas);
    return { linhas, horas: Number.isNaN(horas) ? 0 : horas, materiais, maoDeObra, indiretos, total, invalidas };
  }

  /**
   * Preço mínimo por canal, usando a mesma regra da calculadora de marketplace.
   * canal: { comissaoPct, taxaFixa, impostoPct, acosPct, frete, margemMinPct, incluiAds }
   */
  function precoMinimo(custo, canal) {
    const C = typeof require !== 'undefined' ? require('./calc.js') : globalThis.Calc;
    const entrada = {
      custo,
      embalagem: 0,
      outros: 0,
      frete: canal.frete || 0,
      taxaFixa: canal.taxaFixa || 0,
      comissaoPct: canal.comissaoPct || 0,
      impostoPct: canal.impostoPct || 0,
      afiliadoPct: 0,
      cupomPct: 0,
      cupomValor: 0,
      acosPct: canal.acosPct || 0,
      margemMinPct: canal.margemMinPct === undefined ? 20 : canal.margemMinPct,
    };
    return C.precoParaMargem(entrada, entrada.margemMinPct, canal.incluiAds !== false);
  }

  return { avaliar, custoFabricacao, precoMinimo };
});
