
const express = require('express');
const jwt = require('jsonwebtoken');
const conexao = require('../database');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
// Regras de data de nascimento e matrícula (mesmo arquivo usado no navegador)
const Validacoes = require('../../js/validacoes');

const router = express.Router();

const uploadDocumentoAluno = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, callback) => {
        const permitidos = [
            'application/pdf',
            'image/jpeg',
            'image/png'
        ];

        if (!permitidos.includes(file.mimetype)) {
            return callback(new Error('Formato de documento inválido.'));
        }

        callback(null, true);
    }
});

function receberDocumentoAluno(req, res, next) {
    uploadDocumentoAluno.single('documento')(req, res, erro => {
        if (!erro) return next();

        return res.status(400).json({
            mensagem: erro.code === 'LIMIT_FILE_SIZE'
                ? 'O documento deve ter no máximo 5 MB.'
                : erro.message
        });
    });
}

function criptografarDocumentoAluno(arquivo) {
    const chaveHex = process.env.DOCUMENTO_ENCRYPTION_KEY;

    if (!chaveHex || !/^[a-fA-F0-9]{64}$/.test(chaveHex)) {
        throw new Error('Chave de criptografia inválida.');
    }

    const iv = crypto.randomBytes(12);

    const cipher = crypto.createCipheriv(
        'aes-256-gcm',
        Buffer.from(chaveHex, 'hex'),
        iv
    );

    const conteudo = Buffer.concat([
        cipher.update(arquivo),
        cipher.final()
    ]);

    return Buffer.concat([iv, cipher.getAuthTag(), conteudo]);
}

function descriptografarDocumentoAluno(arquivo) {
    const chaveHex = process.env.DOCUMENTO_ENCRYPTION_KEY;

    if (!chaveHex || !/^[a-fA-F0-9]{64}$/.test(chaveHex)) {
        throw new Error('Chave de criptografia inválida.');
    }

    const buffer = Buffer.from(arquivo);

    if (buffer.length < 28) {
        throw new Error('Documento inválido.');
    }

    const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        Buffer.from(chaveHex, 'hex'),
        buffer.subarray(0, 12)
    );

    decipher.setAuthTag(buffer.subarray(12, 28));

    return Buffer.concat([
        decipher.update(buffer.subarray(28)),
        decipher.final()
    ]);
}

// Verificar se o usuário é um aluno
router.post('/confirmar-senha', verificarAluno, async (req, res) => {
    try {
        const { senha } = req.body;

        if (!senha) {
            return res.status(400).json({
                mensagem: 'Informe sua senha.'
            });
        }

        const [alunos] = await conexao.execute(
            `SELECT senha_hash
             FROM login_aluno
             WHERE matricula = ?`,
            [req.usuario.matricula]
        );

        if (alunos.length === 0) {
            return res.status(404).json({
                mensagem: 'Aluno não encontrado.'
            });
        }

        const senhaCorreta = await bcrypt.compare(
            senha,
            alunos[0].senha_hash
        );

        if (!senhaCorreta) {
            return res.status(401).json({
                mensagem: 'Senha incorreta.'
            });
        }

        return res.json({
            mensagem: 'Senha confirmada com sucesso!'
        });

    } catch (erro) {
        console.error('Erro ao confirmar senha:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao confirmar senha.'
        });
    }
});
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

// Consultar informações do documento
router.get('/documento', verificarAluno, async (req, res) => {
    try {
        const [alunos] = await conexao.execute(`
            SELECT
                documento_nome,
                documento_tipo,
                documento_arquivo IS NOT NULL
                AND OCTET_LENGTH(documento_arquivo) > 0 AS tem_documento
            FROM login_aluno
            WHERE matricula = ?
        `, [req.usuario.matricula]);

        if (!alunos.length) {
            return res.status(404).json({
                mensagem: 'Aluno não encontrado.'
            });
        }

        res.set('Cache-Control', 'no-store');

        return res.json({
            temDocumento: Boolean(alunos[0].tem_documento),
            nome: alunos[0].documento_nome
        });

    } catch (erro) {
        console.error('Erro ao consultar documento:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao consultar documento.'
        });
    }
});

// Visualizar o próprio documento
router.get('/documento/arquivo', verificarAluno, async (req, res) => {
    try {
        const [alunos] = await conexao.execute(`
            SELECT documento_arquivo, documento_nome, documento_tipo
            FROM login_aluno
            WHERE matricula = ?
        `, [req.usuario.matricula]);

        if (!alunos.length || !alunos[0].documento_arquivo) {
            return res.status(404).json({
                mensagem: 'Documento não encontrado.'
            });
        }

        const aluno = alunos[0];

        const documento = descriptografarDocumentoAluno(
            aluno.documento_arquivo
        );

        if (![
            'application/pdf',
            'image/jpeg',
            'image/png'
        ].includes(aluno.documento_tipo)) {
            return res.status(415).json({
                mensagem: 'Formato inválido.'
            });
        }

        res.set({
            'Content-Type': aluno.documento_tipo,
            'Content-Disposition': 'inline; filename*=UTF-8\'\'' +
                encodeURIComponent(aluno.documento_nome || 'documento'),
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff'
        });

        return res.send(documento);

    } catch (erro) {
        console.error('Erro ao visualizar documento:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao abrir documento.'
        });
    }
});

// Substituir o documento atual
router.put('/documento', verificarAluno, receberDocumentoAluno, async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                mensagem: 'Selecione um documento.'
            });
        }

        const documento = criptografarDocumentoAluno(req.file.buffer);

        const nome = path.basename(req.file.originalname)
            .replace(/[\r\n\0]/g, '')
            .slice(0, 255);

        await conexao.execute(`
            UPDATE login_aluno
            SET
                documento_arquivo = ?,
                documento_nome = ?,
                documento_tipo = ?,
                documento_atualizado_em = NOW()
            WHERE matricula = ?
        `, [
            documento,
            nome,
            req.file.mimetype,
            req.usuario.matricula
        ]);

        return res.json({
            mensagem: 'Documento atualizado com sucesso!',
            nome
        });

    } catch (erro) {
        console.error('Erro ao atualizar documento:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao atualizar documento.'
        });
    }
});

// Buscar os dados do aluno autenticado
router.get('/dados', verificarAluno, async (req, res) => {
    try {
        const [alunos] = await conexao.execute(`
            SELECT
                nome,
                matricula,
                cpf,
                DATE_FORMAT(data_de_nascimento, '%d/%m/%Y') AS nascimento,
                email
            FROM login_aluno
            WHERE matricula = ?
        `, [req.usuario.matricula]);

        if (alunos.length === 0) {
            return res.status(404).json({
                mensagem: 'Dados do aluno não encontrados.'
            });
        }

        return res.json(alunos[0]);

    } catch (erro) {
        console.error('Erro ao buscar dados do aluno:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar os dados do aluno.'
        });
    }
});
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
                cancelado,
                comentario,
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
            AND t.cancelado = 0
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

// Modalidades do aluno, cada uma com os dias de treino
async function buscarEsportesDoAluno(matricula) {

    const [esportes] = await conexao.execute(`
        SELECT
            id_modalidade AS id,
            modalidade_slug AS slug,
            esporte AS nome
        FROM vw_meus_esportes_aluno
        WHERE matricula_aluno = ?
        ORDER BY esporte ASC
    `, [matricula]);

    // Horários fixos (dia da semana) das modalidades do aluno.
    // MIN(id_horario) mantém os grupos na ordem em que foram cadastrados.
    const [horarios] = await conexao.execute(`
        SELECT
            h.id_modalidade,
            h.grupo,
            h.dia_semana,
            MIN(h.id_horario) AS ordem
        FROM vw_horarios h
        INNER JOIN aluno_modalidade am
            ON am.id_modalidade = h.id_modalidade
        WHERE am.matricula_aluno = ?
        GROUP BY h.id_modalidade, h.grupo, h.dia_semana
        ORDER BY h.id_modalidade, ordem
    `, [matricula]);

    // modalidade -> grupo -> dias da semana
    const porModalidade = new Map();

    for (const h of horarios) {
        if (!porModalidade.has(h.id_modalidade)) {
            porModalidade.set(h.id_modalidade, new Map());
        }

        const grupos = porModalidade.get(h.id_modalidade);
        const chave = h.grupo ?? '';

        if (!grupos.has(chave)) {
            grupos.set(chave, { nome: h.grupo, dias: [] });
        }

        grupos.get(chave).dias.push(h.dia_semana);
    }

    return esportes.map(esporte => ({
        ...esporte,
        grupos: [...(porModalidade.get(esporte.id)?.values() ?? [])]
            .map(grupo => ({
                nome: grupo.nome,
                dias: grupo.dias.sort((a, b) => a - b)
            }))
    }));
}

// Listar as modalidades do aluno com os dias de treino de cada uma
router.get('/esportes', verificarAluno, async (req, res) => {
    try {
        return res.json(await buscarEsportesDoAluno(req.usuario.matricula));

    } catch (erro) {
        console.error('Erro ao carregar esportes do aluno:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar os esportes.'
        });
    }
});

// LISTAR HORÁRIOS FIXOS DAS MODALIDADES
router.get('/horarios', verificarAluno, async (req, res) => {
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
        console.error('Erro ao carregar horários do aluno:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar os horários.'
        });
    }
});


// LISTAR CANCELAMENTOS DOS PRÓXIMOS 7 DIAS PARA O ALUNO
router.get('/horarios/cancelamentos', verificarAluno, async (req, res) => {
    try {
        const [cancelamentos] = await conexao.execute(`
            SELECT
                c.id_horario AS idHorario,
                DATE_FORMAT(c.data_treino, '%Y-%m-%d') AS data,
                c.motivo,
                p.nome AS nomeProfessor
            FROM cancelamento_horario c
            INNER JOIN horario_fixo h
                ON h.id_horario = c.id_horario
            INNER JOIN login_professor p
                ON p.matricula = c.matricula_professor
            WHERE c.data_treino BETWEEN CURDATE()
                AND DATE_ADD(CURDATE(), INTERVAL 6 DAY)
        `);

        res.set('Cache-Control', 'no-store');

        return res.json(cancelamentos);

    } catch (erro) {
        console.error('Erro ao carregar cancelamentos do aluno:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar cancelamentos.'
        });
    }
});

// LISTAR EDIÇÕES POR DATA (HORÁRIO, LOCAL E COMENTÁRIO) DOS PRÓXIMOS 7 DIAS
router.get('/horarios/ajustes', verificarAluno, async (req, res) => {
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
            INNER JOIN horario_fixo h
                ON h.id_horario = a.id_horario
            WHERE a.data_treino BETWEEN CURDATE()
                AND DATE_ADD(CURDATE(), INTERVAL 6 DAY)
        `);

        res.set('Cache-Control', 'no-store');

        return res.json(ajustes);

    } catch (erro) {
        console.error('Erro ao carregar ajustes do aluno:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar as edições dos treinos.'
        });
    }
});

// Listar todas as modalidades do sistema (para o aluno escolher os esportes)
router.get('/modalidades', verificarAluno, async (req, res) => {
    try {
        const [modalidades] = await conexao.execute(`
            SELECT
                id_modalidade AS id,
                slug,
                nome
            FROM modalidade
            ORDER BY nome ASC
        `);

        return res.json(modalidades);

    } catch (erro) {
        console.error('Erro ao carregar modalidades:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao carregar as modalidades.'
        });
    }
});

// Trocar os esportes do aluno.
// Recebe { modalidades: [id, id, ...] } com TODOS os esportes que ele quer ter.
// Tudo acontece numa transação: ou muda tudo, ou não muda nada.
const MAX_MODALIDADES = 50;

router.put('/esportes', verificarAluno, async (req, res) => {

    const matricula = req.usuario.matricula;
    const recebidas = req.body ? req.body.modalidades : undefined;

    if (
        !Array.isArray(recebidas) ||
        recebidas.length > MAX_MODALIDADES ||
        !recebidas.every(id => Number.isInteger(id) && id > 0)
    ) {
        return res.status(400).json({
            mensagem: 'Lista de modalidades inválida.'
        });
    }

    const ids = [...new Set(recebidas)];

    if (ids.length === 0) {
        return res.status(400).json({
            mensagem: 'Você deve manter pelo menos um esporte selecionado.'
        });
    }

    const conn = await conexao.getConnection();
    let confirmado = false;

    try {
        await conn.beginTransaction();

        // Trava o aluno: dois salvamentos ao mesmo tempo viram um depois do outro
        const [alunos] = await conn.execute(
            'SELECT matricula FROM login_aluno WHERE matricula = ? FOR UPDATE',
            [matricula]
        );

        if (alunos.length === 0) {
            await conn.rollback();

            return res.status(404).json({
                mensagem: 'Aluno não encontrado.'
            });
        }

        const marcas = ids.map(() => '?').join(', ');

        const [existentes] = await conn.execute(
            `SELECT id_modalidade FROM modalidade WHERE id_modalidade IN (${marcas})`,
            ids
        );

        if (existentes.length !== ids.length) {
            await conn.rollback();

            return res.status(400).json({
                mensagem: 'Modalidade inválida.'
            });
        }

        const [atuais] = await conn.execute(
            'SELECT id_modalidade FROM aluno_modalidade WHERE matricula_aluno = ?',
            [matricula]
        );

        const idsAtuais = atuais.map(linha => linha.id_modalidade);
        const remover = idsAtuais.filter(id => !ids.includes(id));
        const adicionar = ids.filter(id => !idsAtuais.includes(id));

        if (remover.length > 0) {
            const marcasRemover = remover.map(() => '?').join(', ');

            // Cancela as inscrições em treinos que ainda não começaram.
            // As de treinos que já passaram ficam no histórico.
            await conn.execute(`
                DELETE i
                FROM inscricao_treino i
                INNER JOIN treino t
                    ON t.id_treino = i.id_treino
                WHERE i.matricula_aluno = ?
                AND t.id_modalidade IN (${marcasRemover})
                AND TIMESTAMP(t.data_treino, t.horario) > NOW()
            `, [matricula, ...remover]);

            await conn.execute(`
                DELETE FROM aluno_modalidade
                WHERE matricula_aluno = ?
                AND id_modalidade IN (${marcasRemover})
            `, [matricula, ...remover]);
        }

        if (adicionar.length > 0) {
            const valores = adicionar.map(() => '(?, ?)').join(', ');

            await conn.execute(
                `INSERT INTO aluno_modalidade (matricula_aluno, id_modalidade) VALUES ${valores}`,
                adicionar.flatMap(id => [matricula, id])
            );
        }

        await conn.commit();
        confirmado = true;

        return res.json(await buscarEsportesDoAluno(matricula));

    } catch (erro) {
        if (!confirmado) {
            try { await conn.rollback(); } catch (_) { /* nada a desfazer */ }
        }

        console.error('Erro ao atualizar esportes do aluno:', erro);

        if (erro.code === 'ER_TABLEACCESS_DENIED_ERROR') {
            console.error(
                'O usuário do banco precisa de DELETE em aluno_modalidade e inscricao_treino ' +
                '(veja os GRANT comentados em banco_login.sql).'
            );
        }

        return res.status(500).json({
            mensagem: confirmado
                ? 'Seus esportes foram salvos, mas não foi possível atualizar a lista. Recarregue a página.'
                : 'Erro ao salvar os esportes.'
        });

    } finally {
        conn.release();
    }
});

/* =========================
   FALE COM O PROFESSOR
   Lista os professores e o contato que cada um salvou em
   "Contato" (PUT /api/professor/contato). Professor que ainda não
   salvou nada aparece com celular e e-mail vazios (null).
   Só nome e contato saem daqui: matrícula e e-mail de login não.
   ========================= */
router.get('/professores', verificarAluno, async (req, res) => {
    try {
        const [professores] = await conexao.execute(`
            SELECT
                p.nome,
                c.celular,
                c.email
            FROM login_professor p
            LEFT JOIN professor_contato c
                ON c.matricula_professor = p.matricula
            ORDER BY p.nome ASC
        `);

        res.set('Cache-Control', 'no-store');

        return res.json(professores);

    } catch (erro) {
        console.error('Erro ao listar professores:', erro);

        if (erro.code === 'ER_NO_SUCH_TABLE') {
            console.error('Rode BancoDeDados/professor_contato.sql no banco do projeto.');
        }

        return res.status(500).json({
            mensagem: 'Erro ao carregar os professores.'
        });
    }
});

/* =========================
   ATUALIZAR DADOS DO ALUNO
   ========================= */
router.patch('/dados', verificarAluno, async (req, res) => {
    try {
        const { campo, valor } = req.body;

        const camposPermitidos = {
            nascimento: 'data_de_nascimento',
            email: 'email'
        };

        if (!camposPermitidos[campo] || !valor) {
            return res.status(400).json({
                mensagem: 'Campo ou valor inválido.'
            });
        }

        if (campo === 'email' &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)) {
            return res.status(400).json({
                mensagem: 'E-mail inválido.'
            });
        }

        let sql;
        let parametros;

        if (campo === 'nascimento') {
            // Ano de 4 dígitos entre 2000 e o ano atual, data real e não futura
            const dataNascimento = Validacoes.validarDataNascimento(valor);

            if (!dataNascimento.valido) {
                return res.status(400).json({
                    mensagem: dataNascimento.mensagem
                });
            }

            sql = `
                UPDATE login_aluno
                SET data_de_nascimento = ?
                WHERE matricula = ?
            `;

            parametros = [dataNascimento.iso, req.usuario.matricula];

        } else {
            sql = `
                UPDATE login_aluno
                SET ${camposPermitidos[campo]} = ?
                WHERE matricula = ?
            `;

            parametros = [valor, req.usuario.matricula];
        }

        await conexao.execute(sql, parametros);

        return res.json({
            mensagem: 'Dados atualizados com sucesso!'
        });

    } catch (erro) {
        console.error('Erro ao atualizar dados:', erro);

        if (erro.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                mensagem: 'Este e-mail já está cadastrado.'
            });
        }

        return res.status(500).json({
            mensagem: 'Erro ao atualizar dados.'
        });
    }
});

module.exports = router;
