import { LEAFLET_CSS, LEAFLET_JS } from './vendor/leaflet.ts';

export type Limites = { sul: number; norte: number; oeste: number; leste: number };

type Opcoes = {
  cidade: string;
  limites: Limites | null;
  ponto: { lat: number; lon: number; rotulo: string } | null;
};

/**
 * Página do mapa (Leaflet embutido + tiles do OpenStreetMap, sem chave de API).
 * Usada dentro de WebView no celular e de iframe na versão web.
 * Os dados entram como JSON seguro para não quebrar o script.
 */
export function buildMapHtml({ cidade, limites, ponto }: Opcoes): string {
  const dados = JSON.stringify({ cidade, limites, ponto }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<style>${LEAFLET_CSS}</style>
<style>
  html, body, #mapa { height: 100%; margin: 0; padding: 0; background: #F4EEE7; }
  .leaflet-control-attribution { font-size: 10px; }
</style>
</head>
<body>
<div id="mapa"></div>
<script>${LEAFLET_JS}</script>
<script>
  (function () {
    var dados = ${dados};
    var mapa = L.map('mapa', { zoomControl: false, attributionControl: false });
    L.control.attribution({ prefix: false, position: 'bottomright' }).addTo(mapa);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap'
    }).addTo(mapa);

    var area = null;
    if (dados.limites) {
      var l = dados.limites;
      var retangulo = L.rectangle([[l.sul, l.oeste], [l.norte, l.leste]], {
        color: '#B5573A', weight: 2, fillColor: '#B5573A', fillOpacity: 0.08
      }).addTo(mapa);
      retangulo.bindTooltip(dados.cidade);
      area = retangulo.getBounds();
    }

    if (dados.ponto) {
      var marcador = L.circleMarker([dados.ponto.lat, dados.ponto.lon], {
        radius: 9, color: '#FFFFFF', weight: 3, fillColor: '#8A3B24', fillOpacity: 1
      }).addTo(mapa);
      marcador.bindPopup(document.createTextNode(dados.ponto.rotulo));
      var pontoLimites = L.latLngBounds([dados.ponto.lat, dados.ponto.lon], [dados.ponto.lat, dados.ponto.lon]);
      area = area ? area.extend(pontoLimites) : pontoLimites;
      if (!dados.limites) { mapa.setView([dados.ponto.lat, dados.ponto.lon], 16); }
    }

    if (area && dados.limites) {
      mapa.fitBounds(area, { padding: [28, 28] });
    }
  })();
</script>
</body>
</html>`;
}
