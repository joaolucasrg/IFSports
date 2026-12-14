
const express = require('express');
const jwt = require('jsonwebtoken');
const conexao = require('../database');

const router = express.Router();

// Verificar se o professor está autenticado
function verificarProfessor(req, res, next) {
    try {
        const token = req.cookies.token;

        if (!token) {
            return res.status(401).json({
                mensagem: 'Faça login novamente.'
            });
        }

        const usuario = jwt.verify(token, process.env.JWT_SECRET);

        if (usuario.tipo !== 'professor') {
            return res.status(403).json({
                mensagem: 'Acesso permitido somente para professores.'
            });
        }

        req.usuario = usuario;
        next();

    } catch (erro) {
        return res.status(401).json({
            mensagem: 'Sessão inválida ou expirada.'
        });
    }
}

// LISTAR TREINOS DO PROFESSOR
router.get('/', verificarProfessor, async (req, res) => {
    try {
        const [treinos] = await conexao.execute(`
            SELECT
                t.id_treino AS id,
                m.nome AS esporte,
                DATE_FORMAT(t.data_treino, '%Y-%m-%d') AS data,
                TIME_FORMAT(t.horario, '%H:%i') AS horario,
                t.cancelado,
                t.comentario,
                (t.matricula_professor = ?) AS meu,
                COUNT(DISTINCT i.matricula_aluno) AS inscritos
            FROM treino t
            INNER JOIN modalidade m
                ON m.id_modalidade = t.id_modalidade
            LEFT JOIN inscricao_treino i
    ON i.id_treino = t.id_treino
            GROUP BY
                t.id_treino,
                m.nome,
                t.data_treino,
                t.horario,
                t.cancelado,
                t.comentario,
                t.matricula_professor
            ORDER BY t.data_treino, t.horario
        `, [req.usuario.matricula]);

        return res.json(treinos);

    } catch (erro) {
        console.error('Erro ao listar treinos:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar os treinos.'
        });
    }
});

// LISTAR TODOS OS ALUNOS ORGANIZADOS POR MODALIDADE
router.get('/alunos', verificarProfessor, async (req, res) => {
    try {
        const [alunos] = await conexao.execute(`
            SELECT
                a.matricula,
                a.nome,
                a.email,
                m.id_modalidade AS idModalidade,
                COALESCE(m.nome, 'Sem modalidade') AS esporte
            FROM login_aluno a
            LEFT JOIN aluno_modalidade am
                ON am.matricula_aluno = a.matricula
            LEFT JOIN modalidade m
                ON m.id_modalidade = am.id_modalidade
            ORDER BY esporte ASC, a.nome ASC
        `);

        return res.json(alunos);

    } catch (erro) {
        console.error('Erro ao listar alunos:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar os alunos.'
        });
    }
});

// CRIAR TREINO


// LISTAR HORÁRIOS FIXOS DO PROFESSOR
router.get('/horarios', verificarProfessor, async (req, res) => {
    try {
        const [horarios] = await conexao.execute(`
            SELECT
                h.id_horario AS id,
                h.modalidade_slug AS modalidade,
                h.esporte,
                h.grupo,
                h.dia_semana,
                CASE h.dia_semana
                    WHEN 1 THEN 'Segunda-feira'
                    WHEN 2 THEN 'Terça-feira'
                    WHEN 3 THEN 'Quarta-feira'
                    WHEN 4 THEN 'Quinta-feira'
                    WHEN 5 THEN 'Sexta-feira'
                    WHEN 6 THEN 'Sábado'
                    WHEN 7 THEN 'Domingo'
                END AS dia,
                h.hora_inicio AS inicio,
                h.hora_fim AS fim,
                h.local_treino AS local
            FROM vw_horarios h
ORDER BY h.id_modalidade, h.dia_semana, h.hora_inicio
        `);

        return res.json(horarios);

    } catch (erro) {
        console.error('Erro ao listar horários fixos:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar os horários fixos.'
        });
    }
});

// ADICIONAR HORÁRIO FIXO
router.post('/horarios', verificarProfessor, async (req, res) => {
    let conexaoReservada;

    try {
        const { modalidade, grupo, dia, inicio, fim, local } = req.body;

        const dias = {
            'Segunda-feira': 1,
            'Terça-feira': 2,
            'Quarta-feira': 3,
            'Quinta-feira': 4,
            'Sexta-feira': 5,
            'Sábado': 6,
            'Domingo': 7
        };

        if (!modalidade || !grupo || !dias[dia] || !inicio || !local) {
            return res.status(400).json({
                mensagem: 'Preencha todos os campos obrigatórios.'
            });
        }

        const [modalidades] = await conexao.execute(`
    SELECT id_modalidade
    FROM modalidade
    WHERE slug = ?
`, [modalidade]);

if (modalidades.length === 0) {
    return res.status(400).json({
        mensagem: 'Modalidade inválida.'
    });
}

        conexaoReservada = await conexao.getConnection();

        await conexaoReservada.query(
            'CALL sp_adicionar_horario(?, ?, ?, ?, ?, ?, ?)',
            [
                req.usuario.matricula,
                modalidades[0].id_modalidade,
                grupo,
                dias[dia],
                inicio,
                fim || null,
                local
            ]
        );

        const [[novoHorario]] = await conexaoReservada.query(
            'SELECT LAST_INSERT_ID() AS id'
        );

        return res.status(201).json({
            mensagem: 'Horário adicionado com sucesso!',
            id: novoHorario.id
        });

    } catch (erro) {
        console.error('Erro ao adicionar horário:', erro);

        return res.status(400).json({
            mensagem: erro.sqlMessage || 'Erro ao adicionar horário.'
        });

    } finally {
        if (conexaoReservada) {
            conexaoReservada.release();
        }
    }
});

// EDITAR HORÁRIO FIXO
router.put('/horarios/:id', verificarProfessor, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { grupo, dia, inicio, fim, local } = req.body;

        const dias = {
            'Segunda-feira': 1,
            'Terça-feira': 2,
            'Quarta-feira': 3,
            'Quinta-feira': 4,
            'Sexta-feira': 5,
            'Sábado': 6,
            'Domingo': 7
        };

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                mensagem: 'ID de horário inválido.'
            });
        }

        if (!grupo || !dias[dia] || !inicio || !local) {
            return res.status(400).json({
                mensagem: 'Preencha todos os campos obrigatórios.'
            });
        }

        await conexao.query(
            'CALL sp_editar_horario(?, ?, ?, ?, ?, ?, ?)',
            [
                id,
                req.usuario.matricula,
                grupo,
                dias[dia],
                inicio,
                fim || null,
                local
            ]
        );

        return res.json({
            mensagem: 'Horário atualizado com sucesso!'
        });

    } catch (erro) {
        console.error('Erro ao editar horário:', erro);

        return res.status(400).json({
            mensagem: erro.sqlMessage || 'Erro ao editar horário.'
        });
    }
});
// CRIAR TREINO
router.post('/', verificarProfessor, async (req, res) => {
    let conexaoReservada;

    try {
        const { modalidade, data, horario } = req.body;

        if (!modalidade || !data || !horario) {
            return res.status(400).json({
                mensagem: 'Preencha todos os campos.'
            });
        }

        conexaoReservada = await conexao.getConnection();

        await conexaoReservada.query(
            'CALL sp_criar_treino(?, ?, ?, ?, @id_treino)',
            [
                req.usuario.matricula,
                Number(modalidade),
                data,
                horario
            ]
        );

        const [resultado] = await conexaoReservada.query(
            'SELECT @id_treino AS id_treino'
        );

        return res.status(201).json({
            mensagem: 'Treino criado com sucesso!',
            id: resultado[0].id_treino
        });

    } catch (erro) {
        console.error('Erro ao criar treino:', erro);

        return res.status(400).json({
            mensagem: erro.sqlMessage || 'Erro ao criar treino.'
        });

    } finally {
        if (conexaoReservada) {
            conexaoReservada.release();
        }
    }
});

// EDITAR UM TREINO COM DATA ESPECÍFICA
router.put('/:id', verificarProfessor, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { data, horario, comentario } = req.body;
        const dataValida = typeof data === 'string'
            && /^\d{4}-\d{2}-\d{2}$/.test(data)
            && new Date(`${data}T00:00:00Z`).toISOString().slice(0, 10) === data;
        if (!Number.isInteger(id) || id <= 0 || !dataValida || !/^([01]\d|2[0-3]):[0-5]\d$/.test(horario || "")) {
            return res.status(400).json({ mensagem: 'Informe uma data e um horário válidos.' });
        }
        const comentarioLimpo = String(comentario || '').trim();
        if (comentarioLimpo.length > 500) {
            return res.status(400).json({ mensagem: 'O comentário deve ter no máximo 500 caracteres.' });
        }
        const [existente] = await conexao.execute(
            'SELECT id_treino, cancelado FROM treino WHERE id_treino = ? AND matricula_professor = ?',
            [id, req.usuario.matricula]
        );
        if (!existente.length) return res.status(404).json({ mensagem: 'Treino não encontrado.' });
        if (Number(existente[0].cancelado) === 1) {
            return res.status(400).json({ mensagem: 'Treinos cancelados não podem ser editados.' });
        }
        await conexao.execute(
            `UPDATE treino SET data_treino = ?, horario = ?, comentario = ?
             WHERE id_treino = ? AND matricula_professor = ?`,
            [data, horario, comentarioLimpo || null, id, req.usuario.matricula]
        );
        return res.json({ mensagem: 'Treino atualizado com sucesso!' });
    } catch (erro) {
        console.error('Erro ao editar treino:', erro);
        return res.status(500).json({ mensagem: 'Não foi possível editar o treino.' });
    }
});

// EXCLUIR TREINO
router.delete('/:id', verificarProfessor, async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                mensagem: 'ID de treino inválido.'
            });
        }

        const [resultado] = await conexao.execute(
            `UPDATE treino SET cancelado = 1
             WHERE id_treino = ? AND matricula_professor = ?`,
            [id, req.usuario.matricula]
        );

        if (!resultado.affectedRows) {
            return res.status(404).json({ mensagem: 'Treino não encontrado.' });
        }

        return res.json({ mensagem: 'Treino cancelado com sucesso!' });

    } catch (erro) {
        console.error('Erro ao excluir treino:', erro);

        return res.status(400).json({
            mensagem: erro.sqlMessage || 'Erro ao excluir treino.'
        });
    }
});



// LISTAR ALUNOS INSCRITOS EM UM TREINO
router.get('/:id/inscritos', verificarProfessor, async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                mensagem: 'ID de treino inválido.'
            });
        }

        // Verifica se o treino pertence ao professor
        const [treinos] = await conexao.execute(`
    SELECT id_treino
    FROM treino
    WHERE id_treino = ?
`, [id]);

        if (treinos.length === 0) {
            return res.status(404).json({
                mensagem: 'Treino não encontrado.'
            });
        }

        // Busca os alunos inscritos
        const [alunos] = await conexao.execute(`
            SELECT
                a.matricula,
                a.nome,
                a.email,
                EXISTS (
                    SELECT 1
                    FROM presenca p
                    WHERE p.id_treino = i.id_treino
                    AND p.matricula_aluno = i.matricula_aluno
                ) AS presente
            FROM inscricao_treino i
            INNER JOIN login_aluno a
                ON a.matricula = i.matricula_aluno
            WHERE i.id_treino = ?
            ORDER BY a.nome ASC
        `, [id]);

        return res.json(alunos);

    } catch (erro) {
        console.error('Erro ao listar alunos inscritos:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar os alunos inscritos.'
        });
    }
});


// REGISTRAR PRESENÇA DE UM ALUNO
router.post('/:id/presenca', verificarProfessor, async (req, res) => {
    try {
        const idTreino = Number(req.params.id);
        const { matricula, presente } = req.body;

        if (!Number.isInteger(idTreino) || idTreino <= 0) {
            return res.status(400).json({
                mensagem: 'ID de treino inválido.'
            });
        }

        if (!matricula || typeof presente !== 'boolean') {
            return res.status(400).json({
                mensagem: 'Informe o aluno e a situação da presença.'
            });
        }

        await conexao.execute(
            'CALL sp_marcar_presenca(?, ?, ?, ?)',
            [
                req.usuario.matricula,
                idTreino,
                matricula,
                presente ? 1 : 0
            ]
        );

        return res.json({
            mensagem: presente
                ? 'Presença registrada com sucesso!'
                : 'Presença removida com sucesso!'
        });

    } catch (erro) {
        console.error('Erro ao registrar presença:', erro);

        return res.status(400).json({
            mensagem: erro.sqlMessage || 'Não foi possível registrar a presença.'
        });
    }
});
// EXCLUIR HORÁRIO FIXO
router.delete('/horarios/:id', verificarProfessor, async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                mensagem: 'ID de horário inválido.'
            });
        }

        await conexao.query(
            'CALL sp_excluir_horario(?, ?)',
            [id, req.usuario.matricula]
        );

        return res.json({
            mensagem: 'Horário excluído com sucesso!'
        });

    } catch (erro) {
        console.error('Erro ao excluir horário:', erro);

        return res.status(400).json({
            mensagem: erro.sqlMessage || 'Erro ao excluir horário.'
        });
    }
});

module.exports = router;
