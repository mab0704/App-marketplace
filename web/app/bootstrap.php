<?php
declare(strict_types=1);

require_once __DIR__ . '/Pricing.php';

$configArquivo = __DIR__ . '/config.php';
if (!is_file($configArquivo)) {
    http_response_code(500);
    exit('Falta app/config.php. Copie app/config.sample.php e preencha os dados do banco.');
}
$config = require $configArquivo;

function db(): PDO
{
    static $pdo = null;
    global $config;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . $config['db_host'] . ';dbname=' . $config['db_nome'] . ';charset=utf8mb4';
        $pdo = new PDO($dsn, $config['db_usuario'], $config['db_senha'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }
    return $pdo;
}

function q(string $sql, array $p = []): array
{
    $st = db()->prepare($sql);
    $st->execute($p);
    return $st->fetchAll();
}

function q1(string $sql, array $p = []): ?array
{
    $linhas = q($sql, $p);
    return $linhas ? $linhas[0] : null;
}

function exec_sql(string $sql, array $p = []): int
{
    $st = db()->prepare($sql);
    $st->execute($p);
    return $st->rowCount();
}

function h($valor): string
{
    return htmlspecialchars((string)$valor, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function reais($valor): string
{
    return $valor === null ? '—' : 'R$ ' . number_format((float)$valor, 2, ',', '.');
}

function pct($valor): string
{
    return $valor === null ? '—' : number_format((float)$valor, 2, ',', '.') . '%';
}

function url(string $rota, array $extra = []): string
{
    return 'index.php?' . http_build_query(['r' => $rota] + $extra);
}

function redirecionar(string $rota, array $extra = []): void
{
    header('Location: ' . url($rota, $extra));
    exit;
}

function iniciar_sessao(): void
{
    session_set_cookie_params([
        'httponly' => true,
        'secure' => !empty($_SERVER['HTTPS']),
        'samesite' => 'Lax',
    ]);
    session_start();
}

function usuario_logado(): ?array
{
    return $_SESSION['usuario'] ?? null;
}

function exigir_login(): void
{
    if (!usuario_logado()) {
        redirecionar('login');
    }
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(16));
    }
    return $_SESSION['csrf'];
}

function csrf_campo(): string
{
    return '<input type="hidden" name="csrf" value="' . h(csrf_token()) . '">';
}

function exigir_csrf(): void
{
    $enviado = $_POST['csrf'] ?? '';
    if (!is_string($enviado) || !hash_equals(csrf_token(), $enviado)) {
        http_response_code(400);
        exit('Sessão expirada. Volte e tente de novo.');
    }
}

function flash(?string $mensagem = null): ?string
{
    if ($mensagem !== null) {
        $_SESSION['flash'] = $mensagem;
        return null;
    }
    $m = $_SESSION['flash'] ?? null;
    unset($_SESSION['flash']);
    return $m;
}

function layout(string $titulo, string $conteudo): void
{
    global $config;
    $usuario = usuario_logado();
    $msg = flash();
    ?><!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title><?= h($titulo) ?> · <?= h($config['app_nome']) ?></title>
<style>
:root { --fundo:#f6f5f2; --texto:#222; --borda:#d9d6cf; --destaque:#8a3b1f; --ok:#1f7a3a; --alerta:#a33; --card:#fff; }
@media (prefers-color-scheme: dark) { :root { --fundo:#171614; --texto:#eee; --borda:#3a3732; --card:#23211e; --destaque:#e08a62; } }
* { box-sizing: border-box; }
body { margin:0; font:16px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif; background:var(--fundo); color:var(--texto); }
header { background:var(--card); border-bottom:1px solid var(--borda); padding:12px 16px; display:flex; flex-wrap:wrap; gap:12px; align-items:center; justify-content:space-between; }
header a { color:var(--texto); text-decoration:none; margin-right:12px; }
header strong { color:var(--destaque); }
main { max-width:960px; margin:0 auto; padding:16px; }
h1 { font-size:1.4rem; margin:.5rem 0 1rem; }
h2 { font-size:1.1rem; margin:1.2rem 0 .6rem; }
.card { background:var(--card); border:1px solid var(--borda); border-radius:10px; padding:16px; margin-bottom:16px; }
label { display:block; font-size:.9rem; margin:.6rem 0 .2rem; }
input, select, textarea { width:100%; font:inherit; padding:10px; border:1px solid var(--borda); border-radius:8px; background:var(--fundo); color:var(--texto); }
.grid { display:grid; gap:12px; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); }
button, .botao { display:inline-block; background:var(--destaque); color:#fff; border:0; border-radius:8px; padding:11px 16px; font:inherit; cursor:pointer; text-decoration:none; }
.secundario { background:transparent; color:var(--destaque); border:1px solid var(--destaque); }
.perigo { background:var(--alerta); }
table { width:100%; border-collapse:collapse; font-size:.95rem; }
th, td { text-align:left; padding:8px; border-bottom:1px solid var(--borda); vertical-align:top; }
.ok { color:var(--ok); font-weight:600; }
.abaixo { color:var(--alerta); font-weight:600; }
.aviso { background:#fff4e5; color:#6b4300; border-radius:8px; padding:10px; margin:10px 0; }
.msg { background:#e8f5ec; color:#14532d; border-radius:8px; padding:10px; margin-bottom:12px; }
.resultado dt { color:#666; font-size:.85rem; }
.resultado dd { margin:0 0 10px; font-size:1.1rem; font-weight:600; }
.tabela-wrap { overflow-x:auto; }
small { color:#777; }
@media (max-width:600px) { main { padding:12px; } }
</style>
</head>
<body>
<header>
  <div><strong><?= h($config['app_nome']) ?></strong></div>
  <?php if ($usuario): ?>
  <nav>
    <a href="<?= h(url('produtos')) ?>">Produtos</a>
    <a href="<?= h(url('contas')) ?>">Contas e taxas</a>
    <a href="<?= h(url('estatisticas')) ?>">Estatísticas</a>
    <a href="<?= h(url('sair')) ?>">Sair</a>
  </nav>
  <?php endif; ?>
</header>
<main>
<?php if ($msg): ?><div class="msg"><?= h($msg) ?></div><?php endif; ?>
<?= $conteudo ?>
</main>
</body>
</html>
<?php
}
