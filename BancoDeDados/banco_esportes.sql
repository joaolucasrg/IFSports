-- =====================================================
-- iFSports - PÓS-LOGIN, sobre o script de login do ifrn_sports
-- Não cria nem apaga tabelas: só views, procedures e permissões.
-- =====================================================
USE ifrn_sports;

-- =====================================================
-- VIEWS - ALUNO
-- =====================================================
ALTER TABLE login_aluno
MODIFY COLUMN cpf VARCHAR(14) NOT NULL;
-- Meus dados (perfil do aluno, sem a senha)
CREATE OR REPLACE VIEW vw_perfil_aluno AS
SELECT matricula, nome, email, data_de_nascimento, cpf,
       numero_telefone, foto_rg, foto_3x4, criado_em
FROM login_aluno;

-- Meus esportes (filtrar por matricula_aluno)
CREATE OR REPLACE VIEW vw_meus_esportes_aluno AS
SELECT am.matricula_aluno, m.id_modalidade, m.slug AS modalidade_slug, m.nome AS esporte
FROM aluno_modalidade am
JOIN modalidade m ON m.id_modalidade = am.id_modalidade;

-- Ver Treinos: todos os treinos das modalidades do aluno, com a presença dele
CREATE OR REPLACE VIEW vw_treinos_aluno AS
SELECT am.matricula_aluno,
       t.id_treino,
       m.slug AS modalidade_slug,
       m.nome AS esporte,
       t.data_treino,
       TIME_FORMAT(t.horario, '%H:%i') AS horario,
       TIMESTAMP(t.data_treino, t.horario) AS inicio,
       t.matricula_professor,
       lp.nome AS nome_professor,
       EXISTS (SELECT 1 FROM presenca p
               WHERE p.id_treino = t.id_treino
                 AND p.matricula_aluno = am.matricula_aluno) AS presente
FROM aluno_modalidade am
JOIN treino t           ON t.id_modalidade = am.id_modalidade
JOIN modalidade m       ON m.id_modalidade = t.id_modalidade
JOIN login_professor lp ON lp.matricula    = t.matricula_professor;

-- Próximos treinos do aluno (seção "Próximos treinos" e agenda)
CREATE OR REPLACE VIEW vw_proximos_treinos_aluno AS
SELECT * FROM vw_treinos_aluno
WHERE inicio >= NOW();

-- Dias, horários e local de cada modalidade ("Ver horários" / "Editar horários")
-- Convenção do dia_semana: 1 = segunda ... 7 = domingo
CREATE OR REPLACE VIEW vw_horarios AS
SELECT h.id_horario,
       h.id_modalidade,
       m.slug AS modalidade_slug,
       m.nome AS esporte,
       h.grupo,
       h.dia_semana,
       CASE h.dia_semana
         WHEN 1 THEN 'Segunda' WHEN 2 THEN 'Terça' WHEN 3 THEN 'Quarta'
         WHEN 4 THEN 'Quinta'  WHEN 5 THEN 'Sexta' WHEN 6 THEN 'Sábado'
         WHEN 7 THEN 'Domingo'
       END AS dia_nome,
       TIME_FORMAT(h.hora_inicio, '%H:%i') AS hora_inicio,
       TIME_FORMAT(h.hora_fim, '%H:%i')    AS hora_fim,
       h.local_treino
FROM horario_fixo h
JOIN modalidade m ON m.id_modalidade = h.id_modalidade;

-- =====================================================
-- VIEWS - PROFESSOR
-- =====================================================

-- Modalidades do professor (início do professor e lista do "Criar treino")
CREATE OR REPLACE VIEW vw_modalidades_professor AS
SELECT pm.matricula_professor, m.id_modalidade, m.slug AS modalidade_slug, m.nome AS esporte
FROM professor_modalidade pm
JOIN modalidade m ON m.id_modalidade = pm.id_modalidade;

-- Próximos treinos do professor (filtrar por matricula_professor)
CREATE OR REPLACE VIEW vw_proximos_treinos_professor AS
SELECT * FROM vw_treinos
WHERE inicio >= NOW();

-- Contadores do Painel do Treinador (recalculados a cada consulta)
CREATE OR REPLACE VIEW vw_contadores_professor AS
SELECT lp.matricula AS matricula_professor,
       (SELECT COUNT(*) FROM professor_modalidade pm
         WHERE pm.matricula_professor = lp.matricula) AS total_modalidades,
       (SELECT COUNT(*) FROM treino t
         WHERE t.matricula_professor = lp.matricula) AS total_treinos,
       (SELECT COUNT(*) FROM treino t
         WHERE t.matricula_professor = lp.matricula
           AND TIMESTAMP(t.data_treino, t.horario) >= NOW()) AS treinos_futuros,
       (SELECT COUNT(*) FROM treino t
         WHERE t.matricula_professor = lp.matricula
           AND TIMESTAMP(t.data_treino, t.horario) < NOW()) AS treinos_realizados,
       (SELECT COUNT(*) FROM presenca p
         JOIN treino t ON t.id_treino = p.id_treino
         WHERE t.matricula_professor = lp.matricula) AS total_presencas
FROM login_professor lp;

-- Lista para marcar presença: todos os alunos da modalidade do treino, com a marcação atual
CREATE OR REPLACE VIEW vw_chamada_treino AS
SELECT t.id_treino,
       t.matricula_professor,
       am.matricula_aluno,
       la.nome AS nome_aluno,
       EXISTS (SELECT 1 FROM presenca p
               WHERE p.id_treino = t.id_treino
                 AND p.matricula_aluno = am.matricula_aluno) AS presente
FROM treino t
JOIN aluno_modalidade am ON am.id_modalidade = t.id_modalidade
JOIN login_aluno la      ON la.matricula     = am.matricula_aluno;

-- =====================================================
-- PROCEDURES (o que as telas fazem)
-- =====================================================
DELIMITER $$

-- Criar treino ("Criar treino" -> "Treino criado com sucesso")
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
      SET MESSAGE_TEXT = 'Preencha modalidade, data e horário.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM professor_modalidade
    WHERE matricula_professor = p_matricula_professor
      AND id_modalidade = p_id_modalidade
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Você não leciona esta modalidade.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM treino
    WHERE id_modalidade = p_id_modalidade
      AND data_treino = p_data_treino
      AND horario = p_horario
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Já existe treino desta modalidade nesse dia e horário.';
  END IF;

  INSERT INTO treino (id_modalidade, matricula_professor, data_treino, horario)
  VALUES (p_id_modalidade, p_matricula_professor, p_data_treino, p_horario);

  SET p_id_treino = LAST_INSERT_ID();
END$$

-- Excluir treino ("Excluir" em Meus treinos). Só o professor que criou.
-- As presenças são apagadas junto (ON DELETE CASCADE).
DROP PROCEDURE IF EXISTS sp_excluir_treino$$
CREATE PROCEDURE sp_excluir_treino (
  IN p_id_treino           INT,
  IN p_matricula_professor VARCHAR(20)
)
BEGIN
  DELETE FROM treino
  WHERE id_treino = p_id_treino
    AND matricula_professor = p_matricula_professor;

  IF ROW_COUNT() = 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Treino não encontrado para este professor.';
  END IF;
END$$

-- Marcar ou desmarcar presença (o fluxo não mostra essa tela; use com vw_chamada_treino)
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
      AND t.matricula_professor = p_matricula_professor
      AND am.matricula_aluno = p_matricula_aluno
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Treino não é deste professor, ou o aluno não pratica a modalidade.';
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

-- Adicionar horário ("Editar horários" -> novo dia, hora e local)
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
    SELECT 1 FROM professor_modalidade
    WHERE matricula_professor = p_matricula_professor
      AND id_modalidade = p_id_modalidade
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Você não leciona esta modalidade.';
  END IF;

  IF p_hora_fim IS NOT NULL AND p_hora_fim <= p_hora_inicio THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'O horário de término precisa ser depois do início.';
  END IF;

  INSERT INTO horario_fixo (id_modalidade, grupo, dia_semana, hora_inicio, hora_fim, local_treino)
  VALUES (p_id_modalidade, p_grupo, p_dia_semana, p_hora_inicio, p_hora_fim, p_local_treino);
END$$

-- Editar horário (grava todos os campos; hora_fim NULL = sem término)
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
    FROM horario_fixo h
    JOIN professor_modalidade pm ON pm.id_modalidade = h.id_modalidade
    WHERE h.id_horario = p_id_horario
      AND pm.matricula_professor = p_matricula_professor
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Horário não encontrado, ou você não leciona esta modalidade.';
  END IF;

  IF p_hora_fim IS NOT NULL AND p_hora_fim <= p_hora_inicio THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'O horário de término precisa ser depois do início.';
  END IF;

  UPDATE horario_fixo
  SET grupo        = p_grupo,
      dia_semana   = p_dia_semana,
      hora_inicio  = p_hora_inicio,
      hora_fim     = p_hora_fim,
      local_treino = p_local_treino
  WHERE id_horario = p_id_horario;
END$$

-- Excluir horário
DROP PROCEDURE IF EXISTS sp_excluir_horario$$
CREATE PROCEDURE sp_excluir_horario (
  IN p_id_horario          INT,
  IN p_matricula_professor VARCHAR(20)
)
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM horario_fixo h
    JOIN professor_modalidade pm ON pm.id_modalidade = h.id_modalidade
    WHERE h.id_horario = p_id_horario
      AND pm.matricula_professor = p_matricula_professor
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Horário não encontrado, ou você não leciona esta modalidade.';
  END IF;

  DELETE FROM horario_fixo WHERE id_horario = p_id_horario;
END$$

-- Editar um campo de "Meus dados" do aluno.
-- Passe NULL nos campos que NÃO mudam. A matrícula não é editável.
-- A senha atual é conferida pela aplicação antes desta chamada.
DROP PROCEDURE IF EXISTS sp_atualizar_dados_aluno$$
CREATE PROCEDURE sp_atualizar_dados_aluno (
  IN p_matricula          VARCHAR(20),
  IN p_nome               VARCHAR(150),
  IN p_email              VARCHAR(254),
  IN p_data_de_nascimento DATE,
  IN p_cpf                VARCHAR(11),
  IN p_numero_telefone    VARCHAR(20),
  IN p_foto_rg            VARCHAR(500),
  IN p_foto_3x4           VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR 1062
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'E-mail ou CPF já cadastrado em outra conta.';

  IF NOT EXISTS (SELECT 1 FROM login_aluno WHERE matricula = p_matricula) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Aluno não encontrado.';
  END IF;

  UPDATE login_aluno
  SET nome               = COALESCE(p_nome,               nome),
      email              = COALESCE(p_email,              email),
      data_de_nascimento = COALESCE(p_data_de_nascimento, data_de_nascimento),
      cpf                = COALESCE(p_cpf,                cpf),
      numero_telefone    = COALESCE(p_numero_telefone,    numero_telefone),
      foto_rg            = COALESCE(p_foto_rg,            foto_rg),
      foto_3x4           = COALESCE(p_foto_3x4,           foto_3x4)
  WHERE matricula = p_matricula;
END$$

-- Trocar a senha do aluno (o hash é gerado pela aplicação)
DROP PROCEDURE IF EXISTS sp_alterar_senha_aluno$$
CREATE PROCEDURE sp_alterar_senha_aluno (
  IN p_matricula  VARCHAR(20),
  IN p_senha_hash VARCHAR(255)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM login_aluno WHERE matricula = p_matricula) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Aluno não encontrado.';
  END IF;

  UPDATE login_aluno
  SET senha_hash = p_senha_hash
  WHERE matricula = p_matricula;
END$$

DELIMITER ;

-- =====================================================
-- PERMISSÃO PARA O SITE
-- Descomente junto com os GRANTs que você já criou
-- =====================================================
-- GRANT EXECUTE ON ifrn_sports.* TO 'site_ifrn'@'localhost';