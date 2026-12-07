import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Aviso, Botao, Cartao } from '../components/Interface';
import { formatCep, normalizeCep } from '../lib/cep';
import type { Lugar } from '../lib/places';
import { ErroBusca } from '../services/http';
import { buscarEndereco } from '../services/fontes';
import { cores, espaco, raio, sombra } from '../theme/tema';

type Modo = 'cep' | 'endereco';

export default function Busca() {
  const [modo, setModo] = useState<Modo>('cep');
  const [cep, setCep] = useState('');
  const [endereco, setEndereco] = useState('');
  const [lugares, setLugares] = useState<Lugar[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const cepValido = normalizeCep(cep) !== null;

  function abrirCidadePorCep() {
    const valor = normalizeCep(cep);
    if (!valor) {
      setErro('Digite um CEP com 8 números.');
      return;
    }
    setErro(null);
    router.push({ pathname: '/resultado', params: { cep: valor } });
  }

  async function procurarEndereco() {
    const texto = endereco.trim();
    if (texto.length < 6) {
      setErro('Digite pelo menos rua e cidade, por exemplo: Rua Carlos Gomes, Porto Ferreira SP.');
      return;
    }
    setErro(null);
    setBuscando(true);
    setLugares(null);
    try {
      const resultados = await buscarEndereco(texto);
      setLugares(resultados);
    } catch (falha) {
      setErro(falha instanceof ErroBusca ? falha.message : 'Não foi possível buscar o endereço agora.');
    } finally {
      setBuscando(false);
    }
  }

  function abrirLugar(lugar: Lugar) {
    router.push({ pathname: '/resultado', params: { lugar: JSON.stringify(lugar) } });
  }

  return (
    <SafeAreaView style={estilos.tela} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
          <View style={estilos.cabecalho}>
            <Text style={estilos.marca}>CIDADE POR CEP</Text>
            <Text style={estilos.titulo}>Conheça a cidade de qualquer endereço</Text>
            <Text style={estilos.subtitulo}>
              Digite um CEP ou um endereço e veja dados do município, a população e a localização no mapa.
            </Text>
          </View>

          <View style={estilos.segmentos} accessibilityRole="tablist">
            {(['cep', 'endereco'] as const).map((item) => {
              const ativo = modo === item;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: ativo }}
                  onPress={() => {
                    setModo(item);
                    setErro(null);
                  }}
                  style={[estilos.segmento, ativo && estilos.segmentoAtivo]}
                >
                  <Text style={[estilos.segmentoTexto, ativo && estilos.segmentoTextoAtivo]}>
                    {item === 'cep' ? 'Buscar por CEP' : 'Buscar por endereço'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {modo === 'cep' ? (
            <Cartao>
              <Text style={estilos.rotulo}>CEP</Text>
              <TextInput
                value={cep}
                onChangeText={(texto) => {
                  setCep(formatCep(texto));
                  setErro(null);
                }}
                onSubmitEditing={abrirCidadePorCep}
                placeholder="00000-000"
                placeholderTextColor={cores.textoSuave}
                keyboardType="number-pad"
                returnKeyType="search"
                maxLength={9}
                style={estilos.campo}
                accessibilityLabel="Digite o CEP"
              />
              <Text style={estilos.dica}>Digite os 8 números do CEP. Exemplo: 01001-000 (Praça da Sé, São Paulo).</Text>
              <View style={{ height: espaco.lg }} />
              <Botao texto="Ver cidade" onPress={abrirCidadePorCep} desabilitado={!cepValido} />
            </Cartao>
          ) : (
            <Cartao>
              <Text style={estilos.rotulo}>Endereço</Text>
              <TextInput
                value={endereco}
                onChangeText={(texto) => {
                  setEndereco(texto);
                  setErro(null);
                }}
                onSubmitEditing={procurarEndereco}
                placeholder="Rua, número, bairro e cidade"
                placeholderTextColor={cores.textoSuave}
                returnKeyType="search"
                style={estilos.campo}
                accessibilityLabel="Digite o endereço"
              />
              <Text style={estilos.dica}>Quanto mais completo, melhor. Ex.: Rua Carlos Gomes 100, Porto Ferreira SP.</Text>
              <View style={{ height: espaco.lg }} />
              <Botao texto="Buscar endereço" onPress={procurarEndereco} desabilitado={buscando} />
            </Cartao>
          )}

          {erro ? (
            <View style={{ marginTop: espaco.lg }}>
              <Aviso texto={erro} tipo="erro" />
            </View>
          ) : null}

          {modo === 'endereco' && buscando ? (
            <View style={estilos.carregando}>
              <ActivityIndicator color={cores.primaria} />
              <Text style={estilos.carregandoTexto}>Procurando endereços no Brasil</Text>
            </View>
          ) : null}

          {modo === 'endereco' && lugares && !buscando ? (
            <View style={{ marginTop: espaco.lg, gap: espaco.md }}>
              {lugares.length === 0 ? (
                <Aviso texto="Nenhum endereço encontrado. Tente incluir a cidade com o estado. Se a rua for de cidade pequena, a busca por CEP costuma ser mais precisa." />
              ) : (
                <>
                  <Text style={estilos.rotulo}>Escolha o endereço</Text>
                  {lugares.map((lugar) => (
                    <Pressable
                      key={lugar.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Ver cidade de ${lugar.rotulo}`}
                      onPress={() => abrirLugar(lugar)}
                      style={({ pressed }) => [estilos.resultado, pressed && { opacity: 0.85 }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={estilos.resultadoTitulo}>{lugar.logradouro ?? lugar.cidade}</Text>
                        <Text style={estilos.resultadoDetalhe}>{lugar.rotulo}</Text>
                      </View>
                      <Text style={estilos.seta}>›</Text>
                    </Pressable>
                  ))}
                </>
              )}
            </View>
          ) : null}

          <Text style={estilos.rodape}>
            Dados de CEP: ViaCEP. Dados do município: IBGE. Endereços e mapa: OpenStreetMap.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: espaco.xl, gap: espaco.lg, paddingBottom: 40 },
  cabecalho: { gap: espaco.sm, paddingTop: espaco.md },
  marca: { color: cores.destaque, fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  titulo: { color: cores.texto, fontSize: 30, fontWeight: '800', lineHeight: 36 },
  subtitulo: { color: cores.textoSuave, fontSize: 15, lineHeight: 22 },
  segmentos: {
    flexDirection: 'row',
    backgroundColor: cores.borda,
    borderRadius: raio.md,
    padding: 4,
  },
  segmento: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  segmentoAtivo: { backgroundColor: cores.superficie, ...sombra },
  segmentoTexto: { color: cores.textoSuave, fontWeight: '600', fontSize: 14 },
  segmentoTextoAtivo: { color: cores.primaria, fontWeight: '700' },
  rotulo: { color: cores.textoSuave, fontSize: 13, fontWeight: '700', marginBottom: espaco.sm },
  campo: {
    backgroundColor: cores.fundo,
    borderRadius: raio.md,
    borderWidth: 1,
    borderColor: cores.borda,
    paddingHorizontal: espaco.lg,
    paddingVertical: 14,
    fontSize: 18,
    color: cores.texto,
  },
  dica: { color: cores.textoSuave, fontSize: 12, lineHeight: 17, marginTop: espaco.sm },
  carregando: { alignItems: 'center', gap: espaco.sm, paddingTop: espaco.xl },
  carregandoTexto: { color: cores.textoSuave, fontSize: 14 },
  resultado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.md,
    backgroundColor: cores.superficie,
    borderRadius: raio.lg,
    padding: espaco.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
    ...sombra,
  },
  resultadoTitulo: { color: cores.texto, fontSize: 16, fontWeight: '700' },
  resultadoDetalhe: { color: cores.textoSuave, fontSize: 13, marginTop: 2 },
  seta: { color: cores.primaria, fontSize: 26, fontWeight: '300' },
  rodape: { color: cores.textoSuave, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: espaco.md },
});
