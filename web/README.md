# Precificação para Mercado Livre e Shopee (web, PHP + MySQL)

Versão web para hospedagem compartilhada (HostGator, cPanel). Usa PHP 7.4 ou superior e MySQL. Não usa framework nem Node.

## O que tem nesta versão

- Login com um usuário.
- Cadastro de produto por SKU, com custo, embalagem, frete do vendedor e medidas.
- Variações com SKU próprio. Custo, embalagem e frete vazios herdam do produto.
- Título separado para Shopee e para Mercado Livre.
- Contas de venda (ex.: Bem Chic Decor Shopee CNPJ), com imposto, provisão de devolução, campanha e margem mínima de 20%.
- Faixas de taxa por conta, editáveis. A Shopee CNPJ vem com a tabela de 12/10/2026 do app Expo. O Mercado Livre não vem preenchido: as faixas devem ser cadastradas pelo painel do vendedor.
- Calculadora de preço: margem após Ads, equilíbrio, preço sugerido para a meta, composição do custo e recomendação. Ads por valor, ACOS ou ROAS.
- Histórico de simulações e estatísticas de preço sugerido por produto e conta.

Ainda não tem: integração automática com API do Mercado Livre ou Shopee, importação de planilha, controle de estoque (fica no Bling).

## Regras de cálculo

Mesma lógica de `src/calculator.mjs` e `src/shopee.mjs` do app Expo, portada para `app/Pricing.php`. O teste `tests/pricing_test.php` confere os casos e o motor foi conferido contra o JavaScript para o mesmo exemplo (equilíbrio R$ 51,88 e sugerido R$ 69,17).

- Contribuição = receita após desconto − comissão − taxa fixa − imposto − devolução − produto − embalagem − frete − Ads.
- Contribuição não é lucro: despesas fixas e pró-labore não entram.
- O preço sugerido é o menor preço anunciado que atinge a meta, testado em cada faixa e validado após arredondar para centavos.

## Instalação no HostGator

1. No cPanel, crie um banco MySQL e um usuário com todas as permissões sobre ele. Anote nome, usuário e senha.
2. Em **phpMyAdmin**, importe `schema.sql`.
3. Suba as pastas para fora do `public_html`, por exemplo `/home/USUARIO/precificacao/`, com `app/`, `bin/` e `tests/`.
4. Suba o conteúdo de `public/` para `public_html/precificacao/`.
5. Em `app/`, copie `config.sample.php` para `config.php` e preencha os dados do banco. Este arquivo não vai para o Git.
6. Edite `public_html/precificacao/index.php` e ajuste o caminho do `require` para a pasta `app/`, caso ela esteja em outro lugar.
7. No cPanel, em **Selecionar versão do PHP**, escolha 7.4 ou superior, com a extensão `pdo_mysql` ativa.
8. Crie o usuário de acesso pelo **Terminal** do cPanel:
   `php ~/precificacao/bin/criar_usuario.php "Seu Nome" seu@email.com`
9. Acesse `https://seudominio.com.br/precificacao/` e entre.

## Testes

- Motor de cálculo: `php tests/pricing_test.php` (não precisa de banco).
- Banco e telas: ainda não foram testados em MySQL real nem no HostGator. Faça um primeiro cadastro, uma precificação e um salvamento antes de usar em preço real.

## Premissas que precisam de conferência

- A tabela Shopee CNPJ vem do app Expo e da conferência feita em 12/10/2026. Confirme no painel do vendedor antes de usar.
- O frete subsidiado e o Pix estão cadastrados só como informação. Não entram na conta de contribuição.
- Imposto e devolução são percentuais sobre a receita. A base tributária de cada CNPJ precisa ser confirmada com o contador.
