// Заполняет базу демо-данными: npm run seed
// Добавьте --reset, чтобы сначала очистить коллекцию: npm run seed -- --reset
require('dotenv').config();
const mongoose = require('mongoose');
const Organization = require('../models/organization');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/org_db';

const demo = [
    ['Тракторный завод «Вектор»', true, 15200, 2350],
    ['Карьерная техника «Гигант»', true, 11000, 2800],
    ['Комбайновый завод «Нива»', true, 8500, 1900],
    ['Завод бытовой техники «Полюс»', true, 6300, 1750],
    ['Электроника «Горизонт-М»', true, 1800, 1600],
    ['Фабрика белья «Лилия»', true, 2100, 1250],
    ['Молочный завод «Луговое»', true, 4600, 2100],
    ['Кондитерская фабрика «Шоколадница»', true, 1500, 1350],
    ['Шинный завод «Протектор»', true, 9700, 2200],
    ['НПЗ «Северный»', true, 7800, 3100],
    ['ИТ-компания «Код и Ко»', false, 9000, 5200],
    ['Игровая студия «Пиксельный танк»', false, 1200, 4800],
    ['Связь-Телеком', false, 18000, 1700],
    ['Банк «Надёжный»', false, 16500, 2400],
    ['Сеть магазинов «Корзинка»', false, 30000, 1300],
    ['Почтовая служба «Конверт»', false, 21000, 1050],
    ['Городская поликлиника №5', false, 240, 1400],
    ['Кофейня «Зерно»', false, 14, 1100],
    ['Типография «Полиграф»', true, 85, 1450],
    ['Столярная мастерская «Дуб»', true, 32, 1200],
    ['Студия дизайна «Пиксель»', false, 18, 2600],
    ['Автосервис «Мотор»', false, 45, 1550],
    ['Хлебозавод №1', true, 620, 1380],
    ['Молочный комбинат «Рассвет»', true, 940, 1480],
    ['Книжный магазин «Страница»', false, 12, 980]
].map(([name, isProduction, employees, avgSalary]) => ({ name, isProduction, employees, avgSalary }));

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
