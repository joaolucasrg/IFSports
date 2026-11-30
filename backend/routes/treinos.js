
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
                COUNT(DISTINCT i.matricula_aluno) AS inscritos
            FROM treino t
            INNER JOIN modalidade m
                ON m.id_modalidade = t.id_modalidade
            LEFT JOIN inscricao_treino i
    ON i.id_treino = t.id_treino
            WHERE t.matricula_professor = ?
            GROUP BY
                t.id_treino,
                m.nome,
                t.data_treino,
                t.horario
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

// CRIAR TREINO
router.post('/', verificarProfessor, async (req, res) => {
    try {
        const { modalidade, data, horario } = req.body;

        if (!modalidade || !data || !horario) {
            return res.status(400).json({
                mensagem: 'Preencha todos os campos.'
            });
        }

        const [resultado] = await conexao.query(
            'CALL sp_criar_treino(?, ?, ?, ?, @id_treino)',
            [
                req.usuario.matricula,
                Number(modalidade),
                data,
                horario
            ]
        );

        const [id] = await conexao.query(
            'SELECT @id_treino AS id_treino'
        );

        return res.status(201).json({
            mensagem: 'Treino criado com sucesso!',
            id: id[0].id_treino
        });

    } catch (erro) {
        console.error('Erro ao criar treino:', erro);

        return res.status(400).json({
            mensagem: erro.sqlMessage || 'Erro ao criar treino.'
        });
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

        await conexao.query(
            'CALL sp_excluir_treino(?, ?)',
            [id, req.usuario.matricula]
        );

        return res.json({
            mensagem: 'Treino excluído com sucesso!'
        });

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
            AND matricula_professor = ?
        `, [id, req.usuario.matricula]);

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

module.exports = router;
