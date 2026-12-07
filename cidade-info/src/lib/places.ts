/** Um resultado de busca por endereço, já reduzido ao que o app usa. */
export type Lugar = {
  id: string;
  rotulo: string;
  lat: number;
  lon: number;
  logradouro?: string;
  numero?: string;
  bairro?: string;
  cidade: string;
  uf: string;
  cep?: string;
};

type NominatimItem = {
  place_id: number | string;
  lat: string;
  lon: string;
  display_name?: string;
  address?: Record<string, string | undefined>;
};

/**
 * Converte a resposta do Nominatim (OpenStreetMap) em lugares brasileiros.
 * Descarta resultados sem cidade ou sem sigla de estado.
 */
export function parseNominatimPlaces(resposta: unknown): Lugar[] {
  if (!Array.isArray(resposta)) return [];

  const lugares: Lugar[] = [];
  for (const item of resposta as NominatimItem[]) {
    const endereco = item.address ?? {};
    const cidade = endereco.city ?? endereco.town ?? endereco.village ?? endereco.municipality;
    const uf = siglaDoEstado(endereco['ISO3166-2-lvl4']);
    const lat = Number(item.lat);
    const lon = Number(item.lon);
    if (!cidade || !uf || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;

    const logradouro = endereco.road;
    const numero = endereco.house_number;
    const bairro = endereco.suburb ?? endereco.neighbourhood;
    const partes = [
      logradouro && (numero ? `${logradouro}, ${numero}` : logradouro),
      bairro,
      `${cidade} (${uf})`,
    ].filter(Boolean);

    const rotulo = partes.join(' · ');
    // O OpenStreetMap costuma devolver a mesma cidade mais de uma vez.
    if (lugares.some((l) => l.rotulo === rotulo)) continue;

    lugares.push({
      id: String(item.place_id),
      rotulo,
      lat,
      lon,
      logradouro,
      numero,
      bairro,
      cidade,
      uf,
      cep: endereco.postcode,
    });
  }
  return lugares;
}

/** "BR-SP" vira "SP". Qualquer outro código retorna undefined. */
export function siglaDoEstado(iso?: string): string | undefined {
  const match = iso?.match(/^BR-([A-Z]{2})$/);
  return match ? match[1] : undefined;
}
