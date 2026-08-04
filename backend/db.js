const { Pool } = require('pg');
require('dotenv').config();

// Detectamos si estamos en producción (Render) o local
const isProduction = process.env.NODE_ENV === 'production' || process.env.DB_HOST?.includes('render.com');

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
    ssl: isProduction ? { rejectUnauthorized: false } : false
});

module.exports = pool;