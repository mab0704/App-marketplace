<?php
// Cria o usuário de acesso. Rodar pelo Terminal do cPanel:
//   php ~/precificacao/bin/criar_usuario.php "Seu Nome" seu@email.com
// A senha é pedida sem aparecer na tela. Não grave a senha em arquivo.
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    exit("Use pelo terminal.\n");
}
require __DIR__ . '/../app/bootstrap.php';

if ($argc < 3) {
    exit("Uso: php criar_usuario.php \"Nome\" email@exemplo.com\n");
}
[$_, $nome, $email] = $argv;
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    exit("E-mail inválido.\n");
}

echo "Senha (mínimo 10 caracteres): ";
system('stty -echo');
$senha = trim((string)fgets(STDIN));
system('stty echo');
echo "\n";
if (strlen($senha) < 10) {
    exit("Senha curta demais.\n");
}

exec_sql('INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)
          ON DUPLICATE KEY UPDATE nome = VALUES(nome), senha_hash = VALUES(senha_hash)',
    [$nome, $email, password_hash($senha, PASSWORD_DEFAULT)]);
echo "Usuário salvo.\n";
