
    const express = require('express');
    const cors = require('cors');
    const cookieParser = require('cookie-parser');
    const conexao = require('./database');
    

    const authRoutes = require('./routes/auth');
    const cadastroRoutes = require('./routes/cadastro');
    const treinosRoutes = require('./routes/treinos');
    const alunoRoutes = require('./routes/aluno');

    const app = express();

    // Configurações
    app.use(cors({
        origin: true,
        credentials: true
    }));

    app.use(express.json());
    app.use(cookieParser());

    // Rotas
    app.use('/api/cadastro', cadastroRoutes);
    app.use('/api/auth', authRoutes);
    app.use('/api/treinos', treinosRoutes);
    app.use('/api/aluno', alunoRoutes);

    // Página inicial do servidor
    app.get('/', (req, res) => {
        res.send('Servidor iFSports funcionando!');
    });

    // Testar conexão com MySQL
    app.get('/teste-banco', async (req, res) => {
        try {
            const [resultado] = await conexao.query(
                'SELECT DATABASE() AS banco'
            );

            res.json({
                mensagem: 'Conexão com o MySQL realizada!',
                banco: resultado[0].banco
            });

        } catch (erro) {
            console.error(erro);

            res.status(500).json({
                mensagem: 'Erro ao conectar com o banco de dados.'
            });
        }
    });

    // Iniciar servidor
    const PORT = process.env.PORT || 3000;

    app.listen(PORT, () => {
        console.log(`Servidor rodando em http://localhost:${PORT}`);
    });
