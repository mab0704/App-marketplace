import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseNominatimPlaces, siglaDoEstado } from '../src/lib/places.ts';
import { buildMapHtml } from '../src/lib/mapHtml.ts';

test('siglaDoEstado extrai a UF do código ISO do OpenStreetMap', () => {
  assert.equal(siglaDoEstado('BR-SP'), 'SP');
  assert.equal(siglaDoEstado('US-CA'), undefined);
  assert.equal(siglaDoEstado(undefined), undefined);
});

test('parseNominatimPlaces monta rótulo e descarta resultados fora do Brasil', () => {
  const resposta = [
    {
      place_id: 1,
      lat: '-21.8529',
      lon: '-47.4795',
      address: {
        road: 'Rua Carlos Gomes',
        house_number: '100',
        suburb: 'Centro',
        town: 'Porto Ferreira',
        'ISO3166-2-lvl4': 'BR-SP',
        postcode: '13660-000',
      },
    },
    { place_id: 2, lat: '1', lon: '2', address: { city: 'Lisboa', 'ISO3166-2-lvl4': 'PT-11' } },
    { place_id: 3, lat: 'x', lon: 'y', address: { city: 'Nada', 'ISO3166-2-lvl4': 'BR-MG' } },
  ];
  const lugares = parseNominatimPlaces(resposta);
  assert.equal(lugares.length, 1);
  assert.equal(lugares[0].rotulo, 'Rua Carlos Gomes, 100 · Centro · Porto Ferreira (SP)');
  assert.equal(lugares[0].cidade, 'Porto Ferreira');
  assert.equal(lugares[0].uf, 'SP');
  assert.equal(lugares[0].cep, '13660-000');
});

test('parseNominatimPlaces remove resultados repetidos', () => {
  const cidade = { place_id: 5, lat: '-21.85', lon: '-47.47', address: { town: 'Porto Ferreira', 'ISO3166-2-lvl4': 'BR-SP' } };
  const lugares = parseNominatimPlaces([cidade, { ...cidade, place_id: 6 }]);
  assert.equal(lugares.length, 1);
  assert.equal(lugares[0].rotulo, 'Porto Ferreira (SP)');
});

test('parseNominatimPlaces aceita resposta inválida sem quebrar', () => {
  assert.deepEqual(parseNominatimPlaces(null), []);
  assert.deepEqual(parseNominatimPlaces({}), []);
});

test('buildMapHtml escapa dados e não permite fechar o script', () => {
  const html = buildMapHtml({
    cidade: '</script><script>alert(1)</script>',
    limites: null,
    ponto: null,
  });
  assert.ok(!html.includes('</script><script>alert(1)'));
  assert.ok(html.includes('\\u003c/script>'));
});
