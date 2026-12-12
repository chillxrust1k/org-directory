// Netlify Function: весь API работает как одна serverless-функция
const serverless = require('serverless-http');
const app = require('../../server');

const handler = serverless((req, res) => {
    // запросы приходят как /.netlify/functions/api/... — возвращаем привычный /api/...
    req.url = req.url.replace(/^\/\.netlify\/functions\/api/, '/api');
    return app(req, res);
});

module.exports.handler = async (event, context) => {
    context.callbackWaitsForEmptyEventLoop = false; // не ждать закрытия соединения с MongoDB
    return handler(event, context);
};
