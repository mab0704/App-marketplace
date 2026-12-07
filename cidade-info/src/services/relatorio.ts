import { ErroBusca } from './http';
import {
  consultarCep,
  consultarDistritos,
  consultarLimitesCidade,
  consultarMedida,
  consultarMunicipio,
  listarMunicipiosDaUf,
  localizarTexto,
  type EnderecoCep,
  type Limites,
} from './fontes';
import { findMunicipioId, type Medida } from '../lib/ibge';
import { formatCep, normalizeCep } from '../lib/cep';
import type { Lugar } from '../lib/places';

// Agregados do IBGE usados no relatório (último período disponível).
const POPULACAO_ESTIMADA = { agregado: 6579, variavel: 9324 };
const POPULACAO_CENSO_2022 = { agregado: 9514, variavel: 93 };
const AREA_TERRITORIAL = { agregado: 1301, variavel: 615 };

export type Ponto = { lat: number; lon: number; rotulo: string };

export type DadosCidade = {
  ibgeId: number;
  nome: string;
  uf: string;
  estado: string | null;
  regiao: string | null;
  mesorregiao: string | null;
  microrregiao: string | null;
  regiaoImediata: string | null;
  regiaoIntermediaria: string | null;
  ddd: string | null;
  distritos: number | null;
  populacaoEstimada: Medida | null;
  populacaoCenso2022: Medida | null;
  area: Medida | null;
  densidade: number | null;
};

export type Relatorio = {
  endereco: {
    linha: string;
    cep: string | null;
  };
  cidade: DadosCidade;
  ponto: Ponto | null;
  limites: Limites | null;
  avisos: string[];
};

/** Relatório completo a partir de um CEP. */
export async function relatorioPorCep(entrada: string): Promise<Relatorio> {
  const cep = normalizeCep(entrada);
  if (!cep) throw new ErroBusca('Digite um CEP com 8 números.');

  const endereco = await consultarCep(cep);
  if (!endereco) throw new ErroBusca('CEP não encontrado. Confira os números e tente de novo.');

  const ibgeId = Number(endereco.ibge);
  if (!Number.isFinite(ibgeId) || ibgeId === 0) {
    throw new ErroBusca('Este CEP não tem município identificado. Tente um endereço completo.');
  }

  const [cidade, ponto, limites] = await Promise.all([
    montarCidade(ibgeId, endereco.localidade, endereco.uf, endereco.ddd),
    localizarEnderecoDoCep(endereco, cep),
    consultarLimitesCidade(endereco.localidade, endereco.uf).catch(() => null),
  ]);

  const avisos = [...cidade.avisos];
  if (!ponto && endereco.logradouro) {
    avisos.push('Não encontramos o endereço exato no mapa. Mostramos o contorno da cidade.');
  }

  const partes = [endereco.logradouro, endereco.bairro].filter(Boolean);
  return {
    endereco: {
      linha: partes.length ? partes.join(', ') : 'CEP de cidade inteira (sem logradouro)',
      cep: formatCep(cep),
    },
    cidade: cidade.dados,
    ponto,
    limites,
    avisos,
  };
}

/** Relatório completo a partir do resultado escolhido na busca por endereço. */
export async function relatorioPorLugar(lugar: Lugar): Promise<Relatorio> {
  const municipios = await listarMunicipiosDaUf(lugar.uf);
  const ibgeId = findMunicipioId(municipios, lugar.cidade);
  if (!ibgeId) {
    throw new ErroBusca(`Não encontramos ${lugar.cidade} (${lugar.uf}) na base de municípios do IBGE.`);
  }

  const [cidade, limites] = await Promise.all([
    montarCidade(ibgeId, lugar.cidade, lugar.uf, null),
    consultarLimitesCidade(lugar.cidade, lugar.uf).catch(() => null),
  ]);

  const partes = [
    lugar.logradouro && (lugar.numero ? `${lugar.logradouro}, ${lugar.numero}` : lugar.logradouro),
    lugar.bairro,
  ].filter(Boolean);

  return {
    endereco: {
      linha: partes.length ? partes.join(', ') : lugar.rotulo,
      cep: lugar.cep ? formatCep(lugar.cep) : null,
    },
    cidade: cidade.dados,
    ponto: { lat: lugar.lat, lon: lugar.lon, rotulo: lugar.rotulo },
    limites,
    avisos: cidade.avisos,
  };
}

/**
 * Dados do IBGE em paralelo. Falha em um indicador vira aviso, não erro,
 * para que o resto da cidade continue aparecendo.
 */
async function montarCidade(
  ibgeId: number,
  nomeFallback: string,
  ufFallback: string,
  ddd: string | null,
): Promise<{ dados: DadosCidade; avisos: string[] }> {
  const [municipio, distritos, populacao, censo, area] = await Promise.all([
    consultarMunicipio(ibgeId),
    consultarDistritos(ibgeId),
    consultarMedida(POPULACAO_ESTIMADA.agregado, POPULACAO_ESTIMADA.variavel, ibgeId),
    consultarMedida(POPULACAO_CENSO_2022.agregado, POPULACAO_CENSO_2022.variavel, ibgeId),
    consultarMedida(AREA_TERRITORIAL.agregado, AREA_TERRITORIAL.variavel, ibgeId),
  ]);

  const avisos: string[] = [];
  if (!populacao) avisos.push('A população estimada não está disponível para este município.');
  if (distritos === null) avisos.push('Não foi possível carregar a lista de distritos.');

  const uf = municipio.microrregiao?.mesorregiao.UF;
  const densidade = populacao && area && area.valor > 0 ? populacao.valor / area.valor : null;

  return {
    avisos,
    dados: {
      ibgeId,
      nome: municipio.nome ?? nomeFallback,
      uf: uf?.sigla ?? ufFallback,
      estado: uf?.nome ?? null,
      regiao: uf?.regiao.nome ?? null,
      mesorregiao: municipio.microrregiao?.mesorregiao.nome ?? null,
      microrregiao: municipio.microrregiao?.nome ?? null,
      regiaoImediata: municipio['regiao-imediata']?.nome ?? null,
      regiaoIntermediaria: municipio['regiao-imediata']?.['regiao-intermediaria']?.nome ?? null,
      ddd,
      distritos,
      populacaoEstimada: populacao,
      populacaoCenso2022: censo,
      area,
      densidade,
    },
  };
}

/** Ponto do CEP: tenta o endereço completo e depois só rua e cidade. Null se nada for achado. */
async function localizarEnderecoDoCep(endereco: EnderecoCep, cep: string): Promise<Ponto | null> {
  const rotulo = [endereco.logradouro, endereco.bairro, endereco.localidade].filter(Boolean).join(', ');
  const tentativas = [
    [endereco.logradouro, endereco.bairro, endereco.localidade, endereco.uf, formatCep(cep), 'Brasil'],
    [endereco.logradouro, endereco.localidade, endereco.uf, 'Brasil'],
  ];

  for (const partes of tentativas) {
    if (!endereco.logradouro) return null;
    const coordenada = await localizarTexto(partes.filter(Boolean).join(', ')).catch(() => null);
    if (coordenada) return { ...coordenada, rotulo };
  }
  return null;
}
