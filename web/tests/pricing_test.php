<?php
// Executar: php web/tests/pricing_test.php
declare(strict_types=1);
require __DIR__ . '/../app/Pricing.php';

$falhas = 0;
function afirma(bool $ok, string $nome): void {
    global $falhas;
    echo ($ok ? 'OK   ' : 'FALHA ') . $nome . PHP_EOL;
    if (!$ok) { $falhas++; }
}

$base = ['price'=>100.0,'discount'=>0.0,'cost'=>30.0,'packaging'=>2.0,'shipping'=>5.0,'fee'=>4.0,
         'commission'=>20.0,'tax'=>6.0,'returns'=>2.0,'ads'=>10.0,'adsMode'=>'fixed','target'=>15.0];

$r = calcular($base);
afirma(abs($r['contribuicao'] - 21) < 1e-9 && abs($r['margem'] - 21) < 1e-9, 'contribuição 21 e margem 21% no exemplo base');

$r = calcular(array_merge($base, ['adsMode'=>'roas','ads'=>15.0]));
afirma(abs($r['acos'] - 100/15) < 1e-9, 'ROAS 15 corresponde a ACOS de 6,67%');

foreach (['fixed','percent','roas'] as $modo) {
    $entrada = array_merge($base, ['discount'=>10.0,'adsMode'=>$modo,'ads'=>$modo==='roas'?15.0:10.0]);
    $r = calcular($entrada);
    $ok1 = $r['sugerido'] !== null && calcular(array_merge($entrada, ['price'=>$r['sugerido']]))['margem'] >= 15 - 1e-8;
    $ok2 = $r['equilibrio'] !== null && calcular(array_merge($entrada, ['price'=>$r['equilibrio']]))['contribuicao'] >= -1e-8;
    afirma($ok1 && $ok2, "preço sugerido e equilíbrio válidos com desconto, modo $modo");
}

$r = calcular(array_merge($base, ['commission'=>80.0,'target'=>20.0]));
afirma($r['sugerido'] === null, 'sem preço quando a soma percentual inviabiliza a meta');

$rejeitados = ['abc','-2','Infinity'];
$todosRejeitados = true;
foreach ($rejeitados as $p) {
    try { ler_numero($p); $todosRejeitados = false; } catch (InvalidArgumentException $e) {}
}
afirma($todosRejeitados && ler_numero('29,90') === 29.9, 'entrada inválida rejeitada e vírgula aceita');

// Faixas Shopee CNPJ (mesma tabela do app Expo). Conta sem imposto, devolução nem campanha.
$faixasShopee = [
  ['faixa_min'=>0,'faixa_max'=>9,'comissao_pct'=>20,'taxa_fixa'=>0,'taxa_pct_preco'=>50],
  ['faixa_min'=>9,'faixa_max'=>80,'comissao_pct'=>20,'taxa_fixa'=>4.5,'taxa_pct_preco'=>0],
  ['faixa_min'=>80,'faixa_max'=>100,'comissao_pct'=>14,'taxa_fixa'=>16,'taxa_pct_preco'=>0],
  ['faixa_min'=>100,'faixa_max'=>200,'comissao_pct'=>14,'taxa_fixa'=>20,'taxa_pct_preco'=>0],
  ['faixa_min'=>200,'faixa_max'=>500,'comissao_pct'=>14,'taxa_fixa'=>26,'taxa_pct_preco'=>0],
  ['faixa_min'=>500,'faixa_max'=>null,'comissao_pct'=>14,'taxa_fixa'=>26,'taxa_pct_preco'=>0],
];
$conta = ['imposto_pct'=>0,'devolucao_pct'=>0,'campanha_pct'=>2.5,'margem_minima_pct'=>20];
$a = analisar($conta, $faixasShopee, ['price'=>'120','cost'=>'30','packaging'=>'2','shipping'=>'5','adsMode'=>'fixed','ads'=>'0']);
echo json_encode(['margem'=>round($a['margem'],4),'sugerido'=>$a['sugerido'],'equilibrio'=>$a['equilibrio'],'comissao'=>$a['comissao_pct'],'taxa_fixa'=>$a['taxa_fixa']]) . PHP_EOL;
afirma($a['sugerido'] !== null && $a['sugerido'] >= $a['equilibrio'], 'análise Shopee gera sugerido acima do equilíbrio');

echo $falhas === 0 ? "\nTodos os testes passaram.\n" : "\n$falhas teste(s) falharam.\n";
exit($falhas === 0 ? 0 : 1);
