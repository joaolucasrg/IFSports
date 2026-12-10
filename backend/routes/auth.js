const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const conexao = require('../database');

const rateLimit = require('express-rate-limit');

const limitarLogin = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        mensagem: 'Muitas tentativas de login. Aguarde 15 minutos.'
    }
});


const router = express.Router();

// Rota de login

// Confirmar senha do aluno


router.post('/login', limitarLogin, async (req, res) => {
    try {
        const { tipo, usuario, senha } = req.body;

        // Verifica se os campos foram preenchidos
        if (!tipo || !usuario || !senha) {
            return res.status(400).json({
                mensagem: 'Preencha todos os campos.'
            });
        }

        // Define a tabela de acordo com o tipo de usuário
        let tabela;

        if (tipo === 'aluno') {
            tabela = 'login_aluno';
        } else if (tipo === 'professor') {
            tabela = 'login_professor';
        } else {
            return res.status(400).json({
                mensagem: 'Tipo de usuário inválido.'
            });
        }

        // Busca o aluno por matrícula, e-mail ou CPF.
// Para professores, continua aceitando matrícula.
const identificador = String(usuario).trim();

let consulta;
let parametros;

if (tipo === 'aluno') {
    const cpfDigitado = identificador.replace(/\D/g, '');

    consulta = `
        SELECT matricula, nome, senha_hash
        FROM login_aluno
        WHERE matricula = ?
           OR LOWER(email) = LOWER(?)
           OR (
    CHAR_LENGTH(?) = 11
    AND REPLACE(REPLACE(REPLACE(cpf, '.', ''), '-', ''), ' ', '') = ?
)
        LIMIT 1
    `;

    parametros = [
        identificador,
        identificador,
        cpfDigitado,
        cpfDigitado
    ];

} else {
    consulta = `
        SELECT matricula, nome, senha_hash
        FROM login_professor
        WHERE matricula = ?
    `;

    parametros = [identificador];
}

const [usuarios] = await conexao.execute(consulta, parametros);

        if (usuarios.length === 0) {
            return res.status(401).json({
                mensagem: 'Usuário ou senha incorretos.'
            });
        }

        const conta = usuarios[0];

        // Compara a senha digitada com o hash salvo no banco
        const senhaCorreta = await bcrypt.compare(
            senha,
            conta.senha_hash
        );

        if (!senhaCorreta) {
            return res.status(401).json({
                mensagem: 'Usuário ou senha incorretos.'
            });
        }

        // Cria o token de autenticação
        const token = jwt.sign(
            {
                matricula: conta.matricula,
                nome: conta.nome,
                tipo: tipo
            },
            process.env.JWT_SECRET,
            {
                expiresIn: '8h'
            }
        );

        // Guarda o token em um cookie protegido
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 8 * 60 * 60 * 1000
        });
        return res.json({
            mensagem: 'Login realizado com sucesso!',
            tipo: tipo,
            destino: tipo === 'aluno' ? 'aluno.html' : 'tliniprofessor.html'
        });

    } catch (erro) {
        console.error('Erro no login:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno ao realizar login.'
        });
    }
});


// Verificar usuário conectado
router.get('/me', (req, res) => {
    try {
        const token = req.cookies.token;

        if (!token) {
            return res.status(401).json({
                mensagem: 'Usuário não está logado.'
            });
        }

        const usuario = jwt.verify(token, process.env.JWT_SECRET);

        return res.json({
            logado: true,
            usuario: {
                matricula: usuario.matricula,
                nome: usuario.nome,
                tipo: usuario.tipo
            }
        });

    } catch (erro) {
        return res.status(401).json({
            mensagem: 'Sessão inválida ou expirada.'
        });
    }
});


// Encerrar sessão
router.post('/logout', (req, res) => {
    res.clearCookie('token', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax'
    });

    return res.json({
        mensagem: 'Sessão encerrada com sucesso!'
    });
});

module.exports = router;

