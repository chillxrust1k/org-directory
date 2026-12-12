const Organization = require('../models/organization');
const { validateOrganization } = require('../middleware/validate');

const SORT_FIELDS = ['name', 'employees', 'avgSalary', 'createdAt'];
const MAX_LIMIT = 50;

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function num(value) {
    if (value === undefined || value === '') return undefined;
    const n = Number(value);
    return Number.isFinite(n) ? n : undefined;
}

// Собираем фильтр MongoDB из query-параметров
function buildFilter(query) {
    const filter = {};

    const q = typeof query.q === 'string' ? query.q.trim() : '';
    if (q) filter.name = { $regex: escapeRegex(q).slice(0, 100), $options: 'i' };

    if (query.type === 'production') filter.isProduction = true;
    if (query.type === 'other') filter.isProduction = false;

    const range = (field, min, max) => {
        if (min === undefined && max === undefined) return;
        filter[field] = {};
        if (min !== undefined) filter[field].$gte = min;
        if (max !== undefined) filter[field].$lte = max;
    };
    range('employees', num(query.minEmployees), num(query.maxEmployees));
    range('avgSalary', num(query.minSalary), num(query.maxSalary));

    return filter;
}

function sendValidation(res, errors) {
    return res.status(422).json({ message: 'Проверьте поля формы', errors });
}

async function nameTaken(name, exceptId) {
    const filter = { name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' } };
    if (exceptId) filter._id = { $ne: exceptId };
    return Boolean(await Organization.exists(filter));
}

// GET /api/organizations?q=&type=&minEmployees=&maxEmployees=&minSalary=&maxSalary=&sort=&order=&page=&limit=
exports.list = async (req, res, next) => {
    try {
        const filter = buildFilter(req.query);
        const sortField = SORT_FIELDS.includes(req.query.sort) ? req.query.sort : 'name';
        const order = req.query.order === 'desc' ? -1 : 1;
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), MAX_LIMIT);
        let page = Math.max(parseInt(req.query.page, 10) || 1, 1);

        const total = await Organization.countDocuments(filter);
        const pages = Math.max(Math.ceil(total / limit), 1);
        if (page > pages) page = pages;

        const items = await Organization.find(filter)
            .collation({ locale: 'ru', strength: 2 })
            .sort({ [sortField]: order, _id: 1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean();

        res.json({ items, total, page, pages, limit });
    } catch (err) {
        next(err);
    }
};

// GET /api/organizations/stats — сводка по текущему фильтру
exports.stats = async (req, res, next) => {
    try {
        const [s] = await Organization.aggregate([
            { $match: buildFilter(req.query) },
            {
                $group: {
                    _id: null,
                    count: { $sum: 1 },
                    production: { $sum: { $cond: ['$isProduction', 1, 0] } },
                    employees: { $sum: '$employees' },
                    avgSalary: { $avg: '$avgSalary' },
                    maxSalary: { $max: '$avgSalary' }
                }
            }
        ]);
        res.json(s ? { ...s, _id: undefined } : { count: 0, production: 0, employees: 0, avgSalary: 0, maxSalary: 0 });
    } catch (err) {
        next(err);
    }
};

// GET /api/organizations/report?maxAvgSalary=1500&minEmployees=100 — условие лабораторной
exports.report = async (req, res, next) => {
    try {
        const maxAvg = num(req.query.maxAvgSalary) ?? 1500;
        const minEmp = num(req.query.minEmployees) ?? 100;
        const opts = { collation: { locale: 'ru', strength: 2 } };
        const [lowSalary, bigProduction] = await Promise.all([
            Organization.find({ avgSalary: { $lt: maxAvg } }, null, opts).sort({ avgSalary: 1 }).lean(),
            Organization.find({ isProduction: true, employees: { $gt: minEmp } }, null, opts).sort({ employees: -1 }).lean()
        ]);
        res.json({ maxAvgSalary: maxAvg, minEmployees: minEmp, lowSalary, bigProduction });
    } catch (err) {
        next(err);
    }
};

exports.getOne = async (req, res, next) => {
    try {
        const org = await Organization.findById(req.params.id).lean();
        if (!org) return res.status(404).json({ message: 'Организация не найдена' });
        res.json(org);
    } catch (err) {
        next(err);
    }
};

exports.create = async (req, res, next) => {
    try {
        const { data, errors } = validateOrganization(req.body);
        if (Object.keys(errors).length) return sendValidation(res, errors);
        if (await nameTaken(data.name)) {
            return sendValidation(res, { name: 'Организация с таким названием уже есть' });
        }
        const org = await Organization.create(data);
        res.status(201).json(org);
    } catch (err) {
        next(err);
    }
};

exports.update = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { data, errors } = validateOrganization(req.body);
        if (Object.keys(errors).length) return sendValidation(res, errors);
        if (await nameTaken(data.name, id)) {
            return sendValidation(res, { name: 'Организация с таким названием уже есть' });
        }
        const org = await Organization.findByIdAndUpdate(id, data, { new: true, runValidators: true });
        if (!org) return res.status(404).json({ message: 'Организация не найдена' });
        res.json(org);
    } catch (err) {
        next(err);
    }
};

exports.rename = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { data, errors } = validateOrganization({ name: req.body.newName ?? req.body.name }, { partial: true });
        if (Object.keys(errors).length) return sendValidation(res, errors);
        if (await nameTaken(data.name, id)) {
            return sendValidation(res, { name: 'Организация с таким названием уже есть' });
        }
        const org = await Organization.findByIdAndUpdate(id, { name: data.name }, { new: true, runValidators: true });
        if (!org) return res.status(404).json({ message: 'Организация не найдена' });
        res.json(org);
    } catch (err) {
        next(err);
    }
};

exports.remove = async (req, res, next) => {
    try {
        const org = await Organization.findByIdAndDelete(req.params.id);
        if (!org) return res.status(404).json({ message: 'Организация не найдена' });
        res.json({ message: 'Организация удалена', id: org._id });
    } catch (err) {
        next(err);
    }
};
