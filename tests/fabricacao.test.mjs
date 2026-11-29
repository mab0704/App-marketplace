import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const F = require('../src/fabricacao.js');

const insumos = [{ id: 'tubo', nome: 'Tubo 20x20', unidade: 'm', preco: 25 }];
const produto = { nome: 'Portão', horasFormula: 'L*A*1.5', linhas: [{ insumoId: 'tubo', formula: '2*L + 4*A', perdaPct: 5 }] };
const cfg = { valorHora: 60, indiretosPct: 10 };

test('fórmulas aceitam só medidas e operações', () => {
  assert.equal(F.avaliar('2*L + 4*A', 3, 2), 14);
  assert.equal(F.avaliar('2,5*L', 2, 0), 5);
  assert.equal(F.avaliar('', 1, 1), 0);
  assert.ok(Number.isNaN(F.avaliar('process.exit()', 1, 1)));
  assert.ok(Number.isNaN(F.avaliar('L +', 1, 1)));
});

test('custo de fabricação do portão 3 m x 2 m', () => {
  const r = F.custoFabricacao(produto, insumos, cfg, { L: 3, A: 2 });
  // material: 14 m x 1,05 x R$ 25 = 367,50
  assert.ok(Math.abs(r.materiais - 367.5) < 1e-9);
  // mão de obra: 9 h x R$ 60 = 540
  assert.ok(Math.abs(r.maoDeObra - 540) < 1e-9);
  // indiretos 10% de 907,50 = 90,75
  assert.ok(Math.abs(r.indiretos - 90.75) < 1e-9);
  assert.ok(Math.abs(r.total - 998.25) < 1e-9);
  assert.equal(r.invalidas, false);
});

test('fórmula inválida marca o cálculo como inválido', () => {
  const ruim = { ...produto, linhas: [{ insumoId: 'tubo', formula: '2*L +', perdaPct: 0 }] };
  assert.equal(F.custoFabricacao(ruim, insumos, cfg, { L: 1, A: 1 }).invalidas, true);
});

test('preço mínimo para revenda sem taxa de plataforma', () => {
  const p = F.precoMinimo(998.25, { impostoPct: 6, margemMinPct: 20, incluiAds: false });
  // 998,25 / (1 - 0,06 - 0,20) = 1348,99
  assert.ok(Math.abs(p - 998.25 / 0.74) < 1e-6);
});

test('preço mínimo para marketplace com comissão, taxa fixa e ADS', () => {
  const p = F.precoMinimo(998.25, { comissaoPct: 14, taxaFixa: 6, impostoPct: 6, acosPct: 10, margemMinPct: 20, incluiAds: true });
  // fixos = 998,25 + 6 = 1004,25; denom = 1 - 0,14 - 0,06 - 0,10 - 0,20 = 0,50
  assert.ok(Math.abs(p - 2008.5) < 1e-6);
});
