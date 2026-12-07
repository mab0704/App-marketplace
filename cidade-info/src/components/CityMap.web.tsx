import { createElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { buildMapHtml, type Limites } from '../lib/mapHtml';
import { cores, raio } from '../theme/tema';

type Props = {
  cidade: string;
  limites: Limites | null;
  ponto: { lat: number; lon: number; rotulo: string } | null;
  altura?: number;
};

/** Versão web: o mesmo mapa dentro de um iframe. */
export function CityMap({ cidade, limites, ponto, altura = 260 }: Props) {
  const html = buildMapHtml({ cidade, limites, ponto });
  return (
    <View style={[styles.quadro, { height: altura }]}>
      {createElement('iframe', {
        title: `Mapa de ${cidade}`,
        srcDoc: html,
        style: { border: 0, width: '100%', height: '100%' },
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  quadro: {
    borderRadius: raio.md,
    overflow: 'hidden',
    backgroundColor: cores.primariaClara,
  },
});
