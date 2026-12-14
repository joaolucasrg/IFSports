USE ifrn_sports;

-- Execute uma única vez para habilitar cancelamento lógico e comentário por treino.
ALTER TABLE treino
    ADD COLUMN cancelado TINYINT(1) NOT NULL DEFAULT 0 AFTER horario,
    ADD COLUMN comentario VARCHAR(500) NULL AFTER cancelado;

-- Depois da migração, reaplique BancoDeDados/banco_esportes.sql para atualizar
-- vw_treinos_aluno e vw_proximos_treinos_aluno com os novos campos.
