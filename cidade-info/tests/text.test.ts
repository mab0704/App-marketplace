import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDecimal, formatInteger, normalizeText } from '../src/lib/text.ts';
import { findMunicipioId, parseAgregado } from '../src/lib/ibge.ts';

test('normalizeText remove acentos, caixa e espaços extras', () => {
  assert.equal(normalizeText('  São   Paulo '), 'sao paulo');
  assert.equal(normalizeText('PORTO FERREIRA'), 'porto ferreira');
});

test('formatInteger usa ponto como separador de milhar', () => {
  assert.equal(formatInteger(442635), '442.635');
  assert.equal(formatInteger(999), '999');
  assert.equal(formatInteger(1000000), '1.000.000');
  assert.equal(formatInteger(-1234), '-1.234');
});

test('formatDecimal usa vírgula decimal e milhar com ponto', () => {
  assert.equal(formatDecimal(1376.9, 1), '1.376,9');
  assert.equal(formatDecimal(87.04, 1), '87,0');
  assert.equal(formatDecimal(0.5, 1), '0,5');
});

test('parseAgregado lê o último período da série do IBGE', () => {
  const resposta = [
    { resultados: [{ series: [{ serie: { '2026': '442635' } }] }] },
  ];
  assert.deepEqual(parseAgregado(resposta), { valor: 442635, periodo: '2026' });
});

test('parseAgregado retorna null para valores indisponíveis do IBGE', () => {
  const sem = (valor: string | null) => [{ resultados: [{ series: [{ serie: { '2010': valor } }] }] }];
  assert.equal(parseAgregado(sem('-')), null);
  assert.equal(parseAgregado(sem('...')), null);
  assert.equal(parseAgregado(sem('')), null);
  assert.equal(parseAgregado(sem(null)), null);
  assert.equal(parseAgregado([]), null);
  assert.equal(parseAgregado({}), null);
});

test('findMunicipioId casa cidade ignorando acentos e caixa', () => {
  const municipios = [
    { id: 3500105, nome: 'Adamantina' },
    { id: 3538709, nome: 'Piracicaba' },
    { id: 3550308, nome: 'São Paulo' },
  ];
  assert.equal(findMunicipioId(municipios, 'SAO PAULO'), 3550308);
  assert.equal(findMunicipioId(municipios, 'piracicaba'), 3538709);
  assert.equal(findMunicipioId(municipios, 'Inexistente'), null);
});
