const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const organizationRoutes = require('./routes/organizationRoutes');
const Organization = require('./models/organization');

const app = express();
const PORT = process.env.PORT || 3000;
const serverlessEnv = process.env.NETLIFY || process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/org_db';

app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// проверка для Render (Health Check Path: /api/health)
app.get('/api/health', (req, res) => {
    const ok = mongoose.connection.readyState === 1;
    res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'db-disconnected' });
});

app.use('/api/organizations', organizationRoutes);

app.use('/api', (req, res) => res.status(404).json({ message: 'Маршрут не найден' }));

// единый обработчик ошибок
app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ message: 'Некорректный JSON' });
    }
    if (err.name === 'ValidationError') {
        const errors = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
        return res.status(422).json({ message: 'Проверьте поля формы', errors });
    }
    console.error(err);
    res.status(500).json({ message: 'Внутренняя ошибка сервера' });
});

// Подключение к MongoDB. Mongoose буферизует запросы, пока соединение
// устанавливается, поэтому сервер можно запускать сразу.
mongoose
    .connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 })
    .then(async () => {
        console.log('MongoDB подключена');
        // пустая база заполняется демо-данными, чтобы сайт сразу было что показать
        if (process.env.SEED_ON_EMPTY !== 'false' && (await Organization.estimatedDocumentCount()) === 0) {
            // upsert по названию: безопасно, даже если несколько экземпляров стартуют одновременно
            await Organization.bulkWrite(require('./scripts/demo-data').map((org) => ({
                updateOne: { filter: { name: org.name }, update: { $setOnInsert: org }, upsert: true }
            })));
            console.log('База была пустой: добавлены демо-данные');
        }
    })
    .catch((err) => {
        console.error('Ошибка подключения к MongoDB:', err.message);
        if (!serverlessEnv) process.exit(1);
    });

// На Netlify/Vercel приложение работает как serverless-функция, listen не нужен
if (!serverlessEnv) {
    app.listen(PORT, () => console.log(`Сервер запущен: http://localhost:${PORT}`));
}

module.exports = app;
