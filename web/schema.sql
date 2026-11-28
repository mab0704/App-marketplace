-- Precificação para marketplaces (Mercado Livre e Shopee)
-- MySQL 5.7+ / MariaDB 10.2+ (HostGator cPanel). Charset utf8mb4.

CREATE TABLE IF NOT EXISTS usuarios (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  senha_hash VARCHAR(255) NOT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cada linha é uma conta de venda (ex.: Bem Chic Decor na Shopee CNPJ).
-- tabela aponta para o conjunto de faixas em regras_taxas.
CREATE TABLE IF NOT EXISTS contas (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  marketplace ENUM('shopee','mercado_livre') NOT NULL,
  tabela VARCHAR(40) NOT NULL,
  imposto_pct DECIMAL(6,2) NOT NULL DEFAULT 0,
  devolucao_pct DECIMAL(6,2) NOT NULL DEFAULT 0,
  campanha_pct DECIMAL(6,2) NOT NULL DEFAULT 2.50,
  margem_minima_pct DECIMAL(6,2) NOT NULL DEFAULT 20.00,
  ativo TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Faixas de preço com comissão e taxas. Percentuais em pontos (20 = 20%).
-- faixa_max NULL significa sem limite superior.
CREATE TABLE IF NOT EXISTS regras_taxas (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tabela VARCHAR(40) NOT NULL,
  faixa_min DECIMAL(12,2) NOT NULL,
  faixa_max DECIMAL(12,2) NULL,
  comissao_pct DECIMAL(6,2) NOT NULL,
  taxa_fixa DECIMAL(10,2) NOT NULL DEFAULT 0,
  taxa_pct_preco DECIMAL(6,2) NOT NULL DEFAULT 0,
  frete_comprador_ate DECIMAL(10,2) NULL,
  pix_pct DECIMAL(6,2) NULL,
  conferido_em DATE NULL,
  fonte VARCHAR(255) NULL,
  INDEX idx_tabela (tabela, faixa_min)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS produtos (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  sku VARCHAR(60) NOT NULL UNIQUE,
  nome VARCHAR(200) NOT NULL,
  categoria VARCHAR(120) NULL,
  custo DECIMAL(12,2) NOT NULL DEFAULT 0,
  embalagem DECIMAL(12,2) NOT NULL DEFAULT 0,
  frete DECIMAL(12,2) NOT NULL DEFAULT 0,
  peso_g INT UNSIGNED NULL,
  comprimento_cm DECIMAL(8,2) NULL,
  largura_cm DECIMAL(8,2) NULL,
  altura_cm DECIMAL(8,2) NULL,
  observacoes TEXT NULL,
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Variações herdam custo, embalagem e frete do produto quando os campos ficam vazios (NULL).
CREATE TABLE IF NOT EXISTS variacoes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  produto_id INT UNSIGNED NOT NULL,
  sku VARCHAR(60) NOT NULL UNIQUE,
  nome VARCHAR(160) NOT NULL,
  custo DECIMAL(12,2) NULL,
  embalagem DECIMAL(12,2) NULL,
  frete DECIMAL(12,2) NULL,
  peso_g INT UNSIGNED NULL,
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_var_produto FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Título próprio para cada marketplace, porque as regras de título são diferentes.
CREATE TABLE IF NOT EXISTS titulos (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  produto_id INT UNSIGNED NOT NULL,
  marketplace ENUM('shopee','mercado_livre') NOT NULL,
  titulo VARCHAR(200) NOT NULL,
  UNIQUE KEY uq_titulo (produto_id, marketplace),
  CONSTRAINT fk_titulo_produto FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Histórico de cálculos. Alimenta as estatísticas de preço sugerido.
CREATE TABLE IF NOT EXISTS simulacoes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conta_id INT UNSIGNED NOT NULL,
  produto_id INT UNSIGNED NOT NULL,
  variacao_id INT UNSIGNED NULL,
  preco DECIMAL(12,2) NOT NULL,
  margem_pct DECIMAL(8,2) NOT NULL,
  equilibrio DECIMAL(12,2) NULL,
  sugerido DECIMAL(12,2) NULL,
  meta_pct DECIMAL(6,2) NOT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sim_produto (produto_id, conta_id),
  CONSTRAINT fk_sim_produto FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE,
  CONSTRAINT fk_sim_conta FOREIGN KEY (conta_id) REFERENCES contas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Regra inicial da Shopee CNPJ, a mesma tabela usada no app Expo do repositório (versão shopee-cnpj-2026-10-user-v1).
-- Conferir no painel do vendedor antes de usar em preço real.
INSERT INTO regras_taxas (tabela, faixa_min, faixa_max, comissao_pct, taxa_fixa, taxa_pct_preco, frete_comprador_ate, pix_pct, conferido_em, fonte) VALUES
('shopee_cnpj',   0.00,   9.00, 20, 0.00,  50, 20, 0, '2026-10-12', 'Tabela informada pelo usuário em 12/10/2026'),
('shopee_cnpj',   9.00,  80.00, 20, 4.50,   0, 20, 0, '2026-10-12', 'Tabela informada pelo usuário em 12/10/2026'),
('shopee_cnpj',  80.00, 100.00, 14, 16.00,  0, 30, 5, '2026-10-12', 'Tabela informada pelo usuário em 12/10/2026'),
('shopee_cnpj', 100.00, 200.00, 14, 20.00,  0, 30, 5, '2026-10-12', 'Tabela informada pelo usuário em 12/10/2026'),
('shopee_cnpj', 200.00, 500.00, 14, 26.00,  0, 40, 5, '2026-10-12', 'Tabela informada pelo usuário em 12/10/2026'),
('shopee_cnpj', 500.00,  NULL, 14, 26.00,  0, 40, 8, '2026-10-12', 'Tabela informada pelo usuário em 12/10/2026');
