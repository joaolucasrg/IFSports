-- =====================================================
-- iFSports - Datas das competições (fases FIXAS)
-- Rodar DEPOIS dos scripts anteriores (banco_login e banco_esportes).
-- Pode ser executado mais de uma vez sem perder as datas já editadas.
--
-- As competições e suas fases (Etapa Polo, Fase Regional...) são fixas:
-- a aplicação só altera as DATAS, nunca cria, apaga ou renomeia fases.
--
-- data_divulgada = TRUE   -> data_inicio preenchida (data_fim é opcional)
-- data_divulgada = FALSE  -> "Ainda não divulgada": as duas datas ficam NULL
-- =====================================================
USE ifrn_sports;

CREATE TABLE IF NOT EXISTS competicao_fase (
    id_fase        VARCHAR(40) NOT NULL PRIMARY KEY,   -- mesmo id de js/sistema.js
    competicao     VARCHAR(30) NOT NULL,
    etapa          VARCHAR(60) NOT NULL,
    ordem          TINYINT     NOT NULL,
    data_inicio    DATE        NULL,
    data_fim       DATE        NULL,
    data_divulgada BOOLEAN     NOT NULL DEFAULT TRUE,
    atualizado_em  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP
                               ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_competicao_fase (competicao, ordem),
    CONSTRAINT ck_competicao_fase_datas CHECK (
        (data_divulgada = FALSE AND data_inicio IS NULL AND data_fim IS NULL)
        OR
        (data_divulgada = TRUE AND data_inicio IS NOT NULL
            AND (data_fim IS NULL OR data_fim >= data_inicio))
    )
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

-- Fases fixas. Se o script rodar de novo, só o nome e a ordem são
-- reaplicados: as datas que o professor editou ficam como estão.
INSERT INTO competicao_fase
    (id_fase, competicao, etapa, ordem, data_inicio, data_fim, data_divulgada)
VALUES
    ('intercampi-polo',     'intercampi', 'Etapa Polo',     1, '2026-06-16', '2026-06-19', TRUE),
    ('intercampi-estadual', 'intercampi', 'Etapa Estadual', 2, '2026-08-24', '2026-08-29', TRUE),
    ('intercampi-nordeste', 'intercampi', 'Etapa Nordeste', 3, '2026-09-13', '2026-09-18', TRUE),
    ('intercampi-nacional', 'intercampi', 'Etapa Nacional', 4, '2026-10-19', '2026-10-23', TRUE),
    ('jerns-regional',      'jerns',      'Fase Regional',  1, '2026-08-10', '2026-08-29', TRUE),
    ('jerns-final',         'jerns',      'Fase Final',     2, '2026-11-09', '2026-11-30', TRUE),
    ('juverns-periodo',     'juverns',    'Período',        1, '2026-06-30', '2026-07-04', TRUE),
    ('jomec-periodo',       'jomec',      'Período',        1, '2026-10-13', '2026-10-30', TRUE)
ON DUPLICATE KEY UPDATE
    competicao = VALUES(competicao),
    etapa      = VALUES(etapa),
    ordem      = VALUES(ordem);

-- Lista usada pela tela (aluno e professor)
CREATE OR REPLACE VIEW vw_competicao_fases AS
SELECT id_fase, competicao, etapa, ordem,
       data_inicio, data_fim, data_divulgada
FROM competicao_fase;

DELIMITER $$

-- Editar as datas de UMA fase existente.
-- p_divulgada = FALSE grava "Ainda não divulgada" (datas NULL).
-- Não cria nem apaga fase: se o id não existir, dá erro.
DROP PROCEDURE IF EXISTS sp_editar_data_fase$$
CREATE PROCEDURE sp_editar_data_fase (
  IN p_competicao  VARCHAR(30),
  IN p_id_fase     VARCHAR(40),
  IN p_divulgada   BOOLEAN,
  IN p_data_inicio DATE,
  IN p_data_fim    DATE
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM competicao_fase
    WHERE id_fase = p_id_fase AND competicao = p_competicao
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Fase não encontrada. As fases das competições são fixas.';
  END IF;

  IF p_divulgada THEN
    IF p_data_inicio IS NULL THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Informe a data de início ou marque "Ainda não divulgada".';
    END IF;

    IF p_data_fim IS NOT NULL AND p_data_fim < p_data_inicio THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'O término precisa ser igual ou depois do início.';
    END IF;

    UPDATE competicao_fase
    SET data_divulgada = TRUE,
        data_inicio    = p_data_inicio,
        data_fim       = p_data_fim
    WHERE id_fase = p_id_fase;
  ELSE
    UPDATE competicao_fase
    SET data_divulgada = FALSE,
        data_inicio    = NULL,
        data_fim       = NULL
    WHERE id_fase = p_id_fase;
  END IF;
END$$

DELIMITER ;

-- Se você usar um usuário limitado no banco (em vez do root), ele precisa
-- ler a tabela e executar a procedure (descomente e ajuste o usuário).
-- Não há GRANT de INSERT/DELETE aqui de propósito: as fases são fixas.
-- GRANT SELECT ON ifrn_sports.competicao_fase TO 'site_ifrn'@'localhost';
-- GRANT SELECT ON ifrn_sports.vw_competicao_fases TO 'site_ifrn'@'localhost';
-- GRANT EXECUTE ON PROCEDURE ifrn_sports.sp_editar_data_fase TO 'site_ifrn'@'localhost';
