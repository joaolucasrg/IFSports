
const express = require('express');
const jwt = require('jsonwebtoken');
const conexao = require('../database');

const router = express.Router();

// Verificar se o usuário é um aluno
function verificarAluno(req, res, next) {
    try {
        const token = req.cookies.token;

        if (!token) {
            return res.status(401).json({
                mensagem: 'Faça login novamente.'
            });
        }

        const usuario = jwt.verify(token, process.env.JWT_SECRET);

        if (usuario.tipo !== 'aluno') {
            return res.status(403).json({
                mensagem: 'Acesso permitido somente para alunos.'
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

// Listar próximos treinos das modalidades do aluno
router.get('/treinos', verificarAluno, async (req, res) => {
    try {
        const [treinos] = await conexao.execute(`
            SELECT
                id_treino AS id,
                esporte,
                DATE_FORMAT(data_treino, '%Y-%m-%d') AS data,
                TIME_FORMAT(horario, '%H:%i') AS horario,
                nome_professor,
                presente,
                EXISTS (
                    SELECT 1
                    FROM inscricao_treino i
                    WHERE i.id_treino = vw.id_treino
                    AND i.matricula_aluno = vw.matricula_aluno
                ) AS inscrito
            FROM vw_proximos_treinos_aluno vw
            WHERE matricula_aluno = ?
            ORDER BY inicio ASC
        `, [req.usuario.matricula]);

        return res.json(treinos);

    } catch (erro) {
        console.error('Erro ao carregar treinos do aluno:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar os treinos.'
        });
    }
});

// Inscrever aluno em um treino
router.post('/inscrever/:id', verificarAluno, async (req, res) => {
    try {
        const idTreino = Number(req.params.id);

        if (!Number.isInteger(idTreino) || idTreino <= 0) {
            return res.status(400).json({
                mensagem: 'Treino inválido.'
            });
        }

        const [resultado] = await conexao.execute(`
            INSERT INTO inscricao_treino (
                id_treino,
                matricula_aluno
            )
            SELECT
                t.id_treino,
                ?
            FROM treino t
            INNER JOIN aluno_modalidade am
                ON am.id_modalidade = t.id_modalidade
            WHERE t.id_treino = ?
            AND am.matricula_aluno = ?
            AND TIMESTAMP(t.data_treino, t.horario) > NOW()
        `, [
            req.usuario.matricula,
            idTreino,
            req.usuario.matricula
        ]);

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                mensagem: 'Treino não encontrado, não disponível ou modalidade não praticada pelo aluno.'
            });
        }

        return res.status(201).json({
            mensagem: 'Inscrição realizada com sucesso!'
        });

    } catch (erro) {
        if (erro.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                mensagem: 'Você já está inscrito neste treino.'
            });
        }

        console.error('Erro ao realizar inscrição:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao realizar inscrição.'
        });
    }
});

module.exports = router;
