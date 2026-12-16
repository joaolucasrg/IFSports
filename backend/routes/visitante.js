
const express = require('express');
const conexao = require('../database');

const router = express.Router();

// Rotas públicas da página do visitante (não exigem login).
// Só LEITURA dos horários fixos das modalidades.

// LISTAR HORÁRIOS FIXOS DAS MODALIDADES
router.get('/horarios', async (req, res) => {
    try {
        const [horarios] = await conexao.execute(`
            SELECT
                h.id_horario AS id,
                h.id_modalidade AS idModalidade,
                h.modalidade_slug AS modalidade,
                h.esporte,
                h.grupo,
                CASE h.dia_semana
                    WHEN 1 THEN 'Segunda-feira'
                    WHEN 2 THEN 'Terça-feira'
                    WHEN 3 THEN 'Quarta-feira'
                    WHEN 4 THEN 'Quinta-feira'
                    WHEN 5 THEN 'Sexta-feira'
                    WHEN 6 THEN 'Sábado'
                    WHEN 7 THEN 'Domingo'
                END AS dia,
                TIME_FORMAT(h.hora_inicio, '%H:%i') AS inicio,
                TIME_FORMAT(h.hora_fim, '%H:%i') AS fim,
                h.local_treino AS local
            FROM vw_horarios h
            ORDER BY
                h.id_modalidade,
                h.grupo,
                h.dia_semana,
                h.hora_inicio
        `);

        return res.json(horarios);

    } catch (erro) {
        console.error('Erro ao carregar horários do visitante:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar os horários.'
        });
    }
});

module.exports = router;
