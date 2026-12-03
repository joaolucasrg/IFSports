const mysql = require('mysql2/promise');
require('dotenv').config();

const conexao = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    charset: 'utf8mb4',
    timezone: '-03:00',
    // Bancos na nuvem costumam exigir SSL. Ative com DB_SSL=true no .env
    ssl: process.env.DB_SSL === 'true'
        ? { rejectUnauthorized: false }
        : undefined,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Toda conexão nova usa o horário de Brasília.
// Assim NOW() e as views de "próximos treinos" ficam corretas.
conexao.pool.on('connection', (conn) => {
    conn.query("SET time_zone = '-03:00'");
});

module.exports = conexao;