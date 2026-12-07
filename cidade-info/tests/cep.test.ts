import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatCep, normalizeCep } from '../src/lib/cep.ts';

test('normalizeCep aceita com e sem hífen e espaços', () => {
  assert.equal(normalizeCep('01001-000'), '01001000');
  assert.equal(normalizeCep('01001000'), '01001000');
  assert.equal(normalizeCep(' 01001 000 '), '01001000');
});

test('normalizeCep rejeita tamanhos errados', () => {
  assert.equal(normalizeCep('0100100'), null);
  assert.equal(normalizeCep('010010000'), null);
  assert.equal(normalizeCep(''), null);
  assert.equal(normalizeCep('abcdefgh'), null);
});

test('formatCep aplica máscara e limita a 8 dígitos', () => {
  assert.equal(formatCep('01001'), '01001');
  assert.equal(formatCep('010010'), '01001-0');
  assert.equal(formatCep('0100100099'), '01001-000');
});
