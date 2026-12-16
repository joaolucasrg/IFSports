CREATE TABLE IF NOT EXISTS cancelamento_horario (
    id_cancelamento INT AUTO_INCREMENT PRIMARY KEY,
    id_horario INT NOT NULL,
    data_treino DATE NOT NULL,
    matricula_professor VARCHAR(20) NOT NULL,
    motivo VARCHAR(500) NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY uq_horario_data (id_horario, data_treino),

    FOREIGN KEY (id_horario)
        REFERENCES horario_fixo(id_horario)
        ON DELETE CASCADE,

    FOREIGN KEY (matricula_professor)
        REFERENCES login_professor(matricula)
        ON DELETE CASCADE
);