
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
                lp.nome AS nome_professor,
                (t.matricula_professor = ?) AS meu,
                COUNT(DISTINCT i.matricula_aluno) AS inscritos
            FROM treino t
            INNER JOIN modalidade m
                ON m.id_modalidade = t.id_modalidade
                LEFT JOIN login_professor lp
    ON lp.matricula = t.matricula_professor
            LEFT JOIN inscricao_treino i
    ON i.id_treino = t.id_treino
            GROUP BY
                t.id_treino,
                m.nome,
                t.data_treino,
                t.horario,
                t.cancelado,
                t.comentario,
                t.matricula_professor, 
                lp.nome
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


// LISTAR CANCELAMENTOS DOS PRÓXIMOS 7 DIAS
router.get('/horarios/cancelamentos', verificarProfessor, async (req, res) => {
    try {
        const [cancelamentos] = await conexao.execute(`
            SELECT
                c.id_horario AS idHorario,
                DATE_FORMAT(c.data_treino, '%Y-%m-%d') AS data,
                c.motivo,
                p.nome AS nomeProfessor
            FROM cancelamento_horario c
            INNER JOIN login_professor p
                ON p.matricula = c.matricula_professor
            WHERE c.data_treino BETWEEN CURDATE()
                AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)
        `);

        res.set('Cache-Control', 'no-store');
        return res.json(cancelamentos);

    } catch (erro) {
        console.error('Erro ao listar cancelamentos:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar cancelamentos.'
        });
    }
});

// CANCELAR UMA OCORRÊNCIA DE HORÁRIO FIXO
router.post('/horarios/:id/cancelar', verificarProfessor, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { data } = req.body;
        const motivo = String(req.body.motivo || '').trim();

        if (!Number.isInteger(id) || id <= 0 ||
            typeof data !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}$/.test(data) ||
            new Date(`${data}T00:00:00Z`).toISOString().slice(0, 10) !== data) {
            return res.status(400).json({
                mensagem: 'Horário ou data inválidos.'
            });
        }

        if (motivo.length > 500) {
            return res.status(400).json({
                mensagem: 'O motivo deve ter no máximo 500 caracteres.'
            });
        }

        const [horarios] = await conexao.execute(`
            SELECT id_horario, dia_semana
            FROM horario_fixo
            WHERE id_horario = ?
        `, [id]);

        if (!horarios.length) {
            return res.status(404).json({
                mensagem: 'Horário não encontrado.'
            });
        }

        const diaInformado = new Date(`${data}T00:00:00Z`).getUTCDay() || 7;

        if (diaInformado !== Number(horarios[0].dia_semana)) {
            return res.status(400).json({
                mensagem: 'A data não corresponde ao dia desse horário.'
            });
        }

        await conexao.execute(`
            INSERT INTO cancelamento_horario
                (id_horario, data_treino, matricula_professor, motivo)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                matricula_professor = VALUES(matricula_professor),
                motivo = VALUES(motivo)
        `, [
            id,
            data,
            req.usuario.matricula,
            motivo || null
        ]);

        return res.json({
            mensagem: 'Treino cancelado com sucesso!'
        });

    } catch (erro) {
        console.error('Erro ao cancelar horário:', erro);

        return res.status(500).json({
            mensagem: 'Não foi possível cancelar o treino.'
        });
    }
});


// LISTAR AJUSTES (EDIÇÕES POR DATA) DOS PRÓXIMOS 7 DIAS
router.get('/horarios/ajustes', verificarProfessor, async (req, res) => {
    try {
        const [ajustes] = await conexao.execute(`
            SELECT
                a.id_horario AS idHorario,
                DATE_FORMAT(a.data_treino, '%Y-%m-%d') AS data,
                TIME_FORMAT(a.hora_inicio, '%H:%i') AS inicio,
                TIME_FORMAT(a.hora_fim, '%H:%i') AS fim,
                a.local_treino AS local,
                a.comentario
            FROM ajuste_horario a
            WHERE a.data_treino BETWEEN CURDATE()
                AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)
        `);

        res.set('Cache-Control', 'no-store');
        return res.json(ajustes);

    } catch (erro) {
        console.error('Erro ao listar ajustes:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar as edições dos treinos.'
        });
    }
});

// EDITAR UMA OCORRÊNCIA (DATA) DE UM HORÁRIO FIXO
// Vale só para aquele dia: o horário semanal da modalidade não muda.
router.put('/horarios/:id/ocorrencia', verificarProfessor, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { data, inicio, fim, local, comentario } = req.body;
        const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
        const dataValida = typeof data === 'string'
            && /^\d{4}-\d{2}-\d{2}$/.test(data)
            && new Date(`${data}T00:00:00Z`).toISOString().slice(0, 10) === data;

        if (!Number.isInteger(id) || id <= 0 || !dataValida) {
            return res.status(400).json({ mensagem: 'Horário ou data inválidos.' });
        }

        if (!HORA.test(inicio || '') || (fim && (!HORA.test(fim) || fim <= inicio))) {
            return res.status(400).json({
                mensagem: 'Informe um horário válido (o término deve ser depois do início).'
            });
        }

        const localLimpo = String(local || '').trim();
        const comentarioLimpo = String(comentario || '').trim();

        if (localLimpo.length > 100) {
            return res.status(400).json({ mensagem: 'O local deve ter no máximo 100 caracteres.' });
        }

        if (comentarioLimpo.length > 500) {
            return res.status(400).json({ mensagem: 'O comentário deve ter no máximo 500 caracteres.' });
        }

        const [horarios] = await conexao.execute(`
            SELECT
                dia_semana,
                TIME_FORMAT(hora_inicio, '%H:%i') AS inicio,
                TIME_FORMAT(hora_fim, '%H:%i') AS fim,
                local_treino AS local
            FROM horario_fixo
            WHERE id_horario = ?
        `, [id]);

        if (!horarios.length) {
            return res.status(404).json({ mensagem: 'Horário não encontrado.' });
        }

        const base = horarios[0];

        if ((new Date(`${data}T00:00:00Z`).getUTCDay() || 7) !== Number(base.dia_semana)) {
            return res.status(400).json({ mensagem: 'A data não corresponde ao dia desse horário.' });
        }

        const [cancelados] = await conexao.execute(
            'SELECT 1 FROM cancelamento_horario WHERE id_horario = ? AND data_treino = ?',
            [id, data]
        );

        if (cancelados.length) {
            return res.status(400).json({ mensagem: 'Treinos cancelados não podem ser editados.' });
        }

        // Nada diferente do horário fixo e sem comentário: remove o ajuste
        const igualAoFixo = inicio === base.inicio
            && (fim || null) === (base.fim || null)
            && (localLimpo || null) === (base.local || null);

        if (igualAoFixo && !comentarioLimpo) {
            await conexao.execute(
                'DELETE FROM ajuste_horario WHERE id_horario = ? AND data_treino = ?',
                [id, data]
            );

            return res.json({ mensagem: 'Treino atualizado com sucesso!' });
        }

        await conexao.execute(`
            INSERT INTO ajuste_horario
                (id_horario, data_treino, hora_inicio, hora_fim,
                 local_treino, comentario, matricula_professor)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                hora_inicio = VALUES(hora_inicio),
                hora_fim = VALUES(hora_fim),
                local_treino = VALUES(local_treino),
                comentario = VALUES(comentario),
                matricula_professor = VALUES(matricula_professor)
        `, [
            id,
            data,
            inicio,
            fim || null,
            localLimpo || null,
            comentarioLimpo || null,
            req.usuario.matricula
        ]);

        return res.json({ mensagem: 'Treino atualizado com sucesso!' });

    } catch (erro) {
        console.error('Erro ao editar ocorrência do horário:', erro);

        return res.status(500).json({ mensagem: 'Não foi possível editar o treino.' });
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
`, [modalidade === 'tenismesa' || modalidade === 'tenisdemesa' ? 'tenis-de-mesa' : modalidade]);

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


/* =====================================
   SISTEMA DE FREQUÊNCIA DOS ATLETAS
   ===================================== */

// LISTAR MODALIDADES
router.get('/frequencia/modalidades', verificarProfessor, async (req, res) => {
    try {
        const [modalidades] = await conexao.execute(`
            SELECT
                m.id_modalidade AS id,
                m.nome,
                m.slug,
                COUNT(DISTINCT am.matricula_aluno) AS totalAtletas
            FROM modalidade m
            INNER JOIN aluno_modalidade am
                ON am.id_modalidade = m.id_modalidade
            GROUP BY m.id_modalidade, m.nome, m.slug
            ORDER BY m.nome ASC
        `);

        res.set('Cache-Control', 'no-store');
        return res.json(modalidades);

    } catch (erro) {
        console.error('Erro ao listar modalidades:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar modalidades.'
        });
    }
});


// CARREGAR PLANILHA DE FREQUÊNCIA
router.get('/frequencia/:idModalidade', verificarProfessor, async (req, res) => {
    try {
        const id = Number(req.params.idModalidade);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                mensagem: 'Modalidade inválida.'
            });
        }

        const [modalidades] = await conexao.execute(`
            SELECT id_modalidade AS id, nome, slug
            FROM modalidade
            WHERE id_modalidade = ?
        `, [id]);

        if (!modalidades.length) {
            return res.status(404).json({
                mensagem: 'Modalidade não encontrada.'
            });
        }

        // ALUNOS E TOTAL DE FALTAS
        const [alunos] = await conexao.execute(`
            SELECT
                a.matricula,
                a.nome,
                COALESCE(SUM(f.faltou), 0) AS faltas
            FROM aluno_modalidade am
            INNER JOIN login_aluno a
                ON a.matricula = am.matricula_aluno
            LEFT JOIN frequencia_sessao s
                ON s.id_modalidade = am.id_modalidade
            LEFT JOIN frequencia_treino f
                ON f.id_sessao = s.id_sessao
                AND f.matricula_aluno = a.matricula
            WHERE am.id_modalidade = ?
            GROUP BY a.matricula, a.nome
            ORDER BY a.nome ASC
        `, [id]);

        // SESSÕES JÁ SALVAS
        const [sessoes] = await conexao.execute(`
            SELECT
                id_sessao AS idSessao,
                id_horario AS idHorario,
                id_treino AS idTreino,
                DATE_FORMAT(data_treino, '%Y-%m-%d') AS data,
                DATE_FORMAT(data_treino, '%d/%m/%Y') AS dataFormatada,
                TIME_FORMAT(horario, '%H:%i') AS horario
            FROM frequencia_sessao
            WHERE id_modalidade = ?
            ORDER BY data_treino DESC, horario DESC
        `, [id]);

        // VALORES 0 E 1 DE CADA ALUNO
        const [frequencias] = await conexao.execute(`
            SELECT
                f.id_sessao AS idSessao,
                f.matricula_aluno AS matricula,
                f.faltou
            FROM frequencia_treino f
            INNER JOIN frequencia_sessao s
                ON s.id_sessao = f.id_sessao
            WHERE s.id_modalidade = ?
        `, [id]);

        // HORÁRIOS SEMANAIS
        const [horarios] = await conexao.execute(`
            SELECT
                id_horario AS id,
                dia_semana AS diaSemana,
                TIME_FORMAT(hora_inicio, '%H:%i:%s') AS horario
            FROM horario_fixo
            WHERE id_modalidade = ?
            ORDER BY dia_semana, hora_inicio
        `, [id]);

        // CANCELAMENTOS DE HORÁRIOS SEMANAIS
        const [cancelamentos] = await conexao.execute(`
            SELECT
                c.id_horario AS idHorario,
                DATE_FORMAT(c.data_treino, '%Y-%m-%d') AS data
            FROM cancelamento_horario c
            INNER JOIN horario_fixo h
                ON h.id_horario = c.id_horario
            WHERE h.id_modalidade = ?
        `, [id]);

        // TREINOS COM DATA ESPECÍFICA AINDA SEM FREQUÊNCIA
        const [treinosPendentes] = await conexao.execute(`
            SELECT
                t.id_treino AS idTreino,
                DATE_FORMAT(t.data_treino, '%Y-%m-%d') AS data,
                TIME_FORMAT(t.horario, '%H:%i:%s') AS horario
            FROM treino t
            LEFT JOIN frequencia_sessao s
                ON s.id_treino = t.id_treino
            WHERE t.id_modalidade = ?
              AND t.cancelado = 0
              AND t.data_treino BETWEEN
                    DATE_SUB(CURDATE(), INTERVAL 30 DAY)
                    AND DATE_ADD(CURDATE(), INTERVAL 14 DAY)
              AND s.id_sessao IS NULL
            ORDER BY t.data_treino DESC, t.horario DESC
        `, [id]);

        res.set('Cache-Control', 'no-store');

        return res.json({
            modalidade: modalidades[0],
            alunos,
            sessoes,
            frequencias,
            horarios,
            cancelamentos,
            treinosPendentes
        });

    } catch (erro) {
        console.error('Erro ao carregar frequência:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar frequência.'
        });
    }
});


// SALVAR FREQUÊNCIA DO TREINO
router.put('/frequencia/salvar', verificarProfessor, async (req, res) => {
    let conexaoTransacao;

    try {
        const idModalidade = Number(req.body.idModalidade);
        const idHorario = req.body.idHorario
            ? Number(req.body.idHorario)
            : null;
        const idTreino = req.body.idTreino
            ? Number(req.body.idTreino)
            : null;

        const frequencias = req.body.frequencias;

        if (
            !Number.isInteger(idModalidade) ||
            idModalidade <= 0 ||
            (!!idHorario === !!idTreino) ||
            !Array.isArray(frequencias) ||
            frequencias.length > 1000
        ) {
            return res.status(400).json({
                mensagem: 'Dados da frequência inválidos.'
            });
        }

        let dataTreino;
        let horarioTreino;

        if (idHorario) {
            dataTreino = String(req.body.data || '');

            if (!/^\d{4}-\d{2}-\d{2}$/.test(dataTreino)) {
                return res.status(400).json({
                    mensagem: 'Data inválida.'
                });
            }

            const dataValida = new Date(`${dataTreino}T00:00:00Z`);

            if (
                Number.isNaN(dataValida.getTime()) ||
                dataValida.toISOString().slice(0, 10) !== dataTreino
            ) {
                return res.status(400).json({
                    mensagem: 'Data inválida.'
                });
            }

            const [horarios] = await conexao.execute(`
                SELECT
                    id_modalidade,
                    dia_semana,
                    TIME_FORMAT(hora_inicio, '%H:%i:%s') AS horario
                FROM horario_fixo
                WHERE id_horario = ?
                  AND id_modalidade = ?
            `, [idHorario, idModalidade]);

            if (!horarios.length) {
                return res.status(404).json({
                    mensagem: 'Horário semanal não encontrado.'
                });
            }

            const diaSemana = dataValida.getUTCDay() || 7;

            if (diaSemana !== Number(horarios[0].dia_semana)) {
                return res.status(400).json({
                    mensagem: 'A data não corresponde ao dia do horário.'
                });
            }

            const [cancelados] = await conexao.execute(`
                SELECT id_cancelamento
                FROM cancelamento_horario
                WHERE id_horario = ?
                  AND data_treino = ?
            `, [idHorario, dataTreino]);

            if (cancelados.length) {
                return res.status(400).json({
                    mensagem: 'Este treino foi cancelado.'
                });
            }

            horarioTreino = horarios[0].horario;

        } else {
            const [treinos] = await conexao.execute(`
                SELECT
                    id_modalidade,
                    DATE_FORMAT(data_treino, '%Y-%m-%d') AS data,
                    TIME_FORMAT(horario, '%H:%i:%s') AS horario
                FROM treino
                WHERE id_treino = ?
                  AND id_modalidade = ?
                  AND cancelado = 0
            `, [idTreino, idModalidade]);

            if (!treinos.length) {
                return res.status(404).json({
                    mensagem: 'Treino não encontrado ou cancelado.'
                });
            }

            dataTreino = treinos[0].data;
            horarioTreino = treinos[0].horario;
        }

        // Não permitir salvar frequência antes do fim do treino.
        const [situacao] = await conexao.execute(`
            SELECT TIMESTAMP(?, ?) <= NOW() AS realizado
        `, [dataTreino, horarioTreino]);

        if (!Number(situacao[0].realizado)) {
            return res.status(400).json({
                mensagem: 'A frequência só pode ser salva após o início do treino.'
            });
        }

        // Conferir os alunos inscritos na modalidade.
        const [alunos] = await conexao.execute(`
            SELECT matricula_aluno
            FROM aluno_modalidade
            WHERE id_modalidade = ?
        `, [idModalidade]);

        const permitidos = new Set(
            alunos.map(a => a.matricula_aluno)
        );

        const recebidos = new Set();

        for (const item of frequencias) {
            const matricula = String(item.matricula || '').trim();
            const faltou = Number(item.faltou);

            if (
                !permitidos.has(matricula) ||
                ![0, 1].includes(faltou) ||
                recebidos.has(matricula)
            ) {
                return res.status(400).json({
                    mensagem: 'Existe uma frequência inválida na lista.'
                });
            }

            recebidos.add(matricula);
        }

        conexaoTransacao = await conexao.getConnection();

        await conexaoTransacao.beginTransaction();

        // Criar a sessão ou localizar a sessão já existente.
        if (idHorario) {
            await conexaoTransacao.execute(`
                INSERT INTO frequencia_sessao
                    (id_modalidade, id_horario, id_treino, data_treino, horario)
                VALUES (?, ?, NULL, ?, ?)
                ON DUPLICATE KEY UPDATE id_sessao = LAST_INSERT_ID(id_sessao)
            `, [
                idModalidade,
                idHorario,
                dataTreino,
                horarioTreino
            ]);
        } else {
            await conexaoTransacao.execute(`
                INSERT INTO frequencia_sessao
                    (id_modalidade, id_horario, id_treino, data_treino, horario)
                VALUES (?, NULL, ?, ?, ?)
                ON DUPLICATE KEY UPDATE id_sessao = LAST_INSERT_ID(id_sessao)
            `, [
                idModalidade,
                idTreino,
                dataTreino,
                horarioTreino
            ]);
        }

        let consultaSessao;
        let parametrosSessao;

        if (idHorario) {
            consultaSessao = `
                SELECT id_sessao
                FROM frequencia_sessao
                WHERE id_horario = ?
                  AND data_treino = ?
                  AND horario = ?
            `;

            parametrosSessao = [
                idHorario,
                dataTreino,
                horarioTreino
            ];
        } else {
            consultaSessao = `
                SELECT id_sessao
                FROM frequencia_sessao
                WHERE id_treino = ?
            `;

            parametrosSessao = [idTreino];
        }

        const [sessoes] = await conexaoTransacao.execute(
            consultaSessao,
            parametrosSessao
        );

        const idSessao = sessoes[0].id_sessao;

        // Todos começam como presentes (0).
        await conexaoTransacao.execute(`
            INSERT IGNORE INTO frequencia_treino
                (id_sessao, matricula_aluno, faltou)
            SELECT ?, matricula_aluno, 0
            FROM aluno_modalidade
            WHERE id_modalidade = ?
        `, [idSessao, idModalidade]);

        // Atualizar os valores alterados pelo professor.
        for (const item of frequencias) {
            await conexaoTransacao.execute(`
                UPDATE frequencia_treino
                SET faltou = ?
                WHERE id_sessao = ?
                  AND matricula_aluno = ?
            `, [
                Number(item.faltou),
                idSessao,
                String(item.matricula).trim()
            ]);
        }

        await conexaoTransacao.commit();

        return res.json({
            mensagem: 'Frequência salva com sucesso!',
            idSessao
        });

    } catch (erro) {
        if (conexaoTransacao) {
            await conexaoTransacao.rollback();
        }

        console.error('Erro ao salvar frequência:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao salvar frequência.'
        });

    } finally {
        if (conexaoTransacao) {
            conexaoTransacao.release();
        }
    }
});



module.exports = router;
