import { getJson } from './http';
import { parseAgregado, type Medida } from '../lib/ibge';
import { parseNominatimPlaces, type Lugar } from '../lib/places';

export type EnderecoCep = {
  cep: string;
  logradouro: string;
  bairro: string;
  localidade: string;
  uf: string;
  ibge: string;
  ddd: string;
  regiao: string;
};

export type MunicipioIbge = {
  id: number;
  nome: string;
  microrregiao?: { nome: string; mesorregiao: { nome: string; UF: { sigla: string; nome: string; regiao: { nome: string } } } };
  'regiao-imediata'?: { nome: string; 'regiao-intermediaria'?: { nome: string } };
};

export type Limites = { sul: number; norte: number; oeste: number; leste: number };

const VIACEP = 'https://viacep.com.br/ws';
const IBGE = 'https://servicodados.ibge.gov.br/api';
const NOMINATIM = 'https://nominatim.openstreetmap.org';

// Identificação exigida pela política de uso do Nominatim.
const CABECALHOS_NOMINATIM = {
  'Accept-Language': 'pt-BR',
  'User-Agent': 'CidadePorCEP/1.0 (app mobile)',
};

// A política do Nominatim limita a cerca de 1 requisição por segundo.
const INTERVALO_NOMINATIM_MS = 1100;
let proximoSlotNominatim = 0;

/** Reserva o próximo horário livre para chamar o Nominatim, mesmo com chamadas em paralelo. */
async function aguardarSlotNominatim(): Promise<void> {
  const agora = Date.now();
  const inicio = Math.max(agora, proximoSlotNominatim);
  proximoSlotNominatim = inicio + INTERVALO_NOMINATIM_MS;
  const espera = inicio - agora;
  if (espera > 0) await new Promise((resolve) => setTimeout(resolve, espera));
}

/** GET no Nominatim respeitando o intervalo entre chamadas. */
async function getNominatim(url: string): Promise<unknown> {
  await aguardarSlotNominatim();
  return getJson(url, CABECALHOS_NOMINATIM);
}

/** ViaCEP. Retorna null quando o CEP não existe. */
export async function consultarCep(cep: string): Promise<EnderecoCep | null> {
  const dados = (await getJson(`${VIACEP}/${cep}/json/`)) as Record<string, string | boolean>;
  if (!dados || dados.erro) return null;
  return {
    cep: String(dados.cep ?? cep),
    logradouro: String(dados.logradouro ?? ''),
    bairro: String(dados.bairro ?? ''),
    localidade: String(dados.localidade ?? ''),
    uf: String(dados.uf ?? ''),
    ibge: String(dados.ibge ?? ''),
    ddd: String(dados.ddd ?? ''),
    regiao: String(dados.regiao ?? ''),
  };
}

/** IBGE: dados administrativos do município. */
export async function consultarMunicipio(ibgeId: number): Promise<MunicipioIbge> {
  return (await getJson(`${IBGE}/v1/localidades/municipios/${ibgeId}`)) as MunicipioIbge;
}

/** IBGE: quantidade de distritos. Retorna null se a consulta falhar. */
export async function consultarDistritos(ibgeId: number): Promise<number | null> {
  try {
    const lista = (await getJson(`${IBGE}/v1/localidades/municipios/${ibgeId}/distritos`)) as unknown[];
    return Array.isArray(lista) ? lista.length : null;
  } catch {
    return null;
  }
}

/** IBGE: lista de municípios de uma UF, usada para casar cidade digitada com código IBGE. */
export async function listarMunicipiosDaUf(uf: string): Promise<{ id: number; nome: string }[]> {
  const lista = (await getJson(`${IBGE}/v1/localidades/estados/${uf}/municipios`)) as { id: number; nome: string }[];
  return Array.isArray(lista) ? lista : [];
}

/**
 * IBGE: medida de um município (agregado, variável, último período disponível).
 * Retorna null se a consulta falhar ou não houver dado.
 */
export async function consultarMedida(agregado: number, variavel: number, ibgeId: number): Promise<Medida | null> {
  try {
    const localidade = encodeURIComponent(`N6[${ibgeId}]`);
    const resposta = await getJson(
      `${IBGE}/v3/agregados/${agregado}/periodos/-1/variaveis/${variavel}?localidades=${localidade}`,
    );
    return parseAgregado(resposta);
  } catch {
    return null;
  }
}

/** Nominatim: busca livre por endereço, restrita ao Brasil. */
export async function buscarEndereco(texto: string): Promise<Lugar[]> {
  const consulta = encodeURIComponent(texto);
  const resposta = await getNominatim(`${NOMINATIM}/search?format=json&addressdetails=1&limit=6&countrycodes=br&q=${consulta}`);
  return parseNominatimPlaces(resposta);
}

/** Nominatim: ponto central do texto (endereço ou cidade). Retorna null se não achar. */
export async function localizarTexto(texto: string): Promise<{ lat: number; lon: number } | null> {
  const consulta = encodeURIComponent(texto);
  const resposta = (await getNominatim(`${NOMINATIM}/search?format=json&limit=1&countrycodes=br&q=${consulta}`)) as { lat: string; lon: string }[];
  if (!Array.isArray(resposta) || resposta.length === 0) return null;
  const lat = Number(resposta[0].lat);
  const lon = Number(resposta[0].lon);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}

/**
 * Nominatim: contorno aproximado do município (caixa delimitadora).
 * Procura o resultado administrativo da cidade. Retorna null se não achar.
 */
export async function consultarLimitesCidade(nome: string, uf: string): Promise<Limites | null> {
  const consulta = encodeURIComponent(`${nome}, ${uf}, Brasil`);
  const resposta = (await getNominatim(`${NOMINATIM}/search?format=json&limit=5&countrycodes=br&q=${consulta}`)) as { class?: string; type?: string; boundingbox?: string[] }[];
  if (!Array.isArray(resposta)) return null;

  const alvo = resposta.find((r) => r.class === 'boundary' && r.type === 'administrative' && r.boundingbox);
  if (!alvo?.boundingbox) return null;

  const [sul, norte, oeste, leste] = alvo.boundingbox.map(Number);
  if (![sul, norte, oeste, leste].every(Number.isFinite)) return null;
  return { sul, norte, oeste, leste };
}
