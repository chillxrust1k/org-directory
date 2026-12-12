const { Schema, model } = require('mongoose');

const organizationSchema = new Schema(
    {
        name: {
            type: String,
            required: [true, 'Название обязательно'],
            trim: true,
            minlength: [2, 'Название не короче 2 символов'],
            maxlength: [100, 'Название не длиннее 100 символов']
        },
        isProduction: { type: Boolean, default: false },
        employees: {
            type: Number,
            required: [true, 'Укажите количество сотрудников'],
            min: [0, 'Сотрудников не может быть меньше 0'],
            max: [10000000, 'Слишком большое число сотрудников'],
            validate: {
                validator: Number.isInteger,
                message: 'Количество сотрудников должно быть целым'
            }
        },
        avgSalary: {
            type: Number,
            required: [true, 'Укажите средний заработок'],
            min: [0, 'Заработок не может быть меньше 0'],
            max: [100000000, 'Слишком большой заработок']
        }
    },
    { timestamps: true }
);

// индекс для сортировки и проверки дублей по названию
organizationSchema.index({ name: 1 });

module.exports = model('Organization', organizationSchema);
