/** Aceita "01001000", "01001-000" ou texto com espaços. Retorna 8 dígitos ou null. */
export function normalizeCep(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  return digits.length === 8 ? digits : null;
}

/** Máscara 00000-000 para exibição e para o campo de entrada. */
export function formatCep(cep: string): string {
  const digits = cep.replace(/\D/g, '').slice(0, 8);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}
