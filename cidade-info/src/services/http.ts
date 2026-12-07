const TEMPO_LIMITE_MS = 15000;

/** Erro com mensagem já pronta para o usuário. */
export class ErroBusca extends Error {}

/** GET com tempo limite. Lança ErroBusca com texto amigável em caso de falha de rede ou HTTP. */
export async function getJson(url: string, headers?: Record<string, string>): Promise<unknown> {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  try {
    const resposta = await fetch(url, {
      headers: { Accept: 'application/json', ...headers },
      signal: controle.signal,
    });
    if (!resposta.ok) {
      throw new ErroBusca(`Serviço indisponível no momento (código ${resposta.status}).`);
    }
    return await resposta.json();
  } catch (erro) {
    if (erro instanceof ErroBusca) throw erro;
    if (erro instanceof Error && erro.name === 'AbortError') {
      throw new ErroBusca('A consulta demorou demais. Verifique sua conexão e tente de novo.');
    }
    throw new ErroBusca('Não foi possível conectar. Verifique sua internet e tente de novo.');
  } finally {
    clearTimeout(timer);
  }
}
