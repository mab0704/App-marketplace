export type Medida = {
  valor: number;
  periodo: string;
};

type AgregadoResposta = {
  resultados?: {
    series?: { serie?: Record<string, string | null> }[];
  }[];
}[];

/**
 * Lê a última medida de uma consulta à API de agregados do IBGE (v3).
 * Retorna null quando o IBGE não tem dado para o município ("-", "...", vazio).
 */
export function parseAgregado(resposta: unknown): Medida | null {
  if (!Array.isArray(resposta)) return null;
  const serie = (resposta as AgregadoResposta)[0]?.resultados?.[0]?.series?.[0]?.serie;
  if (!serie) return null;

  const entradas = Object.entries(serie);
  if (entradas.length === 0) return null;

  const [periodo, bruto] = entradas[entradas.length - 1];
  if (bruto === null || bruto.trim() === '') return null;

  const valor = Number(bruto);
  if (!Number.isFinite(valor)) return null;
  return { valor, periodo };
}

/** Encontra o id do município pelo nome, ignorando acentos e maiúsculas. */
export function findMunicipioId(
  municipios: { id: number; nome: string }[],
  nome: string,
): number | null {
  const alvo = normalizeForMatch(nome);
  const encontrado = municipios.find((m) => normalizeForMatch(m.nome) === alvo);
  return encontrado ? encontrado.id : null;
}

function normalizeForMatch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
