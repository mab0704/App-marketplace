import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { buildMapHtml, type Limites } from '../lib/mapHtml';
import { cores, raio } from '../theme/tema';

type Props = {
  cidade: string;
  limites: Limites | null;
  ponto: { lat: number; lon: number; rotulo: string } | null;
  altura?: number;
};

/** Mapa nativo (iOS e Android) em WebView com OpenStreetMap, sem chave de API. */
export function CityMap({ cidade, limites, ponto, altura = 260 }: Props) {
  const html = buildMapHtml({ cidade, limites, ponto });
  return (
    <View style={[styles.quadro, { height: altura }]}>
      <WebView
        originWhitelist={['*']}
        source={{ html }}
        style={styles.mapa}
        scrollEnabled={false}
        javaScriptEnabled
        domStorageEnabled
        accessibilityLabel={`Mapa de ${cidade}`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  quadro: {
    borderRadius: raio.md,
    overflow: 'hidden',
    backgroundColor: cores.primariaClara,
  },
  mapa: { flex: 1, backgroundColor: 'transparent' },
});
