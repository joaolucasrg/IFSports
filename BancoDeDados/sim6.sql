USE ifrn_sports;

CREATE TABLE inscricao_treino (
    id_treino INT NOT NULL,
    matricula_aluno VARCHAR(20) NOT NULL,
    data_inscricao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id_treino, matricula_aluno),

    FOREIGN KEY (id_treino)
        REFERENCES treino(id_treino)
        ON DELETE CASCADE,

    FOREIGN KEY (matricula_aluno)
        REFERENCES login_aluno(matricula)
        ON DELETE CASCADE
);