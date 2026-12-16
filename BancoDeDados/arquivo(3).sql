CREATE TABLE IF NOT EXISTS frequencia_treino (
    id_treino INT NOT NULL,

    matricula_aluno VARCHAR(20)
        CHARACTER SET utf8mb4
        COLLATE utf8mb4_unicode_ci NOT NULL,

    faltou TINYINT(1) NOT NULL DEFAULT 0,

    atualizado_em TIMESTAMP
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id_treino, matricula_aluno),

    FOREIGN KEY (id_treino)
        REFERENCES treino(id_treino)
        ON DELETE CASCADE,

    FOREIGN KEY (matricula_aluno)
        REFERENCES login_aluno(matricula)
        ON DELETE CASCADE

) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_unicode_ci;