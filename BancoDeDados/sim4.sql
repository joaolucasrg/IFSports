SELECT
    p.nome,
    m.nome AS modalidade
FROM professor_modalidade pm
JOIN login_professor p
    ON p.matricula = pm.matricula_professor
JOIN modalidade m
    ON m.id_modalidade = pm.id_modalidade;