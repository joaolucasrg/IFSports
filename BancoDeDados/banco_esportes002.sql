-- IFSports: liberar todos os professores para gerenciar treinos e horarios
-- Este script ajusta as chaves estrangeiras e recria SOMENTE procedures.
-- Nao apaga alunos, professores, treinos, horarios ou presencas.
-- O banco hospedado do projeto foi configurado como `main`.
USE main;

-- 1) Remover a chave estrangeira antiga que obrigava cada professor
--    a estar vinculado a modalidade para conseguir criar um treino.
SET @fk_antiga_treino = (
  SELECT CONSTRAINT_NAME
  FROM information_schema.KEY_COLUMN_USAGE
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND TABLE_NAME = 'treino'
    AND COLUMN_NAME = 'matricula_professor'
    AND REFERENCED_TABLE_NAME = 'professor_modalidade'
  LIMIT 1
);
SET @sql_fk = IF(
  @fk_antiga_treino IS NULL,
  'SELECT 1',
  CONCAT('ALTER TABLE treino DROP FOREIGN KEY `', REPLACE(@fk_antiga_treino, '`', '``'), '`')
);
PREPARE stmt_fk FROM @sql_fk;
EXECUTE stmt_fk;
DEALLOCATE PREPARE stmt_fk;

-- 2) Garantir que o treino continue ligado a um professor existente
--    e a uma modalidade existente, sem exigir vinculo professor-modalidade.
SET @tem_fk_professor = (
  SELECT COUNT(*)
  FROM information_schema.KEY_COLUMN_USAGE
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND TABLE_NAME = 'treino'
    AND COLUMN_NAME = 'matricula_professor'
    AND REFERENCED_TABLE_NAME = 'login_professor'
    AND REFERENCED_COLUMN_NAME = 'matricula'
);
SET @sql_fk = IF(
  @tem_fk_professor = 0,
  'ALTER TABLE treino ADD CONSTRAINT fk_treino_login_professor FOREIGN KEY (matricula_professor) REFERENCES login_professor (matricula)',
  'SELECT 1'
);
PREPARE stmt_fk FROM @sql_fk;
EXECUTE stmt_fk;
DEALLOCATE PREPARE stmt_fk;

SET @tem_fk_modalidade = (
  SELECT COUNT(*)
  FROM information_schema.KEY_COLUMN_USAGE
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND TABLE_NAME = 'treino'
    AND COLUMN_NAME = 'id_modalidade'
    AND REFERENCED_TABLE_NAME = 'modalidade'
    AND REFERENCED_COLUMN_NAME = 'id_modalidade'
);
SET @sql_fk = IF(
  @tem_fk_modalidade = 0,
  'ALTER TABLE treino ADD CONSTRAINT fk_treino_modalidade FOREIGN KEY (id_modalidade) REFERENCES modalidade (id_modalidade)',
  'SELECT 1'
);
PREPARE stmt_fk FROM @sql_fk;
EXECUTE stmt_fk;
DEALLOCATE PREPARE stmt_fk;

-- 3) A view precisa expor dia_semana para as rotas do painel de horarios.
CREATE OR REPLACE VIEW vw_horarios AS
SELECT h.id_horario,
       h.id_modalidade,
       m.slug AS modalidade_slug,
       m.nome AS esporte,
       h.grupo,
       h.dia_semana,
       CASE h.dia_semana
         WHEN 1 THEN 'Segunda' WHEN 2 THEN 'Terca' WHEN 3 THEN 'Quarta'
         WHEN 4 THEN 'Quinta'  WHEN 5 THEN 'Sexta' WHEN 6 THEN 'Sabado'
         WHEN 7 THEN 'Domingo'
       END AS dia_nome,
       TIME_FORMAT(h.hora_inicio, '%H:%i') AS hora_inicio,
       TIME_FORMAT(h.hora_fim, '%H:%i') AS hora_fim,
       h.local_treino
FROM horario_fixo h
JOIN modalidade m ON m.id_modalidade = h.id_modalidade;

DELIMITER $$

-- CRIAR TREINO: qualquer professor autenticado pode criar em qualquer modalidade.
DROP PROCEDURE IF EXISTS sp_criar_treino$$
CREATE PROCEDURE sp_criar_treino (
  IN  p_matricula_professor VARCHAR(20),
  IN  p_id_modalidade       INT,
  IN  p_data_treino         DATE,
  IN  p_horario             TIME,
  OUT p_id_treino           INT
)
BEGIN
  IF p_id_modalidade IS NULL OR p_data_treino IS NULL OR p_horario IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Preencha modalidade, data e horario.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM modalidade
    WHERE id_modalidade = p_id_modalidade
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Modalidade nao encontrada.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM treino
    WHERE id_modalidade = p_id_modalidade
      AND data_treino = p_data_treino
      AND horario = p_horario
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Ja existe treino desta modalidade nesse dia e horario.';
  END IF;

  INSERT INTO treino (id_modalidade, matricula_professor, data_treino, horario)
  VALUES (p_id_modalidade, p_matricula_professor, p_data_treino, p_horario);

  SET p_id_treino = LAST_INSERT_ID();
END$$

-- EXCLUIR TREINO: qualquer professor autenticado pode excluir qualquer treino.
DROP PROCEDURE IF EXISTS sp_excluir_treino$$
CREATE PROCEDURE sp_excluir_treino (
  IN p_id_treino           INT,
  IN p_matricula_professor VARCHAR(20)
)
BEGIN
  DELETE FROM treino
  WHERE id_treino = p_id_treino;

  IF ROW_COUNT() = 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Treino nao encontrado.';
  END IF;
END$$

-- PRESENCA: qualquer professor autenticado pode marcar/desmarcar presenca.
-- O aluno ainda precisa estar matriculado naquela modalidade.
DROP PROCEDURE IF EXISTS sp_marcar_presenca$$
CREATE PROCEDURE sp_marcar_presenca (
  IN p_matricula_professor VARCHAR(20),
  IN p_id_treino           INT,
  IN p_matricula_aluno     VARCHAR(20),
  IN p_presente            BOOLEAN
)
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM treino t
    JOIN aluno_modalidade am ON am.id_modalidade = t.id_modalidade
    WHERE t.id_treino = p_id_treino
      AND am.matricula_aluno = p_matricula_aluno
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Treino nao encontrado ou aluno nao pratica esta modalidade.';
  END IF;

  IF p_presente THEN
    INSERT INTO presenca (id_treino, matricula_aluno)
    VALUES (p_id_treino, p_matricula_aluno)
    ON DUPLICATE KEY UPDATE id_treino = id_treino;
  ELSE
    DELETE FROM presenca
    WHERE id_treino = p_id_treino
      AND matricula_aluno = p_matricula_aluno;
  END IF;
END$$

-- ADICIONAR HORARIO FIXO: qualquer professor pode adicionar em qualquer modalidade.
DROP PROCEDURE IF EXISTS sp_adicionar_horario$$
CREATE PROCEDURE sp_adicionar_horario (
  IN p_matricula_professor VARCHAR(20),
  IN p_id_modalidade       INT,
  IN p_grupo               VARCHAR(50),
  IN p_dia_semana          TINYINT,
  IN p_hora_inicio         TIME,
  IN p_hora_fim            TIME,
  IN p_local_treino        VARCHAR(100)
)
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM modalidade
    WHERE id_modalidade = p_id_modalidade
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Modalidade nao encontrada.';
  END IF;

  IF p_hora_inicio IS NULL OR p_dia_semana IS NULL OR p_grupo IS NULL OR p_local_treino IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Preencha os campos obrigatorios do horario.';
  END IF;

  IF p_dia_semana < 1 OR p_dia_semana > 7 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Dia da semana invalido.';
  END IF;

  IF p_hora_fim IS NOT NULL AND p_hora_fim <= p_hora_inicio THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'O horario de termino precisa ser depois do inicio.';
  END IF;

  INSERT INTO horario_fixo (id_modalidade, grupo, dia_semana, hora_inicio, hora_fim, local_treino)
  VALUES (p_id_modalidade, p_grupo, p_dia_semana, p_hora_inicio, p_hora_fim, p_local_treino);
END$$

-- EDITAR HORARIO FIXO: qualquer professor pode editar qualquer horario existente.
DROP PROCEDURE IF EXISTS sp_editar_horario$$
CREATE PROCEDURE sp_editar_horario (
  IN p_id_horario          INT,
  IN p_matricula_professor VARCHAR(20),
  IN p_grupo               VARCHAR(50),
  IN p_dia_semana          TINYINT,
  IN p_hora_inicio         TIME,
  IN p_hora_fim            TIME,
  IN p_local_treino        VARCHAR(100)
)
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM horario_fixo
    WHERE id_horario = p_id_horario
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Horario nao encontrado.';
  END IF;

  IF p_hora_inicio IS NULL OR p_dia_semana IS NULL OR p_grupo IS NULL OR p_local_treino IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Preencha os campos obrigatorios do horario.';
  END IF;

  IF p_dia_semana < 1 OR p_dia_semana > 7 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Dia da semana invalido.';
  END IF;

  IF p_hora_fim IS NOT NULL AND p_hora_fim <= p_hora_inicio THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'O horario de termino precisa ser depois do inicio.';
  END IF;

  UPDATE horario_fixo
  SET grupo        = p_grupo,
      dia_semana   = p_dia_semana,
      hora_inicio  = p_hora_inicio,
      hora_fim     = p_hora_fim,
      local_treino = p_local_treino
  WHERE id_horario = p_id_horario;
END$$

-- EXCLUIR HORARIO FIXO: qualquer professor pode excluir qualquer horario existente.
DROP PROCEDURE IF EXISTS sp_excluir_horario$$
CREATE PROCEDURE sp_excluir_horario (
  IN p_id_horario          INT,
  IN p_matricula_professor VARCHAR(20)
)
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM horario_fixo
    WHERE id_horario = p_id_horario
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Horario nao encontrado.';
  END IF;

  DELETE FROM horario_fixo
  WHERE id_horario = p_id_horario;
END$$

DELIMITER ;

-- Verificacao opcional: deve mostrar as seis procedures recriadas no schema main.
SHOW PROCEDURE STATUS WHERE Db = 'main'
  AND Name IN (
    'sp_criar_treino',
    'sp_excluir_treino',
    'sp_marcar_presenca',
    'sp_adicionar_horario',
    'sp_editar_horario',
    'sp_excluir_horario'
  );
