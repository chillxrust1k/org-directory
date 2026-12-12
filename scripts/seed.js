// Заполняет базу демо-данными: npm run seed
// Добавьте --reset, чтобы сначала очистить коллекцию: npm run seed -- --reset
require('dotenv').config();
const mongoose = require('mongoose');
const Organization = require('../models/organization');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/org_db';

const demo = require('./demo-data');

(async () => {
    await mongoose.connect(MONGO_URI);
    if (process.argv.includes('--reset')) {
        await Organization.deleteMany({});
        console.log('Коллекция очищена');
    }
    let added = 0;
    for (const org of demo) {
        const res = await Organization.updateOne({ name: org.name }, { $setOnInsert: org }, { upsert: true });
        added += res.upsertedCount;
    }
    console.log(`Добавлено организаций: ${added} (всего демо-записей: ${demo.length})`);
    await mongoose.disconnect();
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
