<?php
declare(strict_types=1);

/*
 * Motor de precificação. Porta para PHP a lógica de src/calculator.mjs e src/shopee.mjs
 * do app Expo. Percentuais são informados em pontos (20 = 20%).
 * Premissas: contribuição não é lucro líquido; despesas fixas e pró-labore não entram aqui.
 */

function ler_numero($valor): float
{
    $texto = trim((string)$valor);
    if ($texto === '') {
        return 0.0;
    }
    if (!preg_match('/^\d+(?:[.,]\d+)?$/', $texto)) {
        throw new InvalidArgumentException('Use números positivos, sem separador de milhar.');
    }
    $n = (float)str_replace(',', '.', $texto);
    if (!is_finite($n) || $n > 1e9) {
        throw new InvalidArgumentException('Valor fora do limite.');
    }
    return $n;
}

/**
 * Calcula a contribuição de uma venda.
 * $v exige: price, discount, cost, packaging, shipping, fee, commission, tax, returns,
 *           ads, adsMode (fixed|percent|roas), target. Todos float, percentuais em pontos.
 */
function calcular(array $v): array
{
    foreach (['discount', 'commission', 'tax', 'returns', 'target'] as $k) {
        if ($v[$k] >= 100) {
            throw new InvalidArgumentException('Percentuais devem ser menores que 100%.');
        }
    }
    $modo = $v['adsMode'];
    if (!in_array($modo, ['fixed', 'percent', 'roas'], true)) {
        throw new InvalidArgumentException('Modo de Ads inválido.');
    }
    if ($modo === 'roas' && $v['ads'] <= 0) {
        throw new InvalidArgumentException('ROAS deve ser maior que zero.');
    }
    if ($modo === 'percent' && $v['ads'] >= 100) {
        throw new InvalidArgumentException('ACOS deve ser menor que 100%.');
    }

    $receita = $v['price'] * (1 - $v['discount'] / 100);
    if ($receita <= 0) {
        throw new InvalidArgumentException('Informe um preço de venda maior que zero.');
    }

    $adsPct = $modo === 'roas' ? 1 / $v['ads'] : ($modo === 'percent' ? $v['ads'] / 100 : 0.0);
    $adsFixo = $modo === 'fixed' ? $v['ads'] : 0.0;
    $taxa = ($v['commission'] + $v['tax'] + $v['returns']) / 100;
    $fixos = $v['cost'] + $v['packaging'] + $v['shipping'] + $v['fee'];

    $antesAds = $receita * (1 - $taxa) - $fixos;
    $custoAds = $adsFixo + $receita * $adsPct;
    $contribuicao = $antesAds - $custoAds;
    $denominador = 1 - $taxa - $adsPct;

    $precoPara = function (float $d) use ($fixos, $adsFixo, $v): ?float {
        if ($d <= 0) {
            return null;
        }
        return ceil((($fixos + $adsFixo) / $d / (1 - $v['discount'] / 100) - 1e-9) * 100) / 100;
    };

    return [
        'receita' => $receita,
        'contribuicao' => $contribuicao,
        'margem' => $contribuicao / $receita * 100,
        'margem_antes_ads' => $antesAds / $receita * 100,
        'antes_ads' => $antesAds,
        'custo_ads' => $custoAds,
        'custo_comissao' => $receita * $v['commission'] / 100,
        'custo_imposto' => $receita * $v['tax'] / 100,
        'custo_devolucao' => $receita * $v['returns'] / 100,
        'fixos' => $fixos,
        'equilibrio' => $precoPara($denominador),
        'sugerido' => $precoPara($denominador - $v['target'] / 100),
        'acos' => $custoAds / $receita * 100,
        'roas' => $custoAds > 0 ? $receita / $custoAds : null,
        'max_ads' => max(0.0, $antesAds),
    ];
}

/** Faixa da tabela que contém o preço efetivo (após desconto). Limite inferior incluso, superior excluso. */
function faixa_da_tabela(array $faixas, float $receita): array
{
    foreach ($faixas as $f) {
        if ($receita >= (float)$f['faixa_min'] && ($f['faixa_max'] === null || $receita < (float)$f['faixa_max'])) {
            return $f;
        }
    }
    throw new RuntimeException('Nenhuma faixa da tabela cobre este preço.');
}

/**
 * Menor preço anunciado que atinge a margem pedida (fração, ex.: 0.20), testando cada faixa.
 * Valida após o arredondamento para centavos, porque a comissão muda nos limites das faixas.
 */
function preco_minimo(array $faixas, array $b, float $margem, float $campanhaPct): ?float
{
    $q = 1 - $b['discount'] / 100;
    if ($q <= 0) {
        throw new InvalidArgumentException('O desconto deve ser menor que 100%.');
    }
    $imposto = $b['tax'] / 100;
    $devolucao = $b['returns'] / 100;
    $cp = $b['campaign'] ? $campanhaPct : 0.0;
    $adsPct = $b['adsMode'] === 'roas' ? 1 / $b['ads'] : ($b['adsMode'] === 'percent' ? $b['ads'] / 100 : 0.0);
    $adsFixo = $b['adsMode'] === 'fixed' ? $b['ads'] : 0.0;
    $baseCusto = $b['cost'] + $b['packaging'] + $b['shipping'] + $adsFixo;

    $candidatos = [];
    foreach ($faixas as $f) {
        $min = (float)$f['faixa_min'];
        $max = $f['faixa_max'] === null ? null : (float)$f['faixa_max'];
        $comissao = (float)$f['comissao_pct'];
        $taxaFixa = (float)$f['taxa_fixa'];
        $taxaPct = (float)$f['taxa_pct_preco'];

        $den = 1 - ($comissao + $cp) / 100 - $taxaPct / 100 - $imposto - $devolucao - $adsPct - $margem;
        if ($den <= 0) {
            continue;
        }
        $bruto = max($min, ($baseCusto + $taxaFixa) / $den) / $q;
        $cents = max(1, (int)ceil($bruto * 100 - 1e-7));

        for ($passo = 0; $passo < 3; $passo++, $cents++) {
            $cand = $cents / 100;
            $rec = $cand * $q;
            if ($rec < $min || ($max !== null && $rec >= $max) || $cand > 1e9) {
                continue;
            }
            $check = calcular([
                'price' => $cand, 'discount' => $b['discount'], 'cost' => $b['cost'],
                'packaging' => $b['packaging'], 'shipping' => $b['shipping'],
                'fee' => $taxaFixa + $taxaPct / 100 * $rec,
                'commission' => $comissao + $cp, 'tax' => $b['tax'], 'returns' => $b['returns'],
                'ads' => $b['ads'], 'adsMode' => $b['adsMode'], 'target' => 0.0,
            ]);
            if ($check['margem'] + 1e-9 >= $margem * 100) {
                $candidatos[] = $cand;
                break;
            }
        }
    }
    return $candidatos ? min($candidatos) : null;
}

/**
 * Análise completa de um anúncio em uma conta.
 * $conta: linha de contas. $faixas: linhas de regras_taxas da tabela da conta, ordenadas por faixa_min.
 * $entrada: price, discount, cost, packaging, shipping, ads, adsMode, campaign (bool), target (%, opcional).
 */
function analisar(array $conta, array $faixas, array $entrada): array
{
    if (!$faixas) {
        throw new RuntimeException('Tabela de taxas sem faixas cadastradas para esta conta.');
    }
    $preco = ler_numero($entrada['price'] ?? 0);
    $desconto = ler_numero($entrada['discount'] ?? 0);
    $q = 1 - $desconto / 100;
    if ($preco <= 0) {
        throw new InvalidArgumentException('Informe um preço maior que zero.');
    }
    if ($q <= 0) {
        throw new InvalidArgumentException('O desconto deve ser menor que 100%.');
    }
    $rec = $preco * $q;
    $faixa = faixa_da_tabela($faixas, $rec);
    $campanha = !empty($entrada['campaign']);
    $cp = $campanha ? (float)$conta['campanha_pct'] : 0.0;
    $taxaFixa = (float)$faixa['taxa_fixa'] + (float)$faixa['taxa_pct_preco'] / 100 * $rec;

    $meta = isset($entrada['target']) && $entrada['target'] !== ''
        ? ler_numero($entrada['target'])
        : (float)$conta['margem_minima_pct'];

    $base = [
        'price' => $preco, 'discount' => $desconto,
        'cost' => ler_numero($entrada['cost'] ?? 0),
        'packaging' => ler_numero($entrada['packaging'] ?? 0),
        'shipping' => ler_numero($entrada['shipping'] ?? 0),
        'tax' => (float)$conta['imposto_pct'], 'returns' => (float)$conta['devolucao_pct'],
        'ads' => ler_numero($entrada['ads'] ?? 0), 'adsMode' => $entrada['adsMode'] ?? 'fixed',
        'campaign' => $campanha,
    ];

    $r = calcular(array_merge($base, [
        'fee' => $taxaFixa, 'commission' => (float)$faixa['comissao_pct'] + $cp,
        'target' => $meta,
    ]));

    $equilibrio = preco_minimo($faixas, $base, 0.0, (float)$conta['campanha_pct']);
    $sugerido = preco_minimo($faixas, $base, $meta / 100, (float)$conta['campanha_pct']);

    return array_merge($r, [
        'faixa' => $faixa,
        'comissao_pct' => (float)$faixa['comissao_pct'] + $cp,
        'taxa_fixa' => $taxaFixa,
        'campanha_custo' => $rec * $cp / 100,
        'meta' => $meta,
        'equilibrio' => $equilibrio,
        'sugerido' => $sugerido,
        'status' => $r['margem'] + 1e-9 >= $meta ? 'ok' : 'abaixo',
    ]);
}
