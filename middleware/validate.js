const mongoose = require('mongoose');

// Проверка данных организации. Возвращает { data, errors }.
// partial = true — для переименования (проверяем только name).
function validateOrganization(body = {}, { partial = false } = {}) {
    const errors = {};
    const data = {};

    const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
    if (!name) errors.name = 'Введите название';
    else if (name.length < 2) errors.name = 'Название не короче 2 символов';
    else if (name.length > 100) errors.name = 'Название не длиннее 100 символов';
    else data.name = name;

    if (partial) return { data, errors };

    const employees = Number(body.employees);
    if (body.employees === '' || body.employees === undefined || body.employees === null || Number.isNaN(employees)) {
        errors.employees = 'Укажите количество сотрудников';
    } else if (!Number.isInteger(employees)) errors.employees = 'Должно быть целое число';
    else if (employees < 0) errors.employees = 'Не может быть меньше 0';
    else if (employees > 10000000) errors.employees = 'Слишком большое число';
    else data.employees = employees;

    const avgSalary = Number(body.avgSalary);
    if (body.avgSalary === '' || body.avgSalary === undefined || body.avgSalary === null || Number.isNaN(avgSalary)) {
        errors.avgSalary = 'Укажите средний заработок';
    } else if (avgSalary < 0) errors.avgSalary = 'Не может быть меньше 0';
    else if (avgSalary > 100000000) errors.avgSalary = 'Слишком большое значение';
    else data.avgSalary = Math.round(avgSalary * 100) / 100;

    data.isProduction = body.isProduction === true || body.isProduction === 'true' || body.isProduction === 'on';

    return { data, errors };
}

function checkId(req, res, next) {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: 'Некорректный id' });
    }
    next();
}

module.exports = { validateOrganization, checkId };
