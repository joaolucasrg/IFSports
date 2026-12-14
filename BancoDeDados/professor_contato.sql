-- =====================================================
-- iFSports - Contato dos professores
-- Rodar DEPOIS do banco_login e do banco_esportes.
-- Pode ser executado mais de uma vez sem perder dados.
--
-- ANTES DE RODAR, selecione o banco do projeto:
--     USE ifrn_sports;   -- banco local
--     USE main;          -- banco hospedado
--
-- Cada professor tem no máximo UMA linha (celular + e-mail de contato).
-- É o que o aluno vê em "Fale com o professor".
-- O e-mail daqui é só de contato: não é o e-mail de login do professor.
--
-- Permissões: o usuário do banco só precisa de SELECT, INSERT e UPDATE
-- (a aplicação nunca apaga linhas desta tabela).
-- =====================================================

CREATE TABLE IF NOT EXISTS professor_contato (
    matricula_professor VARCHAR(20)  NOT NULL PRIMARY KEY,
    celular             VARCHAR(11)  NOT NULL,   -- só dígitos: DDD + número (10 ou 11)
    email               VARCHAR(254) NOT NULL,
    atualizado_em       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
                                     ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_professor_contato
        FOREIGN KEY (matricula_professor) REFERENCES login_professor(matricula)
        ON DELETE CASCADE,
    CONSTRAINT ck_professor_contato_celular
        CHECK (celular REGEXP '^[0-9]{10,11}$')
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;
