USE ifrn_sports;

SELECT
    t.id_treino,
    p.nome AS professor,
    m.nome AS modalidade,
    t.data_treino,
    t.horario
FROM treino t
JOIN login_professor p
    ON p.matricula = t.matricula_professor
JOIN modalidade m
    ON m.id_modalidade = t.id_modalidade;
    ON m.id_modalidade = t.id_modalidade;