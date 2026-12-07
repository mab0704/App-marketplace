import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cores, espaco, raio, sombra } from '../theme/tema';

export function Cartao({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <View style={estilos.cartao}>
      {titulo ? <Text style={estilos.tituloCartao}>{titulo}</Text> : null}
      {children}
    </View>
  );
}

export function Indicador({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <View style={estilos.indicador} accessibilityLabel={`${rotulo}: ${valor}`}>
      <Text style={estilos.indicadorRotulo}>{rotulo}</Text>
      <Text style={estilos.indicadorValor} numberOfLines={1} adjustsFontSizeToFit>
        {valor}
      </Text>
      {detalhe ? <Text style={estilos.indicadorDetalhe}>{detalhe}</Text> : null}
    </View>
  );
}

export function LinhaInfo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={estilos.linha}>
      <Text style={estilos.linhaRotulo}>{rotulo}</Text>
      <Text style={estilos.linhaValor}>{valor}</Text>
    </View>
  );
}

export function Selo({ texto }: { texto: string }) {
  return (
    <View style={estilos.selo}>
      <Text style={estilos.seloTexto}>{texto}</Text>
    </View>
  );
}

export function Botao({
  texto,
  onPress,
  secundario = false,
  desabilitado = false,
}: {
  texto: string;
  onPress: () => void;
  secundario?: boolean;
  desabilitado?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: desabilitado }}
      disabled={desabilitado}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.botao,
        secundario ? estilos.botaoSecundario : estilos.botaoPrimario,
        desabilitado && estilos.botaoDesabilitado,
        pressed && !desabilitado && { opacity: 0.85 },
      ]}
    >
      <Text
        style={[
          estilos.botaoTexto,
          secundario && { color: cores.primaria },
          desabilitado && { color: cores.textoSuave },
        ]}
      >
        {texto}
      </Text>
    </Pressable>
  );
}

export function Aviso({ texto, tipo = 'aviso' }: { texto: string; tipo?: 'aviso' | 'erro' }) {
  const erro = tipo === 'erro';
  return (
    <View style={[estilos.aviso, { backgroundColor: erro ? cores.erroFundo : cores.avisoFundo }]}>
      <Text style={[estilos.avisoTexto, { color: erro ? cores.erro : cores.aviso }]}>{texto}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  cartao: {
    backgroundColor: cores.superficie,
    borderRadius: raio.lg,
    padding: espaco.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
    ...sombra,
  },
  tituloCartao: {
    fontSize: 13,
    fontWeight: '700',
    color: cores.textoSuave,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: espaco.md,
  },
  indicador: {
    flex: 1,
    backgroundColor: cores.superficie,
    borderRadius: raio.md,
    padding: espaco.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
    minHeight: 96,
    justifyContent: 'space-between',
  },
  indicadorRotulo: { fontSize: 12, color: cores.textoSuave, fontWeight: '600' },
  indicadorValor: { fontSize: 22, fontWeight: '800', color: cores.primaria, marginTop: espaco.xs },
  indicadorDetalhe: { fontSize: 11, color: cores.textoSuave, marginTop: 2 },
  linha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: espaco.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: cores.borda,
    gap: espaco.md,
  },
  linhaRotulo: { fontSize: 14, color: cores.textoSuave, flexShrink: 0 },
  linhaValor: { fontSize: 14, color: cores.texto, fontWeight: '600', textAlign: 'right', flexShrink: 1 },
  selo: {
    backgroundColor: cores.primariaClara,
    borderRadius: raio.pill,
    paddingHorizontal: espaco.md,
    paddingVertical: 5,
  },
  seloTexto: { color: cores.primaria, fontSize: 12, fontWeight: '700' },
  botao: {
    borderRadius: raio.md,
    paddingVertical: 14,
    paddingHorizontal: espaco.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoPrimario: { backgroundColor: cores.primaria },
  botaoSecundario: {
    backgroundColor: cores.primariaClara,
  },
  botaoDesabilitado: { backgroundColor: cores.borda },
  botaoTexto: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  aviso: { borderRadius: raio.md, padding: espaco.md },
  avisoTexto: { fontSize: 13, lineHeight: 18 },
});
