
const express = require('express');
const bcrypt = require('bcryptjs');
const conexao = require('../database');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
// Regras de data de nascimento e matrícula (mesmo arquivo usado no navegador)
const Validacoes = require('../../js/validacoes');

const router = express.Router();

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024
    },
    fileFilter: (req, file, callback) => {
        const permitidos = [
            'application/pdf',
            'image/jpeg',
            'image/png'
        ];

        if (!permitidos.includes(file.mimetype)) {
            return callback(
                new Error('Envie um documento PDF, JPG ou PNG.')
            );
        }

        callback(null, true);
    }
});

function receberDocumento(req, res, next) {
    upload.single('documento')(req, res, (erro) => {
        if (!erro) return next();

        const mensagem = erro.code === 'LIMIT_FILE_SIZE'
            ? 'O documento deve ter no máximo 5 MB.'
            : erro.message;

        return res.status(400).json({ mensagem });
    });
}

function criptografarDocumento(arquivo) {
    const chaveHex = process.env.DOCUMENTO_ENCRYPTION_KEY;

    if (!chaveHex || !/^[a-fA-F0-9]{64}$/.test(chaveHex)) {
        throw new Error('Chave de criptografia inválida.');
    }

    const chave = Buffer.from(chaveHex, 'hex');
    const iv = crypto.randomBytes(12);

    const cipher = crypto.createCipheriv(
        'aes-256-gcm',
        chave,
        iv
    );

    const conteudo = Buffer.concat([
        cipher.update(arquivo),
        cipher.final()
    ]);

    const autenticacao = cipher.getAuthTag();

    return Buffer.concat([
        iv,
        autenticacao,
        conteudo
    ]);
}

router.post('/aluno', receberDocumento, async (req, res) => {
    try {
        const {
            nome,
            matricula,
            nascimento,
            email,
            cpf,
            senha,
            modalidades
        } = req.body;

        const modalidadesLista = Array.isArray(modalidades)
    ? modalidades
    : modalidades ? [modalidades] : [];

if (!nome || !matricula || !nascimento || !email ||
    !cpf || !senha || !req.file || modalidadesLista.length === 0) {
    return res.status(400).json({
        mensagem: 'Preencha todos os campos e envie o documento.'
    });
}

        // Validação definitiva (o navegador pode ser burlado): data de nascimento
        // com ano de 4 dígitos entre 2000 e o ano atual, e matrícula de 14 dígitos
        const dataNascimento = Validacoes.validarDataNascimento(nascimento);

        if (!dataNascimento.valido) {
            return res.status(400).json({ mensagem: dataNascimento.mensagem });
        }

        const matriculaValida = Validacoes.validarMatricula(matricula);

        if (!matriculaValida.valido) {
            return res.status(400).json({ mensagem: matriculaValida.mensagem });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({
        mensagem: 'E-mail inválido.'
    });
}

if (senha.length < 6) {
    return res.status(400).json({
        mensagem: 'A senha precisa ter pelo menos 6 caracteres.'
    });
}

        const cpfLimpo = cpf.replace(/\D/g, '');

        if (cpfLimpo.length !== 11) {
            return res.status(400).json({
                mensagem: 'CPF inválido.'
            });
        }

        const modalidadesPermitidas = [
            'futsal', 'futebol', 'handebol', 'basquete',
            'volei', 'natacao', 'atletismo', 'tenis-de-mesa'
        ];

        const modalidadesCorrigidas = modalidadesLista.map(m =>
    m === 'tenisdemesa' ? 'tenis-de-mesa' : m
);

        if (!modalidadesCorrigidas.every(m =>
            modalidadesPermitidas.includes(m)
        )) {
            return res.status(400).json({
                mensagem: 'Modalidade inválida.'
            });
        }

        const senhaHash = await bcrypt.hash(senha, 10);

const conexaoTransacao = await conexao.getConnection();

try {
    await conexaoTransacao.beginTransaction();

    const documentoCriptografado = criptografarDocumento(req.file.buffer);

const documentoNome = path.basename(req.file.originalname)
    .replace(/[\r\n\0]/g, '')
    .slice(0, 255);

const documentoTipo = req.file.mimetype;

await conexaoTransacao.execute(
    `INSERT INTO login_aluno
    (
        matricula, nome, email, senha_hash,
        data_de_nascimento, cpf,
        documento_arquivo, documento_nome,
        documento_tipo, documento_atualizado_em
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
    [
        matriculaValida.matricula, nome, email, senhaHash,
        dataNascimento.iso, cpfLimpo,
        documentoCriptografado, documentoNome,
        documentoTipo
    ]
);

    for (const slug of [...new Set(modalidadesCorrigidas)]) {
        const [modalidade] = await conexaoTransacao.execute(
            'SELECT id_modalidade FROM modalidade WHERE slug = ?',
            [slug]
        );

        if (modalidade.length === 0) {
            throw new Error(`Modalidade não encontrada: ${slug}`);
        }

        await conexaoTransacao.execute(
            `INSERT INTO aluno_modalidade
            (matricula_aluno, id_modalidade)
            VALUES (?, ?)`,
            [matriculaValida.matricula, modalidade[0].id_modalidade]
        );
    }

    await conexaoTransacao.commit();

} catch (erro) {
    await conexaoTransacao.rollback();
    throw erro;

} finally {
    conexaoTransacao.release();
}

        return res.status(201).json({
            mensagem: 'Conta criada com sucesso!'
        });

    } catch (erro) {
        console.error('Erro no cadastro:', erro);

        if (erro.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                mensagem: 'Matrícula, e-mail ou CPF já cadastrado.'
            });
        }

        return res.status(500).json({
            mensagem: 'Erro ao cadastrar aluno.'
        });
    }
});

module.exports = router;
