import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Aviso, Botao, Cartao, Indicador, LinhaInfo, Selo } from '../components/Interface';
import { CityMap } from '../components/CityMap';
import { formatDecimal, formatInteger } from '../lib/text';
import type { Lugar } from '../lib/places';
import { ErroBusca } from '../services/http';
import { relatorioPorCep, relatorioPorLugar, type Relatorio } from '../services/relatorio';
import { cores, espaco, raio } from '../theme/tema';

type Estado =
  | { status: 'carregando' }
  | { status: 'erro'; mensagem: string }
  | { status: 'pronto'; relatorio: Relatorio };

export default function Resultado() {
  const parametros = useLocalSearchParams<{ cep?: string; lugar?: string }>();
  const [estado, setEstado] = useState<Estado>({ status: 'carregando' });

  useEffect(() => {
    let ativo = true;

    async function carregar(): Promise<Relatorio> {
      if (parametros.lugar) {
        return relatorioPorLugar(JSON.parse(parametros.lugar) as Lugar);
      }
      return relatorioPorCep(parametros.cep ?? '');
    }

    carregar()
      .then((relatorio) => ativo && setEstado({ status: 'pronto', relatorio }))
      .catch((falha) => {
        if (!ativo) return;
        setEstado({
          status: 'erro',
          mensagem: falha instanceof ErroBusca ? falha.message : 'Não foi possível carregar os dados agora.',
        });
      });

    return () => {
      ativo = false;
    };
  }, [parametros.cep, parametros.lugar]);

  if (estado.status === 'carregando') {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={cores.primaria} />
        <Text style={estilos.carregandoTexto}>Reunindo dados do município</Text>
      </View>
    );
  }

  if (estado.status === 'erro') {
    return (
      <View style={[estilos.centro, { padding: espaco.xl, gap: espaco.lg }]}>
        <Aviso texto={estado.mensagem} tipo="erro" />
        <Botao texto="Nova busca" onPress={() => router.back()} />
      </View>
    );
  }

  const { relatorio } = estado;
  const { cidade, endereco, ponto, limites, avisos } = relatorio;
  const populacao = cidade.populacaoEstimada;
  const area = cidade.area;

  function abrirNoMapa() {
    if (!ponto) return;
    const { lat, lon } = ponto;
    Linking.openURL(`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`);
  }

  return (
    <ScrollView contentContainerStyle={estilos.conteudo}>
      <View style={estilos.heroi}>
        <View style={estilos.heroiTopo}>
          <Text style={estilos.heroiSigla}>{cidade.uf}</Text>
          {cidade.regiao ? <Text style={estilos.heroiRegiao}>Região {cidade.regiao}</Text> : null}
        </View>
        <Text style={estilos.heroiNome}>{cidade.nome}</Text>
        {cidade.estado ? <Text style={estilos.heroiEstado}>Estado de {cidade.estado}</Text> : null}
      </View>

      <Cartao titulo="Endereço">
        <Text style={estilos.enderecoLinha}>{endereco.linha}</Text>
        {endereco.cep ? (
          <View style={{ marginTop: espaco.md, flexDirection: 'row' }}>
            <Selo texto={`CEP ${endereco.cep}`} />
          </View>
        ) : null}
        {ponto ? (
          <View style={{ marginTop: espaco.lg }}>
            <Botao texto="Abrir no mapa" secundario onPress={abrirNoMapa} />
          </View>
        ) : null}
      </Cartao>

      <Cartao titulo="Localização">
        <CityMap cidade={cidade.nome} limites={limites} ponto={ponto} />
        <Text style={estilos.legenda}>
          {ponto ? 'Ponto do endereço e contorno aproximado do município.' : 'Contorno aproximado do município.'}
        </Text>
      </Cartao>

      <View style={estilos.grade}>
        <Indicador
          rotulo="População estimada"
          valor={populacao ? formatInteger(populacao.valor) : 'Sem dado'}
          detalhe={populacao ? `Habitantes, IBGE ${populacao.periodo}` : undefined}
        />
        <Indicador
          rotulo="Área territorial"
          valor={area ? `${formatDecimal(area.valor, 1)} km²` : 'Sem dado'}
          detalhe={area ? 'IBGE' : undefined}
        />
      </View>
      <View style={estilos.grade}>
        <Indicador
          rotulo="Densidade"
          valor={cidade.densidade ? `${formatDecimal(cidade.densidade, 1)} hab/km²` : 'Sem dado'}
          detalhe="População estimada dividida pela área"
        />
        <Indicador
          rotulo="Distritos"
          valor={cidade.distritos !== null ? formatInteger(cidade.distritos) : 'Sem dado'}
          detalhe="Incluindo a sede"
        />
      </View>

      <Cartao titulo="Dados do município">
        <LinhaInfo rotulo="Código IBGE" valor={String(cidade.ibgeId)} />
        {cidade.populacaoCenso2022 ? (
          <LinhaInfo rotulo="População no Censo 2022" valor={`${formatInteger(cidade.populacaoCenso2022.valor)} pessoas`} />
        ) : null}
        {cidade.ddd ? <LinhaInfo rotulo="DDD" valor={cidade.ddd} /> : null}
        {cidade.estado ? <LinhaInfo rotulo="Estado" valor={cidade.estado} /> : null}
        {cidade.mesorregiao ? <LinhaInfo rotulo="Mesorregião" valor={cidade.mesorregiao} /> : null}
        {cidade.microrregiao ? <LinhaInfo rotulo="Microrregião" valor={cidade.microrregiao} /> : null}
        {cidade.regiaoImediata ? <LinhaInfo rotulo="Região imediata" valor={cidade.regiaoImediata} /> : null}
        {cidade.regiaoIntermediaria ? (
          <LinhaInfo rotulo="Região intermediária" valor={cidade.regiaoIntermediaria} />
        ) : null}
      </Cartao>

      {avisos.map((aviso) => (
        <Aviso key={aviso} texto={aviso} />
      ))}

      <Text style={estilos.rodape}>
        Fontes: ViaCEP (endereços), IBGE (município e estatísticas), OpenStreetMap (mapa). Estimativas mudam a cada
        ano. Confira no site do IBGE antes de decisões importantes.
      </Text>

      <Botao texto="Nova busca" secundario onPress={() => router.back()} />
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: espaco.lg, gap: espaco.lg, paddingBottom: 48 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.fundo, gap: espaco.md },
  carregandoTexto: { color: cores.textoSuave, fontSize: 15 },
  heroi: {
    backgroundColor: cores.primaria,
    borderRadius: raio.lg,
    padding: espaco.xl,
    gap: espaco.sm,
  },
  heroiTopo: { flexDirection: 'row', alignItems: 'center', gap: espaco.sm },
  heroiSigla: {
    color: cores.primaria,
    backgroundColor: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
    paddingHorizontal: espaco.sm,
    paddingVertical: 3,
    borderRadius: raio.pill,
    overflow: 'hidden',
  },
  heroiRegiao: { color: '#F3E4DC', fontSize: 13, fontWeight: '600' },
  heroiNome: { color: '#FFFFFF', fontSize: 34, fontWeight: '800', lineHeight: 40, marginTop: espaco.sm },
  heroiEstado: { color: '#F3E4DC', fontSize: 15 },
  enderecoLinha: { color: cores.texto, fontSize: 17, fontWeight: '600', lineHeight: 24 },
  legenda: { color: cores.textoSuave, fontSize: 12, marginTop: espaco.md, lineHeight: 17 },
  grade: { flexDirection: 'row', gap: espaco.md },
  rodape: { color: cores.textoSuave, fontSize: 12, lineHeight: 17, textAlign: 'center' },
});
