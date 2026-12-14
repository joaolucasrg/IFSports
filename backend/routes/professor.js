const express = require('express');
const jwt = require('jsonwebtoken');
const conexao = require('../database');
const crypto = require('crypto');

const router = express.Router();

function descriptografarDocumento(arquivo) {
    const chaveHex = process.env.DOCUMENTO_ENCRYPTION_KEY;

    if (!chaveHex || !/^[a-fA-F0-9]{64}$/.test(chaveHex)) {
        throw new Error('Chave de criptografia inválida.');
    }

    const buffer = Buffer.from(arquivo);

    if (buffer.length < 28) {
        throw new Error('Documento inválido.');
    }

    const chave = Buffer.from(chaveHex, 'hex');
    const iv = buffer.subarray(0, 12);
    const autenticacao = buffer.subarray(12, 28);
    const conteudo = buffer.subarray(28);

    const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        chave,
        iv
    );

    decipher.setAuthTag(autenticacao);

    return Buffer.concat([
        decipher.update(conteudo),
        decipher.final()
    ]);
}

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

/* =========================
   ATLETAS POR MODALIDADE
   (CPF e data de nascimento são dados pessoais: por isso a lista de
   cada modalidade só é carregada quando o professor abre aquela
   modalidade, e a resposta nunca fica em cache)
   ========================= */

// Todas as modalidades, com quantos atletas estão inscritos em cada uma
router.get('/modalidades', verificarProfessor, async (req, res) => {
    try {
        const [modalidades] = await conexao.execute(`
            SELECT
                m.id_modalidade AS id,
                m.slug,
                m.nome,
                COUNT(am.matricula_aluno) AS atletas
            FROM modalidade m
            LEFT JOIN aluno_modalidade am
                ON am.id_modalidade = m.id_modalidade
            GROUP BY m.id_modalidade, m.slug, m.nome
            ORDER BY m.nome ASC
        `);

        res.set('Cache-Control', 'no-store');

        return res.json(modalidades.map(modalidade => ({
            ...modalidade,
            atletas: Number(modalidade.atletas)
        })));

    } catch (erro) {
        console.error('Erro ao listar modalidades do professor:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar as modalidades.'
        });
    }
});

// Atletas inscritos em UMA modalidade
router.get('/modalidades/:id/atletas', verificarProfessor, async (req, res) => {

    if (!/^\d+$/.test(req.params.id)) {
        return res.status(400).json({
            mensagem: 'Modalidade inválida.'
        });
    }

    const idModalidade = Number(req.params.id);

    try {
        const [modalidades] = await conexao.execute(`
            SELECT id_modalidade AS id, slug, nome
            FROM modalidade
            WHERE id_modalidade = ?
        `, [idModalidade]);

        if (modalidades.length === 0) {
            return res.status(404).json({
                mensagem: 'Modalidade não encontrada.'
            });
        }

        // A data sai como texto (AAAA-MM-DD) para o fuso horário
        // não "voltar um dia" ao converter
       const [atletas] = await conexao.execute(`
    SELECT
        a.matricula,
        a.nome,
        a.cpf,
        DATE_FORMAT(a.data_de_nascimento, '%Y-%m-%d') AS nascimento,
        a.email,
        CASE
            WHEN a.documento_arquivo IS NOT NULL
                 AND OCTET_LENGTH(a.documento_arquivo) > 0
            THEN 1
            ELSE 0
        END AS tem_documento
    FROM aluno_modalidade am
    INNER JOIN login_aluno a
        ON a.matricula = am.matricula_aluno
    WHERE am.id_modalidade = ?
    ORDER BY a.nome ASC
`, [idModalidade]);

        res.set('Cache-Control', 'no-store');

        return res.json({
            modalidade: modalidades[0],
            atletas
        });

    } catch (erro) {
        console.error('Erro ao listar atletas da modalidade:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar os atletas.'
        });
    }
});

// Abrir documento de identificação de um atleta
router.get('/atletas/:matricula/documento', verificarProfessor, async (req, res) => {
    try {
        const matricula = String(req.params.matricula || '').trim();

        if (!matricula || matricula.length > 50) {
            return res.status(400).json({
                mensagem: 'Matrícula inválida.'
            });
        }

        const [alunos] = await conexao.execute(`
            SELECT
                documento_arquivo,
                documento_nome,
                documento_tipo
            FROM login_aluno
            WHERE matricula = ?
        `, [matricula]);

        if (!alunos.length || !alunos[0].documento_arquivo) {
            return res.status(404).json({
                mensagem: 'Documento não encontrado.'
            });
        }

        const aluno = alunos[0];
        const documento = descriptografarDocumento(
            aluno.documento_arquivo
        );

        const tiposPermitidos = [
            'application/pdf',
            'image/jpeg',
            'image/png'
        ];

        if (!tiposPermitidos.includes(aluno.documento_tipo)) {
            return res.status(415).json({
                mensagem: 'Formato de documento inválido.'
            });
        }

        res.set({
            'Content-Type': aluno.documento_tipo,
            'Content-Disposition':
                "inline; filename*=UTF-8''" +
                encodeURIComponent(aluno.documento_nome || 'documento'),
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff'
        });

        return res.send(documento);

    } catch (erro) {
        console.error('Erro ao abrir documento:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao abrir o documento.'
        });
    }
});
/* =========================
   CONTATO DO PROFESSOR
   O que o professor salva aqui é o que o aluno vê em
   "Fale com o professor" (GET /api/aluno/professores).
   ========================= */

// DDD (2 dígitos, sem zero) + celular de 9 dígitos começando com 9,
// ou número antigo de 8 dígitos. Ex.: 84999998888 ou 8499998888
const CELULAR = /^[1-9][1-9](?:9\d{8}|[2-9]\d{7})$/;

// Só caracteres comuns de e-mail (sem "?", "&" ou "=", para o link
// mailto: do aluno não poder levar assunto/cópia escondidos)
const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

const MAX_EMAIL = 254;

// Contato salvo pelo professor logado
router.get('/contato', verificarProfessor, async (req, res) => {
    try {
        const [linhas] = await conexao.execute(`
            SELECT celular, email
            FROM professor_contato
            WHERE matricula_professor = ?
        `, [req.usuario.matricula]);

        res.set('Cache-Control', 'no-store');

        return res.json({
            celular: linhas.length ? linhas[0].celular : null,
            email: linhas.length ? linhas[0].email : null
        });

    } catch (erro) {
        console.error('Erro ao carregar contato do professor:', erro);

        if (erro.code === 'ER_NO_SUCH_TABLE') {
            console.error('Rode BancoDeDados/professor_contato.sql no banco do projeto.');
        }

        return res.status(500).json({
            mensagem: 'Erro ao carregar o contato.'
        });
    }
});

// Cadastrar ou atualizar o contato do professor logado
router.put('/contato', verificarProfessor, async (req, res) => {

    const corpo = req.body || {};

    if (typeof corpo.celular !== 'string' || typeof corpo.email !== 'string') {
        return res.status(400).json({
            mensagem: 'Informe o celular e o e-mail.'
        });
    }

    const celular = corpo.celular.replace(/\D/g, '');
    const email = corpo.email.trim().toLowerCase();

    if (!CELULAR.test(celular)) {
        return res.status(400).json({
            mensagem: 'Celular inválido. Use o DDD e o número, como (84) 99999-8888.'
        });
    }

    if (email.length > MAX_EMAIL || !EMAIL.test(email)) {
        return res.status(400).json({
            mensagem: 'E-mail inválido.'
        });
    }

    try {
        await conexao.execute(`
            INSERT INTO professor_contato (matricula_professor, celular, email)
            VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE
                celular = VALUES(celular),
                email = VALUES(email)
        `, [req.usuario.matricula, celular, email]);

        return res.json({ celular, email });

    } catch (erro) {
        console.error('Erro ao salvar contato do professor:', erro);

        if (erro.code === 'ER_NO_SUCH_TABLE') {
            console.error('Rode BancoDeDados/professor_contato.sql no banco do projeto.');
        }

        if (erro.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(401).json({
                mensagem: 'Faça login novamente.'
            });
        }

        return res.status(500).json({
            mensagem: 'Erro ao salvar o contato.'
        });
    }
});

module.exports = router;
