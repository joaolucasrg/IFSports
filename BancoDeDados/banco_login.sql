-- =====================================================
-- iFSports - Tabela de inscrições em treinos
-- Rodar DEPOIS dos dois scripts anteriores.
-- Pode ser executado mais de uma vez sem problema.
-- =====================================================
USE ifrn_sports;

CREATE TABLE IF NOT EXISTS inscricao_treino (
    id_treino       INT         NOT NULL,
    matricula_aluno VARCHAR(20) NOT NULL,
    data_inscricao  TIMESTAMP   NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_treino, matricula_aluno),
    KEY idx_inscricao_aluno (matricula_aluno),
    CONSTRAINT fk_inscricao_treino
        FOREIGN KEY (id_treino) REFERENCES treino(id_treino)
        ON DELETE CASCADE,
    CONSTRAINT fk_inscricao_aluno
        FOREIGN KEY (matricula_aluno) REFERENCES login_aluno(matricula)
        ON DELETE CASCADE
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

-- Se você usar um usuário limitado no banco (em vez do root),
-- ele também precisa destas permissões (descomente e ajuste o usuário):
-- GRANT DELETE ON ifrn_sports.inscricao_treino TO 'site_ifrn'@'localhost';