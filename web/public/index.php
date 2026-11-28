<?php
declare(strict_types=1);

// Ponto de entrada único. No HostGator, app/ fica fora da pasta pública (ver web/README.md).
require __DIR__ . '/../app/bootstrap.php';
require __DIR__ . '/../app/Dados.php';

iniciar_sessao();
$rota = (string)($_GET['r'] ?? 'produtos');
$metodo = $_SERVER['REQUEST_METHOD'];

// ---------- Login ----------
if ($rota === 'login') {
    $erro = null;
    if ($metodo === 'POST') {
        exigir_csrf();
        $u = q1('SELECT * FROM usuarios WHERE email = ?', [trim((string)($_POST['email'] ?? ''))]);
        if ($u && password_verify((string)($_POST['senha'] ?? ''), $u['senha_hash'])) {
            session_regenerate_id(true);
            $_SESSION['usuario'] = ['id' => (int)$u['id'], 'nome' => $u['nome']];
            redirecionar('produtos');
        }
        $erro = 'E-mail ou senha incorretos.';
    }
    ob_start();
    ?>
    <h1>Entrar</h1>
    <div class="card" style="max-width:420px">
      <?php if ($erro): ?><div class="aviso"><?= h($erro) ?></div><?php endif; ?>
      <form method="post" action="<?= h(url('login')) ?>">
        <?= csrf_campo() ?>
        <label for="email">E-mail</label>
        <input id="email" name="email" type="email" required autocomplete="username">
        <label for="senha">Senha</label>
        <input id="senha" name="senha" type="password" required autocomplete="current-password">
        <p><button type="submit">Entrar</button></p>
      </form>
    </div>
    <?php
    layout('Entrar', ob_get_clean());
    exit;
}

if ($rota === 'sair') {
    $_SESSION = [];
    session_destroy();
    redirecionar('login');
}

exigir_login();

// ---------- Produtos ----------
if ($rota === 'produtos') {
    $busca = trim((string)($_GET['q'] ?? ''));
    $lista = produtos_listar($busca);
    ob_start();
    ?>
    <h1>Produtos</h1>
    <div class="card">
      <form method="get" action="index.php" class="grid" style="grid-template-columns:1fr auto">
        <input type="hidden" name="r" value="produtos">
        <input name="q" value="<?= h($busca) ?>" placeholder="Buscar por SKU, nome ou categoria">
        <button type="submit" class="secundario">Buscar</button>
      </form>
      <p><a class="botao" href="<?= h(url('produto_form')) ?>">+ Novo produto</a></p>
      <div class="tabela-wrap">
      <table>
        <tr><th>SKU</th><th>Produto</th><th>Variações</th><th>Custo</th><th></th></tr>
        <?php foreach ($lista as $p): ?>
        <tr>
          <td><?= h($p['sku']) ?></td>
          <td><?= h($p['nome']) ?><?= $p['ativo'] ? '' : ' <small>(inativo)</small>' ?></td>
          <td><?= (int)$p['variacoes'] ?></td>
          <td><?= reais($p['custo']) ?></td>
          <td><a href="<?= h(url('produto_form', ['id' => $p['id']])) ?>">Editar</a> ·
              <a href="<?= h(url('precificar', ['produto' => $p['id']])) ?>">Precificar</a></td>
        </tr>
        <?php endforeach; ?>
        <?php if (!$lista): ?><tr><td colspan="5">Nenhum produto encontrado.</td></tr><?php endif; ?>
      </table>
      </div>
    </div>
    <?php
    layout('Produtos', ob_get_clean());
    exit;
}

if ($rota === 'produto_form' || $rota === 'produto_salvar') {
    $id = (int)($_GET['id'] ?? $_POST['id'] ?? 0) ?: null;
    if ($rota === 'produto_salvar') {
        exigir_csrf();
        try {
            $novoId = produto_salvar($_POST, $id);
            flash('Produto salvo.');
            redirecionar('precificar', ['produto' => $novoId]);
        } catch (Throwable $e) {
            $erro = $e instanceof InvalidArgumentException ? $e->getMessage() : 'Não foi possível salvar. Tente de novo.';
            if (!$e instanceof InvalidArgumentException) {
                error_log('produto_salvar: ' . $e->getMessage());
            }
        }
    }
    $dados = $id ? (produto($id) ?: []) : [];
    if ($rota === 'produto_salvar' && isset($erro)) {
        $dados = $_POST;
        $dados['variacoes'] = $_POST['variacoes'] ?? [];
    }
    $titulos = $id ? produto_titulos($id) : [];
    $variacoes = $id ? produto_variacoes($id) : [];
    $linhas = $rota === 'produto_salvar' && isset($erro) ? ($_POST['variacoes'] ?? []) : $variacoes;
    $linhas = array_values(is_array($linhas) ? $linhas : []);
    for ($i = 0; $i < 3; $i++) { $linhas[] = []; } // linhas em branco para novas variações
    $v = fn(string $campo, $padrao = '') => h($dados[$campo] ?? $padrao);

    ob_start();
    ?>
    <h1><?= $id ? 'Editar produto' : 'Novo produto' ?></h1>
    <?php if (isset($erro)): ?><div class="aviso"><?= h($erro) ?></div><?php endif; ?>
    <form method="post" action="<?= h(url('produto_salvar', $id ? ['id' => $id] : [])) ?>">
      <?= csrf_campo() ?>
      <div class="card">
        <h2 style="margin-top:0">Dados do produto</h2>
        <div class="grid">
          <div><label>SKU</label><input name="sku" required maxlength="60" value="<?= $v('sku') ?>"></div>
          <div><label>Nome interno</label><input name="nome" required maxlength="200" value="<?= $v('nome') ?>"></div>
          <div><label>Categoria</label><input name="categoria" maxlength="120" value="<?= $v('categoria') ?>"></div>
        </div>
        <div class="grid">
          <div><label>Custo do produto (R$)</label><input name="custo" inputmode="decimal" value="<?= $v('custo', '0') ?>"></div>
          <div><label>Embalagem (R$)</label><input name="embalagem" inputmode="decimal" value="<?= $v('embalagem', '0') ?>"></div>
          <div><label>Frete do vendedor (R$)</label><input name="frete" inputmode="decimal" value="<?= $v('frete', '0') ?>"></div>
        </div>
        <div class="grid">
          <div><label>Peso (g)</label><input name="peso_g" inputmode="numeric" value="<?= $v('peso_g') ?>"></div>
          <div><label>Comprimento (cm)</label><input name="comprimento_cm" inputmode="decimal" value="<?= $v('comprimento_cm') ?>"></div>
          <div><label>Largura (cm)</label><input name="largura_cm" inputmode="decimal" value="<?= $v('largura_cm') ?>"></div>
          <div><label>Altura (cm)</label><input name="altura_cm" inputmode="decimal" value="<?= $v('altura_cm') ?>"></div>
        </div>
        <label>Observações</label>
        <textarea name="observacoes" rows="2"><?= $v('observacoes') ?></textarea>
        <?php if ($id): ?>
        <label><input type="checkbox" name="ativo" value="1" style="width:auto" <?= !empty($dados['ativo']) ? 'checked' : '' ?>> Produto ativo</label>
        <?php endif; ?>
      </div>

      <div class="card">
        <h2 style="margin-top:0">Títulos por marketplace</h2>
        <small>Cada marketplace tem regras próprias de título. Escreva um texto para cada um.</small>
        <label>Título Shopee</label>
        <input name="titulo_shopee" maxlength="200" value="<?= h($titulos['shopee'] ?? '') ?>">
        <label>Título Mercado Livre</label>
        <input name="titulo_mercado_livre" maxlength="200" value="<?= h($titulos['mercado_livre'] ?? '') ?>">
      </div>

      <div class="card">
        <h2 style="margin-top:0">Variações</h2>
        <small>SKU e nome são obrigatórios. Custo, embalagem e frete vazios herdam os valores do produto. Marque "remover" para excluir.</small>
        <div class="tabela-wrap">
        <table>
          <tr><th>SKU</th><th>Nome</th><th>Custo</th><th>Embalagem</th><th>Frete</th><th>Remover</th></tr>
          <?php foreach ($linhas as $i => $l): ?>
          <tr>
            <td><input type="hidden" name="variacoes[<?= $i ?>][id]" value="<?= h($l['id'] ?? '') ?>">
                <input name="variacoes[<?= $i ?>][sku]" maxlength="60" value="<?= h($l['sku'] ?? '') ?>"></td>
            <td><input name="variacoes[<?= $i ?>][nome]" maxlength="160" value="<?= h($l['nome'] ?? '') ?>"></td>
            <td><input name="variacoes[<?= $i ?>][custo]" inputmode="decimal" value="<?= h($l['custo'] ?? '') ?>"></td>
            <td><input name="variacoes[<?= $i ?>][embalagem]" inputmode="decimal" value="<?= h($l['embalagem'] ?? '') ?>"></td>
            <td><input name="variacoes[<?= $i ?>][frete]" inputmode="decimal" value="<?= h($l['frete'] ?? '') ?>"></td>
            <td><input type="checkbox" name="variacoes[<?= $i ?>][remover]" value="1" style="width:auto"></td>
          </tr>
          <?php endforeach; ?>
        </table>
        </div>
      </div>
      <button type="submit">Salvar produto</button>
      <?php if ($id): ?>
        <a class="botao secundario" href="<?= h(url('precificar', ['produto' => $id])) ?>">Precificar</a>
      <?php endif; ?>
    </form>
    <?php
    layout($id ? 'Editar produto' : 'Novo produto', ob_get_clean());
    exit;
}

// ---------- Precificação ----------
if ($rota === 'precificar') {
    $produtoId = (int)($_GET['produto'] ?? $_POST['produto'] ?? 0);
    $produto = produto($produtoId);
    if (!$produto) {
        flash('Produto não encontrado.');
        redirecionar('produtos');
    }
    $variacaoId = (int)($_GET['variacao'] ?? $_POST['variacao'] ?? 0);
    $variacao = null;
    foreach (produto_variacoes($produtoId) as $vr) {
        if ((int)$vr['id'] === $variacaoId) {
            $variacao = $vr;
        }
    }
    $contaId = (int)($_GET['conta'] ?? $_POST['conta'] ?? 0);
    $contas = array_values(array_filter(contas_listar(), fn($c) => (int)$c['ativo'] === 1));
    $conta = $contaId ? conta($contaId) : null;

    // Valores que vêm do cadastro: a variação herda do produto quando o campo está vazio.
    $herda = fn(string $campo) => $variacao && $variacao[$campo] !== null ? $variacao[$campo] : $produto[$campo];
    $padrao = [
        'cost' => $herda('custo'), 'packaging' => $herda('embalagem'), 'shipping' => $herda('frete'),
        'adsMode' => 'fixed', 'ads' => '0', 'discount' => '0', 'price' => '', 'campaign' => '',
        'target' => $conta ? $conta['margem_minima_pct'] : '20',
    ];
    $entrada = $padrao;
    foreach (array_keys($padrao) as $k) {
        if ($metodo === 'POST' && array_key_exists($k, $_POST)) {
            $entrada[$k] = $_POST[$k];
        }
    }
    $entrada['campaign'] = $metodo === 'POST' ? (!empty($_POST['campaign']) ? '1' : '') : '';
    $resultado = null;
    $erro = null;

    if ($metodo === 'POST' && $conta) {
        exigir_csrf();
        try {
            $resultado = analisar($conta, faixas($conta['tabela']), $entrada);
            if (($_POST['acao'] ?? '') === 'salvar') {
                simulacao_salvar((int)$conta['id'], $produtoId, $variacao['id'] ?? null, $resultado,
                    ler_numero($entrada['price']));
                flash('Simulação salva no histórico.');
                redirecionar('precificar', ['produto' => $produtoId, 'conta' => $conta['id'], 'variacao' => $variacaoId ?: null]);
            }
        } catch (Throwable $e) {
            $erro = $e instanceof RuntimeException || $e instanceof InvalidArgumentException
                ? $e->getMessage() : 'Não foi possível calcular. Confira os dados.';
            if (!($e instanceof RuntimeException || $e instanceof InvalidArgumentException)) {
                error_log('precificar: ' . $e->getMessage());
            }
        }
    }

    $titulo = $variacao ? $produto['nome'] . ' · ' . $variacao['nome'] : $produto['nome'];
    ob_start();
    ?>
    <h1>Precificar</h1>
    <p><strong><?= h($produto['sku']) ?></strong> · <?= h($titulo) ?></p>
    <?php if (!$contas): ?>
      <div class="aviso">Cadastre uma conta em <a href="<?= h(url('contas')) ?>">Contas e taxas</a> antes de calcular.</div>
    <?php endif; ?>

    <div class="card">
      <form method="post" action="<?= h(url('precificar')) ?>">
        <?= csrf_campo() ?>
        <input type="hidden" name="produto" value="<?= $produtoId ?>">
        <input type="hidden" name="variacao" value="<?= $variacaoId ?>">
        <label>Conta de venda</label>
        <select name="conta" required>
          <option value="">Escolha a conta</option>
          <?php foreach ($contas as $c): ?>
          <option value="<?= (int)$c['id'] ?>" <?= $conta && (int)$conta['id'] === (int)$c['id'] ? 'selected' : '' ?>>
            <?= h($c['nome']) ?> (<?= $c['marketplace'] === 'shopee' ? 'Shopee' : 'Mercado Livre' ?>)
          </option>
          <?php endforeach; ?>
        </select>
        <div class="grid">
          <div><label>Preço anunciado (R$)</label><input name="price" inputmode="decimal" required value="<?= h($entrada['price']) ?>"></div>
          <div><label>Desconto do vendedor (%)</label><input name="discount" inputmode="decimal" value="<?= h($entrada['discount']) ?>"></div>
          <div><label>Meta de margem (%)</label><input name="target" inputmode="decimal" value="<?= h($entrada['target']) ?>"></div>
        </div>
        <div class="grid">
          <div><label>Custo do produto (R$)</label><input name="cost" inputmode="decimal" value="<?= h($entrada['cost']) ?>"></div>
          <div><label>Embalagem (R$)</label><input name="packaging" inputmode="decimal" value="<?= h($entrada['packaging']) ?>"></div>
          <div><label>Frete do vendedor (R$)</label><input name="shipping" inputmode="decimal" value="<?= h($entrada['shipping']) ?>"></div>
        </div>
        <div class="grid">
          <div><label>Modo de Ads</label>
            <select name="adsMode">
              <?php foreach (['fixed' => 'Valor por venda (R$)', 'percent' => 'ACOS (%)', 'roas' => 'ROAS'] as $k => $txt): ?>
              <option value="<?= $k ?>" <?= $entrada['adsMode'] === $k ? 'selected' : '' ?>><?= $txt ?></option>
              <?php endforeach; ?>
            </select></div>
          <div><label>Valor de Ads</label><input name="ads" inputmode="decimal" value="<?= h($entrada['ads']) ?>"></div>
          <div><label style="margin-top:2rem"><input type="checkbox" name="campaign" value="1" style="width:auto" <?= $entrada['campaign'] ? 'checked' : '' ?>> Campanha de destaque ativa</label></div>
        </div>
        <p>
          <button type="submit" name="acao" value="calcular" <?= !$contas ? 'disabled' : '' ?>>Calcular</button>
          <button type="submit" name="acao" value="salvar" class="secundario" <?= !$contas ? 'disabled' : '' ?>>Calcular e salvar no histórico</button>
        </p>
      </form>
    </div>

    <?php if ($erro): ?><div class="aviso"><?= h($erro) ?></div><?php endif; ?>

    <?php if ($resultado): ?>
    <?php $r = $resultado; $ok = $r['status'] === 'ok'; ?>
    <div class="card resultado">
      <h2 style="margin-top:0">Resultado</h2>
      <p class="<?= $ok ? 'ok' : 'abaixo' ?>">
        <?= $ok ? 'Este preço atinge a meta de margem.' : 'Este preço fica abaixo da meta de margem.' ?>
      </p>
      <div class="grid">
        <dl><dt>Margem após Ads</dt><dd class="<?= $ok ? 'ok' : 'abaixo' ?>"><?= pct($r['margem']) ?></dd></dl>
        <dl><dt>Contribuição após Ads</dt><dd><?= reais($r['contribuicao']) ?></dd></dl>
        <dl><dt>Margem antes de Ads</dt><dd><?= pct($r['margem_antes_ads']) ?></dd></dl>
        <dl><dt>Preço de equilíbrio</dt><dd><?= reais($r['equilibrio']) ?></dd></dl>
        <dl><dt>Preço sugerido para meta de <?= pct($r['meta']) ?></dt><dd><?= reais($r['sugerido']) ?></dd></dl>
        <dl><dt>ACOS / ROAS</dt><dd><?= $r['custo_ads'] > 0 ? pct($r['acos']) . ' / ' . number_format((float)$r['roas'], 2, ',', '.') : '—' ?></dd></dl>
      </div>
      <h2>Composição</h2>
      <table>
        <tr><td>Receita após desconto</td><td><?= reais($r['receita']) ?></td></tr>
        <tr><td>Comissão (<?= pct($r['comissao_pct']) ?>)</td><td>− <?= reais($r['custo_comissao']) ?></td></tr>
        <tr><td>Taxa fixa por item</td><td>− <?= reais($r['taxa_fixa']) ?></td></tr>
        <?php if ($r['campanha_custo'] > 0): ?><tr><td>Campanha de destaque</td><td>− <?= reais($r['campanha_custo']) ?></td></tr><?php endif; ?>
        <tr><td>Imposto (<?= pct($conta['imposto_pct']) ?>)</td><td>− <?= reais($r['custo_imposto']) ?></td></tr>
        <tr><td>Provisão devolução (<?= pct($conta['devolucao_pct']) ?>)</td><td>− <?= reais($r['custo_devolucao']) ?></td></tr>
        <tr><td>Produto, embalagem e frete</td><td>− <?= reais($r['fixos'] - (float)$r['taxa_fixa']) ?></td></tr>
        <tr><td>Ads</td><td>− <?= reais($r['custo_ads']) ?></td></tr>
        <tr><td><strong>Contribuição</strong></td><td><strong><?= reais($r['contribuicao']) ?></strong></td></tr>
      </table>
      <h2>Recomendação</h2>
      <ul>
        <?php if ($r['sugerido'] !== null && !$ok): ?>
          <li>Para atingir <?= pct($r['meta']) ?>, o menor preço anunciado nesta conta é <strong><?= reais($r['sugerido']) ?></strong>.</li>
        <?php elseif ($ok): ?>
          <li>O menor preço que atinge a meta é <strong><?= reais($r['sugerido']) ?></strong>. Seu preço atual está <?= reais(ler_numero($entrada['price']) - (float)$r['sugerido']) ?> acima desse piso.</li>
        <?php else: ?>
          <li>Não há preço que atinja a meta com estes custos e taxas. Revise custo, embalagem, frete ou Ads.</li>
        <?php endif; ?>
        <?php if ($r['max_ads'] > 0): ?>
          <li>Ads máximo por venda, sem contar ROAS ou ACOS, antes de a contribuição zerar: <?= reais($r['max_ads']) ?>.</li>
        <?php endif; ?>
        <li>Faixa usada: <?= reais($r['faixa']['faixa_min']) ?> a <?= $r['faixa']['faixa_max'] === null ? 'sem limite' : reais($r['faixa']['faixa_max']) ?>. Tabela conferida em <?= h($r['faixa']['conferido_em'] ?? 'data não informada') ?>.</li>
      </ul>
      <p><small>Contribuição não é lucro líquido: despesas fixas e pró-labore não foram descontados. Confira as taxas no painel do vendedor.</small></p>
    </div>
    <?php endif; ?>
    <?php
    layout('Precificar', ob_get_clean());
    exit;
}

// ---------- Contas e regras de taxa ----------
if ($rota === 'contas' || $rota === 'conta_salvar') {
    $erro = null;
    if ($rota === 'conta_salvar' && $metodo === 'POST') {
        exigir_csrf();
        try {
            conta_salvar($_POST, (int)($_POST['id'] ?? 0) ?: null);
            flash('Conta salva.');
            redirecionar('contas');
        } catch (InvalidArgumentException $e) {
            $erro = $e->getMessage();
        }
    }
    $editar = (int)($_GET['id'] ?? 0);
    $c = $editar ? (conta($editar) ?: []) : ['margem_minima_pct' => 20, 'campanha_pct' => 2.5, 'ativo' => 1, 'marketplace' => 'shopee', 'tabela' => 'shopee_cnpj'];
    ob_start();
    ?>
    <h1>Contas e taxas</h1>
    <?php if ($erro): ?><div class="aviso"><?= h($erro) ?></div><?php endif; ?>
    <div class="card">
      <table>
        <tr><th>Conta</th><th>Marketplace</th><th>Tabela</th><th>Imposto</th><th>Margem mínima</th><th></th></tr>
        <?php foreach (contas_listar() as $cc): ?>
        <tr>
          <td><?= h($cc['nome']) ?><?= $cc['ativo'] ? '' : ' <small>(inativa)</small>' ?></td>
          <td><?= $cc['marketplace'] === 'shopee' ? 'Shopee' : 'Mercado Livre' ?></td>
          <td><?= h($cc['tabela']) ?></td>
          <td><?= pct($cc['imposto_pct']) ?></td>
          <td><?= pct($cc['margem_minima_pct']) ?></td>
          <td><a href="<?= h(url('contas', ['id' => $cc['id']])) ?>">Editar</a> ·
              <a href="<?= h(url('regras', ['tabela' => $cc['tabela']])) ?>">Faixas de taxa</a></td>
        </tr>
        <?php endforeach; ?>
      </table>
    </div>
    <div class="card">
      <h2 style="margin-top:0"><?= $editar ? 'Editar conta' : 'Nova conta' ?></h2>
      <form method="post" action="<?= h(url('conta_salvar')) ?>">
        <?= csrf_campo() ?>
        <input type="hidden" name="id" value="<?= $editar ?>">
        <div class="grid">
          <div><label>Nome</label><input name="nome" required value="<?= h($c['nome'] ?? '') ?>" placeholder="Ex.: Bem Chic Decor Shopee CNPJ"></div>
          <div><label>Marketplace</label>
            <select name="marketplace">
              <option value="shopee" <?= ($c['marketplace'] ?? '') === 'shopee' ? 'selected' : '' ?>>Shopee</option>
              <option value="mercado_livre" <?= ($c['marketplace'] ?? '') === 'mercado_livre' ? 'selected' : '' ?>>Mercado Livre</option>
            </select></div>
          <div><label>Tabela de taxas (código)</label><input name="tabela" required value="<?= h($c['tabela'] ?? '') ?>" placeholder="Ex.: shopee_cnpj ou ml_nome"></div>
        </div>
        <div class="grid">
          <div><label>Imposto sobre a venda (%)</label><input name="imposto_pct" inputmode="decimal" value="<?= h($c['imposto_pct'] ?? '0') ?>"></div>
          <div><label>Provisão para devoluções (%)</label><input name="devolucao_pct" inputmode="decimal" value="<?= h($c['devolucao_pct'] ?? '0') ?>"></div>
          <div><label>Campanha de destaque (%)</label><input name="campanha_pct" inputmode="decimal" value="<?= h($c['campanha_pct'] ?? '0') ?>"></div>
          <div><label>Margem mínima (%)</label><input name="margem_minima_pct" inputmode="decimal" value="<?= h($c['margem_minima_pct'] ?? '20') ?>"></div>
        </div>
        <label><input type="checkbox" name="ativo" value="1" style="width:auto" <?= !empty($c['ativo']) ? 'checked' : '' ?>> Conta ativa</label>
        <p><small>Imposto e devolução são percentuais sobre a receita após desconto. Confirme o regime tributário de cada CNPJ com seu contador.</small></p>
        <p><button type="submit">Salvar conta</button></p>
      </form>
    </div>
    <?php
    layout('Contas e taxas', ob_get_clean());
    exit;
}

// ---------- Faixas de taxa ----------
if ($rota === 'regras' || $rota === 'regra_salvar' || $rota === 'regra_excluir') {
    $tabela = trim((string)($_GET['tabela'] ?? $_POST['tabela'] ?? ''));
    $erro = null;
    if ($metodo === 'POST') {
        exigir_csrf();
        try {
            if ($rota === 'regra_excluir') {
                faixa_excluir((int)$_POST['id']);
                flash('Faixa removida.');
            } else {
                faixa_salvar($_POST, (int)($_POST['id'] ?? 0) ?: null);
                flash('Faixa salva.');
            }
            redirecionar('regras', ['tabela' => $_POST['tabela']]);
        } catch (InvalidArgumentException $e) {
            $erro = $e->getMessage();
        }
    }
    $linhas = $tabela !== '' ? faixas($tabela) : [];
    ob_start();
    ?>
    <h1>Faixas de taxa<?= $tabela ? ': ' . h($tabela) : '' ?></h1>
    <p><a href="<?= h(url('contas')) ?>">← Voltar às contas</a></p>
    <?php if ($erro): ?><div class="aviso"><?= h($erro) ?></div><?php endif; ?>
    <div class="card">
      <form method="get" action="index.php" class="grid" style="grid-template-columns:1fr auto">
        <input type="hidden" name="r" value="regras">
        <input name="tabela" value="<?= h($tabela) ?>" placeholder="Código da tabela, ex.: shopee_cnpj">
        <button type="submit" class="secundario">Abrir</button>
      </form>
      <?php if ($tabela): ?>
      <div class="tabela-wrap">
      <table>
        <tr><th>Faixa (R$)</th><th>Comissão</th><th>Taxa fixa</th><th>Taxa % do preço</th><th>Conferido em</th><th></th></tr>
        <?php foreach ($linhas as $f): ?>
        <tr>
          <td><?= reais($f['faixa_min']) ?> a <?= $f['faixa_max'] === null ? 'sem limite' : reais($f['faixa_max']) ?></td>
          <td><?= pct($f['comissao_pct']) ?></td>
          <td><?= reais($f['taxa_fixa']) ?></td>
          <td><?= pct($f['taxa_pct_preco']) ?></td>
          <td><?= h($f['conferido_em'] ?? '—') ?></td>
          <td>
            <form method="post" action="<?= h(url('regra_excluir')) ?>" onsubmit="return confirm('Remover esta faixa?')">
              <?= csrf_campo() ?>
              <input type="hidden" name="tabela" value="<?= h($tabela) ?>">
              <input type="hidden" name="id" value="<?= (int)$f['id'] ?>">
              <button class="perigo" type="submit">Remover</button>
            </form>
          </td>
        </tr>
        <?php endforeach; ?>
      </table>
      </div>
      <h2>Nova faixa ou correção</h2>
      <form method="post" action="<?= h(url('regra_salvar')) ?>">
        <?= csrf_campo() ?>
        <input type="hidden" name="tabela" value="<?= h($tabela) ?>">
        <div class="grid">
          <div><label>Faixa inicial (R$)</label><input name="faixa_min" inputmode="decimal" required></div>
          <div><label>Faixa final (R$, vazio = sem limite)</label><input name="faixa_max" inputmode="decimal"></div>
          <div><label>Comissão (%)</label><input name="comissao_pct" inputmode="decimal" required></div>
          <div><label>Taxa fixa por item (R$)</label><input name="taxa_fixa" inputmode="decimal" value="0"></div>
          <div><label>Taxa sobre o preço (%)</label><input name="taxa_pct_preco" inputmode="decimal" value="0"></div>
          <div><label>Frete do comprador até (R$)</label><input name="frete_comprador_ate" inputmode="decimal"></div>
          <div><label>Pix potencial (%)</label><input name="pix_pct" inputmode="decimal"></div>
          <div><label>Conferido em</label><input name="conferido_em" type="date"></div>
        </div>
        <label>Fonte</label>
        <input name="fonte" maxlength="255" placeholder="Ex.: painel do vendedor, comunicado de 18/09/2026">
        <p><button type="submit">Salvar faixa</button></p>
      </form>
      <?php else: ?>
        <p>Digite o código da tabela da conta para ver as faixas.</p>
      <?php endif; ?>
    </div>
    <?php
    layout('Faixas de taxa', ob_get_clean());
    exit;
}

// ---------- Estatísticas ----------
if ($rota === 'estatisticas') {
    $linhas = estatisticas();
    ob_start();
    ?>
    <h1>Estatísticas de preço sugerido</h1>
    <div class="card">
      <p><small>Calculado a partir das simulações salvas. Quanto mais simulações por produto, mais estável a faixa.</small></p>
      <div class="tabela-wrap">
      <table>
        <tr><th>SKU</th><th>Produto</th><th>Conta</th><th>Simulações</th><th>Sugerido (mín / média / máx)</th><th>Último sugerido</th><th>Margem média</th></tr>
        <?php foreach ($linhas as $l): ?>
        <tr>
          <td><?= h($l['sku']) ?></td>
          <td><?= h($l['nome']) ?></td>
          <td><?= h($l['conta']) ?></td>
          <td><?= (int)$l['simulacoes'] ?></td>
          <td><?= reais($l['sugerido_min']) ?> / <?= reais($l['sugerido_media']) ?> / <?= reais($l['sugerido_max']) ?></td>
          <td><?= reais($l['ultimo_sugerido']) ?></td>
          <td class="<?= (float)$l['margem_media'] >= 20 ? 'ok' : 'abaixo' ?>"><?= pct($l['margem_media']) ?></td>
        </tr>
        <?php endforeach; ?>
        <?php if (!$linhas): ?><tr><td colspan="7">Nenhuma simulação salva ainda.</td></tr><?php endif; ?>
      </table>
      </div>
    </div>
    <?php
    layout('Estatísticas', ob_get_clean());
    exit;
}

http_response_code(404);
layout('Não encontrado', '<h1>Página não encontrada</h1>');
