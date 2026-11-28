<?php
declare(strict_types=1);

// Acesso ao banco. Todas as consultas usam parâmetros preparados.

function produtos_listar(string $busca = ''): array
{
    $sql = 'SELECT p.id, p.sku, p.nome, p.categoria, p.custo, p.ativo,
                   (SELECT COUNT(*) FROM variacoes v WHERE v.produto_id = p.id) AS variacoes
            FROM produtos p';
    $p = [];
    if ($busca !== '') {
        $sql .= ' WHERE p.sku LIKE ? OR p.nome LIKE ? OR p.categoria LIKE ?';
        $like = '%' . $busca . '%';
        $p = [$like, $like, $like];
    }
    return q($sql . ' ORDER BY p.sku LIMIT 300', $p);
}

function produto(int $id): ?array
{
    return q1('SELECT * FROM produtos WHERE id = ?', [$id]);
}

function produto_variacoes(int $produtoId): array
{
    return q('SELECT * FROM variacoes WHERE produto_id = ? ORDER BY sku', [$produtoId]);
}

function produto_titulos(int $produtoId): array
{
    $saida = ['shopee' => '', 'mercado_livre' => ''];
    foreach (q('SELECT marketplace, titulo FROM titulos WHERE produto_id = ?', [$produtoId]) as $t) {
        $saida[$t['marketplace']] = $t['titulo'];
    }
    return $saida;
}

/** Valores numéricos opcionais: vazio vira NULL. */
function numero_opcional($valor): ?float
{
    $texto = trim((string)$valor);
    return $texto === '' ? null : ler_numero($texto);
}

function produto_salvar(array $d, ?int $id): int
{
    $sku = strtoupper(trim((string)($d['sku'] ?? '')));
    $nome = trim((string)($d['nome'] ?? ''));
    if ($sku === '' || strlen($sku) > 60) {
        throw new InvalidArgumentException('Informe o SKU (até 60 caracteres).');
    }
    if ($nome === '') {
        throw new InvalidArgumentException('Informe o nome do produto.');
    }
    $duplicado = q1('SELECT id FROM produtos WHERE sku = ?', [$sku]);
    if ($duplicado && (int)$duplicado['id'] !== (int)$id) {
        throw new InvalidArgumentException('Já existe um produto com este SKU.');
    }

    $campos = [
        'sku' => $sku,
        'nome' => $nome,
        'categoria' => trim((string)($d['categoria'] ?? '')) ?: null,
        'custo' => ler_numero($d['custo'] ?? 0),
        'embalagem' => ler_numero($d['embalagem'] ?? 0),
        'frete' => ler_numero($d['frete'] ?? 0),
        'peso_g' => numero_opcional($d['peso_g'] ?? '') === null ? null : (int)numero_opcional($d['peso_g']),
        'comprimento_cm' => numero_opcional($d['comprimento_cm'] ?? ''),
        'largura_cm' => numero_opcional($d['largura_cm'] ?? ''),
        'altura_cm' => numero_opcional($d['altura_cm'] ?? ''),
        'observacoes' => trim((string)($d['observacoes'] ?? '')) ?: null,
        'ativo' => empty($d['ativo']) && $id ? 0 : 1,
    ];

    if ($id) {
        $sets = implode(', ', array_map(fn($c) => "$c = ?", array_keys($campos)));
        exec_sql("UPDATE produtos SET $sets WHERE id = ?", array_values($campos) + [$id]);
    } else {
        $colunas = implode(', ', array_keys($campos));
        $marcas = implode(', ', array_fill(0, count($campos), '?'));
        exec_sql("INSERT INTO produtos ($colunas) VALUES ($marcas)", array_values($campos));
        $id = (int)db()->lastInsertId();
    }

    // Títulos por marketplace
    foreach (['shopee', 'mercado_livre'] as $mp) {
        $titulo = trim((string)($d['titulo_' . $mp] ?? ''));
        if ($titulo === '') {
            exec_sql('DELETE FROM titulos WHERE produto_id = ? AND marketplace = ?', [$id, $mp]);
            continue;
        }
        if (mb_strlen($titulo) > 200) {
            throw new InvalidArgumentException('Título acima de 200 caracteres.');
        }
        exec_sql('INSERT INTO titulos (produto_id, marketplace, titulo) VALUES (?, ?, ?)
                  ON DUPLICATE KEY UPDATE titulo = VALUES(titulo)', [$id, $mp, $titulo]);
    }

    variacoes_salvar($id, is_array($d['variacoes'] ?? null) ? $d['variacoes'] : []);
    return $id;
}

function variacoes_salvar(int $produtoId, array $linhas): void
{
    $manter = [];
    foreach ($linhas as $l) {
        if (!empty($l['remover'])) {
            continue;
        }
        $sku = strtoupper(trim((string)($l['sku'] ?? '')));
        $nome = trim((string)($l['nome'] ?? ''));
        if ($sku === '' && $nome === '') {
            continue;
        }
        if ($sku === '' || $nome === '') {
            throw new InvalidArgumentException('Cada variação precisa de SKU e nome.');
        }
        $dados = [
            'sku' => $sku, 'nome' => $nome,
            'custo' => numero_opcional($l['custo'] ?? ''),
            'embalagem' => numero_opcional($l['embalagem'] ?? ''),
            'frete' => numero_opcional($l['frete'] ?? ''),
        ];
        $existente = q1('SELECT id, produto_id FROM variacoes WHERE sku = ?', [$sku]);
        if ($existente && (int)$existente['produto_id'] !== $produtoId) {
            throw new InvalidArgumentException("O SKU $sku já é usado em outro produto.");
        }
        $idLinha = (int)($l['id'] ?? 0);
        if ($idLinha > 0 && $existente && (int)$existente['id'] === $idLinha) {
            exec_sql('UPDATE variacoes SET sku=?, nome=?, custo=?, embalagem=?, frete=? WHERE id=? AND produto_id=?',
                array_values($dados) + [$idLinha, $produtoId]);
            $manter[] = $idLinha;
        } elseif (!$existente) {
            exec_sql('INSERT INTO variacoes (produto_id, sku, nome, custo, embalagem, frete) VALUES (?,?,?,?,?,?)',
                array_merge([$produtoId], array_values($dados)));
            $manter[] = (int)db()->lastInsertId();
        } else {
            throw new InvalidArgumentException("O SKU $sku já existe. Use outro código.");
        }
    }
    // Variações removidas no formulário saem do cadastro.
    $existentes = array_column(produto_variacoes($produtoId), 'id');
    foreach ($existentes as $vid) {
        if (!in_array((int)$vid, $manter, true)) {
            exec_sql('DELETE FROM variacoes WHERE id = ? AND produto_id = ?', [(int)$vid, $produtoId]);
        }
    }
}

function produto_excluir(int $id): void
{
    exec_sql('DELETE FROM produtos WHERE id = ?', [$id]);
}

function contas_listar(): array
{
    return q('SELECT * FROM contas ORDER BY ativo DESC, nome');
}

function conta(int $id): ?array
{
    return q1('SELECT * FROM contas WHERE id = ?', [$id]);
}

function conta_salvar(array $d, ?int $id): int
{
    $nome = trim((string)($d['nome'] ?? ''));
    $mp = (string)($d['marketplace'] ?? '');
    $tabela = trim((string)($d['tabela'] ?? ''));
    if ($nome === '' || !in_array($mp, ['shopee', 'mercado_livre'], true) || $tabela === '') {
        throw new InvalidArgumentException('Informe nome, marketplace e a tabela de taxas.');
    }
    $campos = [
        'nome' => $nome, 'marketplace' => $mp, 'tabela' => $tabela,
        'imposto_pct' => ler_numero($d['imposto_pct'] ?? 0),
        'devolucao_pct' => ler_numero($d['devolucao_pct'] ?? 0),
        'campanha_pct' => ler_numero($d['campanha_pct'] ?? 0),
        'margem_minima_pct' => ler_numero($d['margem_minima_pct'] ?? 20),
        'ativo' => empty($d['ativo']) ? 0 : 1,
    ];
    if ($campos['imposto_pct'] + $campos['devolucao_pct'] >= 100 || $campos['margem_minima_pct'] >= 100) {
        throw new InvalidArgumentException('Percentuais devem ser menores que 100%.');
    }
    if ($id) {
        $sets = implode(', ', array_map(fn($c) => "$c = ?", array_keys($campos)));
        exec_sql("UPDATE contas SET $sets WHERE id = ?", array_values($campos) + [$id]);
        return $id;
    }
    $colunas = implode(', ', array_keys($campos));
    $marcas = implode(', ', array_fill(0, count($campos), '?'));
    exec_sql("INSERT INTO contas ($colunas) VALUES ($marcas)", array_values($campos));
    return (int)db()->lastInsertId();
}

function faixas(string $tabela): array
{
    return q('SELECT * FROM regras_taxas WHERE tabela = ? ORDER BY faixa_min', [$tabela]);
}

function tabelas_existentes(): array
{
    return array_column(q('SELECT DISTINCT tabela FROM regras_taxas ORDER BY tabela'), 'tabela');
}

function faixa_salvar(array $d, ?int $id): void
{
    $tabela = trim((string)($d['tabela'] ?? ''));
    if ($tabela === '') {
        throw new InvalidArgumentException('Informe o nome da tabela.');
    }
    $max = numero_opcional($d['faixa_max'] ?? '');
    $campos = [
        'tabela' => $tabela,
        'faixa_min' => ler_numero($d['faixa_min'] ?? 0),
        'faixa_max' => $max,
        'comissao_pct' => ler_numero($d['comissao_pct'] ?? 0),
        'taxa_fixa' => ler_numero($d['taxa_fixa'] ?? 0),
        'taxa_pct_preco' => ler_numero($d['taxa_pct_preco'] ?? 0),
        'frete_comprador_ate' => numero_opcional($d['frete_comprador_ate'] ?? ''),
        'pix_pct' => numero_opcional($d['pix_pct'] ?? ''),
        'conferido_em' => trim((string)($d['conferido_em'] ?? '')) ?: null,
        'fonte' => trim((string)($d['fonte'] ?? '')) ?: null,
    ];
    if ($max !== null && $max <= $campos['faixa_min']) {
        throw new InvalidArgumentException('O limite superior precisa ser maior que o inferior.');
    }
    if ($campos['comissao_pct'] >= 100 || $campos['taxa_pct_preco'] >= 100) {
        throw new InvalidArgumentException('Percentuais devem ser menores que 100%.');
    }
    if ($id) {
        $sets = implode(', ', array_map(fn($c) => "$c = ?", array_keys($campos)));
        exec_sql("UPDATE regras_taxas SET $sets WHERE id = ?", array_values($campos) + [$id]);
    } else {
        $colunas = implode(', ', array_keys($campos));
        $marcas = implode(', ', array_fill(0, count($campos), '?'));
        exec_sql("INSERT INTO regras_taxas ($colunas) VALUES ($marcas)", array_values($campos));
    }
}

function faixa_excluir(int $id): void
{
    exec_sql('DELETE FROM regras_taxas WHERE id = ?', [$id]);
}

function simulacao_salvar(int $contaId, int $produtoId, ?int $variacaoId, array $r, float $preco): void
{
    exec_sql('INSERT INTO simulacoes (conta_id, produto_id, variacao_id, preco, margem_pct, equilibrio, sugerido, meta_pct)
              VALUES (?,?,?,?,?,?,?,?)', [
        $contaId, $produtoId, $variacaoId, $preco, round($r['margem'], 2),
        $r['equilibrio'], $r['sugerido'], $r['meta'],
    ]);
}

/** Estatísticas do preço sugerido por produto e conta, a partir das simulações salvas. */
function estatisticas(): array
{
    return q('SELECT p.sku, p.nome, c.nome AS conta, COUNT(*) AS simulacoes,
                     MIN(s.sugerido) AS sugerido_min, AVG(s.sugerido) AS sugerido_media, MAX(s.sugerido) AS sugerido_max,
                     AVG(s.margem_pct) AS margem_media, MIN(s.margem_pct) AS margem_min,
                     SUBSTRING_INDEX(GROUP_CONCAT(s.sugerido ORDER BY s.criado_em DESC), \',\', 1) AS ultimo_sugerido
              FROM simulacoes s
              JOIN produtos p ON p.id = s.produto_id
              JOIN contas c ON c.id = s.conta_id
              GROUP BY p.id, c.id, p.sku, p.nome, c.nome
              ORDER BY p.sku, c.nome');
}
