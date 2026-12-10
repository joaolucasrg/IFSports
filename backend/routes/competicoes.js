
const express = require('express');
const jwt = require('jsonwebtoken');
const conexao = require('../database');

const router = express.Router();

// As competições e suas fases são FIXAS (tabela competicao_fase).
// Esta rota só LÊ as fases e altera as DATAS: não existe rota para
// criar, excluir ou renomear fase.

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

// "2026-02-30" não existe: confere se a data volta igual depois de convertida
function dataValida(valor) {
    if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        return false;
    }

    const data = new Date(`${valor}T00:00:00Z`);

    return !Number.isNaN(data.getTime()) &&
        data.toISOString().slice(0, 10) === valor;
}

// LISTAR AS FASES (aberto: aluno e professor veem as mesmas datas)
router.get('/', async (req, res) => {
    try {
        const [fases] = await conexao.execute(`
            SELECT
                id_fase AS id,
                competicao,
                etapa,
                DATE_FORMAT(data_inicio, '%Y-%m-%d') AS inicio,
                DATE_FORMAT(data_fim, '%Y-%m-%d') AS fim,
                data_divulgada AS divulgada
            FROM competicao_fase
            ORDER BY competicao, ordem
        `);

        res.set('Cache-Control', 'no-cache');

        return res.json(fases.map(fase => ({
            ...fase,
            divulgada: Boolean(fase.divulgada)
        })));

    } catch (erro) {
        console.error('Erro ao listar datas das competições:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar as datas das competições.'
        });
    }
});

// SALVAR AS DATAS DE UMA COMPETIÇÃO (só professor)
// Corpo: { fases: [ { id, divulgada, inicio, fim }, ... ] }
// Precisam vir TODAS as fases da competição, e só elas.
router.put('/:competicao', verificarProfessor, async (req, res) => {

    const competicao = String(req.params.competicao);
    const fases = req.body && req.body.fases;

    // ---- validação do corpo ----
    if (!Array.isArray(fases) || fases.length === 0) {
        return res.status(400).json({
            mensagem: 'Informe as fases da competição.'
        });
    }

    const lista = [];

    for (const fase of fases) {

        if (!fase || typeof fase.id !== 'string' ||
            typeof fase.divulgada !== 'boolean') {
            return res.status(400).json({
                mensagem: 'Dados das fases inválidos.'
            });
        }

        if (!fase.divulgada) {
            // "Ainda não divulgada": nenhuma data é guardada
            lista.push({ id: fase.id, divulgada: false, inicio: null, fim: null });
            continue;
        }

        const inicio = fase.inicio;
        const fim = fase.fim || null;

        if (!dataValida(inicio)) {
            return res.status(400).json({
                mensagem: 'Informe uma data de início válida ou marque "Ainda não divulgada".'
            });
        }

        if (fim !== null && (!dataValida(fim) || fim < inicio)) {
            return res.status(400).json({
                mensagem: 'O término precisa ser uma data válida, igual ou depois do início.'
            });
        }

        lista.push({ id: fase.id, divulgada: true, inicio, fim });
    }

    const conexaoUnica = await conexao.getConnection();

    try {

        // ---- as fases são fixas: o conjunto enviado tem de ser o do banco ----
        const [existentes] = await conexaoUnica.execute(
            'SELECT id_fase FROM competicao_fase WHERE competicao = ?',
            [competicao]
        );

        if (existentes.length === 0) {
            return res.status(404).json({
                mensagem: 'Competição não encontrada.'
            });
        }

        const idsBanco = new Set(existentes.map(f => f.id_fase));
        const idsEnviados = new Set(lista.map(f => f.id));

        const mesmoConjunto = idsEnviados.size === lista.length &&
            idsEnviados.size === idsBanco.size &&
            [...idsEnviados].every(id => idsBanco.has(id));

        if (!mesmoConjunto) {
            return res.status(400).json({
                mensagem: 'As fases são fixas: não é possível adicionar, remover ou renomear fases.'
            });
        }

        // ---- grava tudo ou nada ----
        await conexaoUnica.beginTransaction();

        for (const fase of lista) {
            await conexaoUnica.query(
                'CALL sp_editar_data_fase(?, ?, ?, ?, ?)',
                [competicao, fase.id, fase.divulgada ? 1 : 0, fase.inicio, fase.fim]
            );
        }

        await conexaoUnica.commit();

        return res.json({
            mensagem: 'Datas atualizadas com sucesso!'
        });

    } catch (erro) {
        try { await conexaoUnica.rollback(); } catch (e) { /* sem transação aberta */ }

        console.error('Erro ao salvar datas da competição:', erro);

        // 45000 = mensagem escrita de propósito nas procedures
        if (erro.sqlState === '45000') {
            return res.status(400).json({ mensagem: erro.sqlMessage });
        }

        return res.status(500).json({
            mensagem: 'Erro ao salvar as datas da competição.'
        });

    } finally {
        conexaoUnica.release();
    }
});

module.exports = router;
