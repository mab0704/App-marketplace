/** Minúsculas, sem acentos e com espaços simples. Usado para comparar nomes de cidades. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Formato brasileiro: 442635 vira "442.635". */
export function formatInteger(value: number): string {
  const sign = value < 0 ? '-' : '';
  const digits = Math.round(Math.abs(value)).toString();
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Formato brasileiro com casas decimais: 1376.9 vira "1.376,9". */
export function formatDecimal(value: number, digits = 1): string {
  const [integer, fraction] = Math.abs(value).toFixed(digits).split('.');
  const sign = value < 0 ? '-' : '';
  return sign + formatInteger(Number(integer)) + (fraction ? `,${fraction}` : '');
}
