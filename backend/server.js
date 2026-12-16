require('dotenv').config();

const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const conexao = require('./database');

const authRoutes = require('./routes/auth');
const cadastroRoutes = require('./routes/cadastro');
const treinosRoutes = require('./routes/treinos');
const alunoRoutes = require('./routes/aluno');
const competicoesRoutes = require('./routes/competicoes');
const professorRoutes = require('./routes/professor');
const visitanteRoutes = require('./routes/visitante');

// Sem segredo do JWT o login não é seguro: não deixa o servidor iniciar
if (!process.env.JWT_SECRET) {
    console.error('ERRO: a variável JWT_SECRET não está definida.');
    process.exit(1);
}

const app = express();

// Pasta raiz do site (uma pasta acima de "backend")
const raiz = path.join(__dirname, '..');

// Atrás de proxy (hospedagem), o Express precisa confiar no proxy
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Cabeçalhos básicos de segurança
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
});

app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

// =============================
// API
// =============================
app.use('/api/cadastro', cadastroRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/treinos', treinosRoutes);
app.use('/api/aluno', alunoRoutes);
app.use('/api/competicoes', competicoesRoutes);
app.use('/api/professor', professorRoutes);
app.use('/api/visitante', visitanteRoutes);

// Verificação de saúde (usada pela hospedagem e para testes)
app.get('/api/saude', async (req, res) => {
    try {
        await conexao.query('SELECT 1');
        res.json({ ok: true });
    } catch (erro) {
        console.error('Erro na verificação de saúde:', erro);
        res.status(500).json({ ok: false });
    }
});

// Rota de API que não existe
app.use('/api', (req, res) => {
    res.status(404).json({ mensagem: 'Rota não encontrada.' });
});

// =============================
// SITE (front-end)
// Só pastas e páginas da lista abaixo ficam públicas.
// Nunca libere a pasta "backend" nem a raiz inteira.
// =============================
app.use('/css', express.static(path.join(raiz, 'css')));
app.use('/js', express.static(path.join(raiz, 'js')));
app.use('/assets', express.static(path.join(raiz, 'assets'), { maxAge: '7d' }));

const paginas = [
    'index',
    'criarconta',
    'aluno',
    'visitante',
    'dadosaluno',
    'meusesportes',
    'professor',
    'tliniprofessor',
    'frequencia',
    'atletas',
    'contato-professor',
    'fale-com-professor',
    'recuperarsenha',
    'novasenha'
];

paginas.forEach(pagina => {
    app.get(`/${pagina}.html`, (req, res) => {
        res.sendFile(path.join(raiz, `${pagina}.html`));
    });
});

// Página inicial = tela de login
app.get('/', (req, res) => {
    res.sendFile(path.join(raiz, 'index.html'));
});

// Qualquer outro endereço
app.use((req, res) => {
    res.status(404).send('Página não encontrada.');
});

// Erros inesperados
app.use((erro, req, res, next) => {
    console.error('Erro não tratado:', erro);
    res.status(500).json({ mensagem: 'Erro interno do servidor.' });
});

// =============================
// Iniciar servidor
// =============================
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
});