CREATE DATABASE IF NOT EXISTS ifrn_sports
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE ifrn_sports;
 
CREATE TABLE modalidade (
    id_modalidade INT AUTO_INCREMENT PRIMARY KEY,
    slug VARCHAR(30)  NOT NULL UNIQUE,
    nome VARCHAR(100) NOT NULL UNIQUE
);
 

CREATE TABLE horario_fixo (
    id_horario INT AUTO_INCREMENT PRIMARY KEY,
    id_modalidade INT NOT NULL,
    grupo VARCHAR(50) NULL,
    dia_semana TINYINT NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fim TIME NULL,
    local_treino VARCHAR(100) NULL,
    CHECK (dia_semana BETWEEN 1 AND 7),
    FOREIGN KEY (id_modalidade) REFERENCES modalidade(id_modalidade) ON DELETE CASCADE
);
 

CREATE TABLE login_professor (
    matricula VARCHAR(20) NOT NULL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    email VARCHAR(254) NOT NULL UNIQUE,
    senha_hash VARCHAR(255) NOT NULL,
    foto_3x4 VARCHAR(500) NULL,
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
 
CREATE TABLE professor_modalidade (
    matricula_professor VARCHAR(20) NOT NULL,
    id_modalidade INT NOT NULL,
    PRIMARY KEY (matricula_professor, id_modalidade),
    FOREIGN KEY (matricula_professor) REFERENCES login_professor(matricula) ON DELETE CASCADE,
    FOREIGN KEY (id_modalidade) REFERENCES modalidade(id_modalidade)
);
 

CREATE TABLE login_aluno (
    matricula VARCHAR(20) NOT NULL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    email VARCHAR(254) NOT NULL UNIQUE,
    senha_hash VARCHAR(255) NOT NULL,
    data_de_nascimento DATE NOT NULL,
    cpf VARCHAR(11) NOT NULL UNIQUE,
    numero_telefone VARCHAR(20) NULL,
    foto_rg VARCHAR(500) NULL,
    foto_3x4 VARCHAR(500) NULL,
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
 CREATE TABLE aluno_modalidade (
    matricula_aluno VARCHAR(20) NOT NULL,
    id_modalidade INT NOT NULL,
    PRIMARY KEY (matricula_aluno, id_modalidade),
    FOREIGN KEY (matricula_aluno) REFERENCES login_aluno(matricula) ON DELETE CASCADE,
    FOREIGN KEY (id_modalidade) REFERENCES modalidade(id_modalidade)
);
 

CREATE TABLE treino (
    id_treino INT AUTO_INCREMENT PRIMARY KEY,
    id_modalidade INT NOT NULL,
    matricula_professor VARCHAR(20) NOT NULL,
    data_treino DATE NOT NULL,
    horario TIME NOT NULL,
    cancelado TINYINT(1) NOT NULL DEFAULT 0,
    comentario VARCHAR(500) NULL,
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_treino_data (data_treino, horario),
    FOREIGN KEY (matricula_professor, id_modalidade)
        REFERENCES professor_modalidade(matricula_professor, id_modalidade)
);
 

CREATE TABLE presenca (
    id_treino INT NOT NULL,
    matricula_aluno VARCHAR(20) NOT NULL,
    marcada_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_treino, matricula_aluno),
    FOREIGN KEY (id_treino) REFERENCES treino(id_treino) ON DELETE CASCADE,
    FOREIGN KEY (matricula_aluno) REFERENCES login_aluno(matricula) ON DELETE CASCADE
);
 

CREATE TABLE recuperacao_senha (
    id_recuperacao INT AUTO_INCREMENT PRIMARY KEY,
    tipo ENUM('aluno', 'professor') NOT NULL,
    matricula VARCHAR(20) NOT NULL,
    codigo_hash CHAR(64) NOT NULL,
    expira_em DATETIME NOT NULL,
    tentativas TINYINT NOT NULL DEFAULT 0,
    usado BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_recuperacao (tipo, matricula)
);

 

CREATE VIEW vw_treinos AS
SELECT t.id_treino,
       m.slug AS modalidade_slug,
       m.nome AS esporte,
       t.data_treino,
       TIME_FORMAT(t.horario, '%H:%i') AS horario,
       TIMESTAMP(t.data_treino, t.horario) AS inicio,
       t.matricula_professor,
       COUNT(p.matricula_aluno) AS presentes
FROM treino t
JOIN modalidade m ON m.id_modalidade = t.id_modalidade
LEFT JOIN presenca p ON p.id_treino = t.id_treino
GROUP BY t.id_treino, m.slug, m.nome, t.data_treino, t.horario, t.matricula_professor;
 

CREATE VIEW vw_aluno_ve_professor AS
SELECT am.matricula_aluno,
       m.nome AS modalidade,
       p.matricula AS matricula_professor,
       p.nome AS nome_professor,
       p.email AS email_professor,
       p.foto_3x4 AS foto_professor
FROM aluno_modalidade am
JOIN modalidade m ON m.id_modalidade = am.id_modalidade
JOIN professor_modalidade pm ON pm.id_modalidade = am.id_modalidade
JOIN login_professor p ON p.matricula = pm.matricula_professor;
 

CREATE VIEW vw_professor_ve_alunos AS
SELECT pm.matricula_professor,
       a.matricula, a.nome, a.email, a.cpf,
       a.data_de_nascimento, a.numero_telefone,
       a.foto_rg, a.foto_3x4,
       m.nome AS modalidade
FROM professor_modalidade pm
JOIN aluno_modalidade am ON am.id_modalidade = pm.id_modalidade
JOIN login_aluno a ON a.matricula = am.matricula_aluno
JOIN modalidade m ON m.id_modalidade = pm.id_modalidade;
 

INSERT INTO modalidade (slug, nome) VALUES
('futsal',        'Futsal'),
('futebol',       'Futebol Society'),
('handebol',      'Handebol'),
('basquete',      'Basquete'),
('volei',         'Vôlei'),
('natacao',       'Natação'),
('atletismo',     'Atletismo'),
('tenis-de-mesa', 'Tênis de mesa');
 

INSERT INTO horario_fixo (id_modalidade, grupo, dia_semana, hora_inicio, hora_fim, local_treino) VALUES
((SELECT id_modalidade FROM modalidade WHERE slug = 'basquete'), 'Manhã', 5, '07:00', '08:30', 'Ginásio IFCN'),
((SELECT id_modalidade FROM modalidade WHERE slug = 'basquete'), 'Tarde', 3, '13:00', '14:30', 'Ginásio IFCN'),
((SELECT id_modalidade FROM modalidade WHERE slug = 'basquete'), 'Tarde', 4, '13:00', '14:30', 'Ginásio IFCN'),
((SELECT id_modalidade FROM modalidade WHERE slug = 'futsal'), 'Masculino', 4, '20:00', '21:45', 'Ginásio IFCN'),
((SELECT id_modalidade FROM modalidade WHERE slug = 'futsal'), 'Masculino', 5, '20:00', '21:45', 'Ginásio IFCN'),
((SELECT id_modalidade FROM modalidade WHERE slug = 'futsal'), 'Feminino', 1, '12:00', NULL, 'Ginásio IFCN'),
((SELECT id_modalidade FROM modalidade WHERE slug = 'futsal'), 'Feminino', 3, '12:00', NULL, 'Ginásio IFCN'),
((SELECT id_modalidade FROM modalidade WHERE slug = 'handebol'), 'Noite', 3, '18:00', '20:00', 'Ginásio IFCN'),
((SELECT id_modalidade FROM modalidade WHERE slug = 'handebol'), 'Noite', 4, '18:00', '20:00', 'Ginásio IFCN'),
((SELECT id_modalidade FROM modalidade WHERE slug = 'handebol'), 'Noite', 5, '18:00', '20:00', 'Ginásio IFCN');
 

-- CREATE USER 'site_ifrn'@'localhost' IDENTIFIED BY 'troque_por_uma_senha_forte';
-- GRANT SELECT, INSERT, UPDATE ON ifrn_sports.* TO 'site_ifrn'@'localhost';
-- GRANT DELETE ON ifrn_sports.treino              TO 'site_ifrn'@'localhost';
-- GRANT DELETE ON ifrn_sports.presenca            TO 'site_ifrn'@'localhost';
-- GRANT DELETE ON ifrn_sports.aluno_modalidade    TO 'site_ifrn'@'localhost';
-- GRANT DELETE ON ifrn_sports.horario_fixo        TO 'site_ifrn'@'localhost';
-- GRANT DELETE ON ifrn_sports.recuperacao_senha   TO 'site_ifrn'@'localhost';
 

-- INSERT INTO login_professor (matricula, nome, email, senha_hash)
-- VALUES ('20260002', 'Carlos Silva', 'carlos@ifrn.edu.br', '<hash bcrypt>');
-- INSERT INTO professor_modalidade (matricula_professor, id_modalidade)
-- SELECT '20260002', id_modalidade FROM modalidade WHERE slug IN ('futsal', 'volei');