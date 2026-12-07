# Cidade por CEP

App para iOS e Android (React Native + Expo) em que o usuário informa um CEP ou um endereço e recebe os dados da cidade: população, área, densidade, distritos, região administrativa, código IBGE e DDD, além do endereço no mapa.

Projeto separado da calculadora que está na raiz do repositório. Não compartilha código nem configuração com ela.

## Telas

- **Busca**: aba "Buscar por CEP" (máscara 00000-000) e aba "Buscar por endereço" (lista de resultados para escolher).
- **Cidade**: cabeçalho com a cidade, endereço e CEP, mapa com o ponto do endereço e o contorno do município, indicadores e dados administrativos.

## Fontes de dados

| Dado | Fonte | Chave de API |
| --- | --- | --- |
| Endereço a partir do CEP | ViaCEP (`viacep.com.br`) | Não |
| Dados do município, distritos, população, área | IBGE, API de localidades e agregados v3 | Não |
| Busca de endereço, ponto no mapa, contorno da cidade | Nominatim, OpenStreetMap | Não |
| Mapa | Tiles do OpenStreetMap, com Leaflet embutido | Não |

Indicadores usados do IBGE:

- População estimada: agregado 6579, variável 9324 (último período publicado).
- População no Censo 2022: agregado 9514, variável 93.
- Área territorial: agregado 1301, variável 615.

A densidade é a população estimada dividida pela área, então é uma estimativa.

## Executar

Requer Node.js 22.13 ou superior (exigido pelo Expo SDK 58) e npm.

```sh
npm install
npm run typecheck
npm test
npm start
```

Use o app Expo Go ou um development build. Para abrir na web: `npm run web`.

## Gerar instaladores

Com conta Expo configurada pelo proprietário:

```sh
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform ios --profile production
```

Antes de publicar, troque `ios.bundleIdentifier` e `android.package` em `app.json` pelos identificadores definitivos.

## Limites conhecidos

- **Busca por endereço depende do OpenStreetMap.** Ruas de cidades pequenas podem não existir na base. Nesse caso, o app sugere a busca por CEP, que usa o ViaCEP e costuma ser mais precisa.
- **Nominatim.** A política de uso pede no máximo 1 requisição por segundo e identificação do cliente. O app já espaça as chamadas. Para tráfego alto, troque por um provedor de geocodificação pago com chave.
- **Tiles do OpenStreetMap.** O servidor público não é indicado para tráfego intenso. Com muitos usuários, use um provedor de tiles próprio ou pago.
- **Endereço vindo do OpenStreetMap** pode ter bairro ou nome de rua diferente do oficial. Os Correios e o ViaCEP são a referência para o endereço do CEP.
- **Estimativas** do IBGE mudam a cada ano. O app indica o período de cada dado.

## Validação feita

- `npm run typecheck` e `npm run lint` sem erros.
- `npm test`: 14 testes de funções puras (CEP, formatação, leitura de dados do IBGE, resultados do Nominatim, HTML do mapa).
- Exportação dos bundles Android (Hermes), iOS e web com `expo export` sem erros.
- Fluxos testados no navegador com dados reais: CEP de São Paulo, CEP de Porto Ferreira (SP), busca de endereço em São Paulo, CEP inexistente.

Não foram feitos builds nativos nem testes em aparelhos reais. Antes de publicar, teste em iOS e Android: teclado, rotação, mapa dentro do WebView e comportamento sem internet.
