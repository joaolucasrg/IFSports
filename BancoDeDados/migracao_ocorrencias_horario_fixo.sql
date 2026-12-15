USE ifrn_sports;

-- Cancelamento de UMA ocorrência (data) de um horário semanal.
-- O backend já usa esta tabela; ela não estava em nenhum script do projeto.
-- Seguro rodar mais de uma vez (IF NOT EXISTS).
CREATE TABLE IF NOT EXISTS cancelamento_horario (
    id_cancelamento INT AUTO_INCREMENT PRIMARY KEY,
    id_horario INT NOT NULL,
    data_treino DATE NOT NULL,
    matricula_professor VARCHAR(20) NOT NULL,
    motivo VARCHAR(500) NULL,
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_cancelamento_ocorrencia (id_horario, data_treino),
    FOREIGN KEY (id_horario) REFERENCES horario_fixo(id_horario) ON DELETE CASCADE,
    FOREIGN KEY (matricula_professor) REFERENCES login_professor(matricula)
);

-- Edição de UMA ocorrência (data) de um horário semanal: horário, local e comentário
-- valem só para aquele dia, sem alterar o horário fixo da modalidade.
-- hora_fim NULL = sem término; local_treino NULL = usa o local do horário fixo.
CREATE TABLE IF NOT EXISTS ajuste_horario (
    id_ajuste INT AUTO_INCREMENT PRIMARY KEY,
    id_horario INT NOT NULL,
    data_treino DATE NOT NULL,
    hora_inicio TIME NULL,
    hora_fim TIME NULL,
    local_treino VARCHAR(100) NULL,
    comentario VARCHAR(500) NULL,
    matricula_professor VARCHAR(20) NOT NULL,
    atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_ajuste_ocorrencia (id_horario, data_treino),
    FOREIGN KEY (id_horario) REFERENCES horario_fixo(id_horario) ON DELETE CASCADE,
    FOREIGN KEY (matricula_professor) REFERENCES login_professor(matricula)
);

-- Treinos avulsos: se ainda não rodou a migração abaixo, execute-a uma única vez.
--   BancoDeDados/migracao_treinos_cancelamento_comentario.sql
