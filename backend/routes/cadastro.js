
const express = require('express');
const bcrypt = require('bcryptjs');
const conexao = require('../database');

const router = express.Router();

router.post('/aluno', async (req, res) => {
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

        if (!nome || !matricula || !nascimento || !email ||
            !cpf || !senha || !Array.isArray(modalidades) ||
            modalidades.length === 0) {
            return res.status(400).json({
                mensagem: 'Preencha todos os campos.'
            });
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

        const modalidadesCorrigidas = modalidades.map(m =>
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

    await conexaoTransacao.execute(
        `INSERT INTO login_aluno
        (matricula, nome, email, senha_hash, data_de_nascimento, cpf)
        VALUES (?, ?, ?, ?, ?, ?)`,
        [matricula, nome, email, senhaHash, nascimento, cpfLimpo]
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
            [matricula, modalidade[0].id_modalidade]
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
