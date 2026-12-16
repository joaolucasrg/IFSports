DROP TABLE IF EXISTS frequencia_treino;

CREATE TABLE frequencia_sessao (
    id_sessao INT AUTO_INCREMENT PRIMARY KEY,
    id_modalidade INT NOT NULL,
    id_horario INT NULL,
    id_treino INT NULL,
    data_treino DATE NOT NULL,
    horario TIME NOT NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY uq_frequencia_horario (
        id_horario, data_treino, horario
    ),

    UNIQUE KEY uq_frequencia_treino (id_treino),

    FOREIGN KEY (id_modalidade)
        REFERENCES modalidade(id_modalidade)
        ON DELETE RESTRICT,

    FOREIGN KEY (id_horario)
        REFERENCES horario_fixo(id_horario)
        ON DELETE SET NULL,

    FOREIGN KEY (id_treino)
        REFERENCES treino(id_treino)
        ON DELETE SET NULL
) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_unicode_ci;

CREATE TABLE frequencia_treino (
    id_sessao INT NOT NULL,

    matricula_aluno VARCHAR(20)
        CHARACTER SET utf8mb4
        COLLATE utf8mb4_unicode_ci NOT NULL,

    faltou TINYINT UNSIGNED NOT NULL DEFAULT 0,

    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id_sessao, matricula_aluno),

    FOREIGN KEY (id_sessao)
        REFERENCES frequencia_sessao(id_sessao)
        ON DELETE CASCADE,

    FOREIGN KEY (matricula_aluno)
        REFERENCES login_aluno(matricula)
        ON DELETE CASCADE
) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_unicode_ci;