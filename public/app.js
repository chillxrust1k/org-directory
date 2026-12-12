const API = '/api/organizations';
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const fmtInt = new Intl.NumberFormat('ru-RU');
const fmtMoney = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- состояние (синхронизируется с адресной строкой) ----------
const state = {
    q: '', type: 'all', minEmployees: '', maxEmployees: '', minSalary: '', maxSalary: '',
    sort: 'name', order: 'asc', page: 1, limit: 10
};
const FILTER_KEYS = ['q', 'type', 'minEmployees', 'maxEmployees', 'minSalary', 'maxSalary'];

function readUrl() {
    const p = new URLSearchParams(location.search);
    for (const key of Object.keys(state)) {
        if (p.has(key)) state[key] = ['page', 'limit'].includes(key) ? Number(p.get(key)) || state[key] : p.get(key);
    }
}

function writeUrl() {
    const p = new URLSearchParams();
    const defaults = { type: 'all', sort: 'name', order: 'asc', page: 1, limit: 10 };
    for (const [k, v] of Object.entries(state)) {
        if (v !== '' && v !== defaults[k]) p.set(k, v);
    }
    const qs = p.toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
}

function queryString(extra = {}) {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...state, ...extra })) if (v !== '' && v !== 'all') p.set(k, v);
    return p.toString();
}

// ---------- запросы ----------
async function api(url, options = {}) {
    const res = await fetch(url, {
        headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
        ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const err = new Error(data.message || `Ошибка ${res.status}`);
        err.errors = data.errors;
        throw err;
    }
    return data;
}

// ---------- уведомления ----------
function toast(text, kind = 'ok') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = text;
    $('#toasts').append(el);
    setTimeout(() => el.classList.add('hide'), 2600);
    setTimeout(() => el.remove(), 3000);
}

// ---------- загрузка и отрисовка ----------
const tbody = $('#org-body');
let loadToken = 0;

async function load() {
    const token = ++loadToken;
    writeUrl();
    $('.table-panel').classList.add('loading');
    try {
        const [list, stats] = await Promise.all([
            api(`${API}?${queryString()}`),
            api(`${API}/stats?${queryString()}`)
        ]);
        if (token !== loadToken) return; // пришёл устаревший ответ
        state.page = list.page;
        renderTable(list.items);
        renderPagination(list);
        renderStats(stats);
        $('#found').textContent = list.total ? `найдено: ${list.total}` : '';
        $('#empty').hidden = list.total > 0;
        $('.table-wrap').hidden = list.total === 0;
    } catch (err) {
        console.error(err);
        toast('Не удалось загрузить данные. Сервер доступен?', 'error');
    } finally {
        if (token === loadToken) $('.table-panel').classList.remove('loading');
    }
}

function highlight(text) {
    const frag = document.createDocumentFragment();
    const q = state.q.trim();
    if (!q) { frag.append(text); return frag; }
    const lower = text.toLowerCase();
    const needle = q.toLowerCase();
    let i = 0;
    let at;
    while ((at = lower.indexOf(needle, i)) !== -1) {
        frag.append(text.slice(i, at));
        const mark = document.createElement('mark');
        mark.textContent = text.slice(at, at + needle.length);
        frag.append(mark);
        i = at + needle.length;
    }
    frag.append(text.slice(i));
    return frag;
}

function cell(label, content, cls) {
    const td = document.createElement('td');
    td.dataset.label = label;
    if (cls) td.className = cls;
    if (content instanceof Node) td.append(content); else td.textContent = content;
    return td;
}

function actionBtn(text, action, cls, title) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn small ${cls}`;
    b.dataset.action = action;
    b.textContent = text;
    if (title) b.title = title;
    return b;
}

function renderTable(items) {
    tbody.replaceChildren();
    for (const org of items) {
        const tr = document.createElement('tr');
        tr.dataset.id = org._id;
        tr._org = org;

        const tag = document.createElement('span');
        tag.className = `tag ${org.isProduction ? 'prod' : ''}`;
        tag.textContent = org.isProduction ? 'Производственная' : 'Непроизводственная';

        const actions = document.createElement('div');
        actions.className = 'actions';
        actions.append(
            actionBtn('Изменить', 'edit', 'secondary'),
            actionBtn('Переим.', 'rename', 'ghost', 'Изменить только название'),
            actionBtn('Удалить', 'delete', 'ghost danger-text')
        );

        tr.append(
            cell('Название', highlight(org.name), 'name-cell'),
            cell('Тип', tag),
            cell('Сотрудников', fmtInt.format(org.employees), 'num'),
            cell('Ср. заработок', fmtMoney.format(org.avgSalary), 'num'),
            cell('', actions, 'actions-col')
        );
        tbody.append(tr);
    }

    $$('.sort').forEach((b) => {
        const active = b.dataset.sort === state.sort;
        b.classList.toggle('active', active);
        b.dataset.dir = active ? state.order : '';
        b.closest('th').setAttribute('aria-sort', active ? (state.order === 'asc' ? 'ascending' : 'descending') : 'none');
    });
}

function renderPagination({ page, pages, total }) {
    const nav = $('#pagination');
    nav.replaceChildren();
    if (pages <= 1 || !total) return;

    const add = (label, target, { disabled = false, current = false } = {}) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.disabled = disabled;
        if (current) { b.className = 'current'; b.setAttribute('aria-current', 'page'); }
        b.addEventListener('click', () => { state.page = target; load(); $('.table-panel').scrollIntoView({ behavior: 'smooth' }); });
        nav.append(b);
    };
    const gap = () => { const s = document.createElement('span'); s.textContent = '…'; nav.append(s); };

    add('‹', page - 1, { disabled: page === 1 });
    const shown = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
    let prev = 0;
    for (const n of [...shown].sort((a, b) => a - b)) {
        if (n - prev > 1) gap();
        add(String(n), n, { current: n === page });
        prev = n;
    }
    add('›', page + 1, { disabled: page === pages });
}

function renderStats(s) {
    $('#st-count').textContent = fmtInt.format(s.count);
    $('#st-prod').textContent = fmtInt.format(s.production);
    $('#st-emp').textContent = fmtInt.format(s.employees);
    $('#st-salary').textContent = s.count ? fmtMoney.format(s.avgSalary) : '—';
}

// ---------- поиск и фильтры ----------
let debounceTimer;
function onFilterChange() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => { state.page = 1; load(); }, 300);
}

$('#q').addEventListener('input', (e) => { state.q = e.target.value; onFilterChange(); });

for (const id of ['minEmployees', 'maxEmployees', 'minSalary', 'maxSalary']) {
    $(`#${id}`).addEventListener('input', (e) => { state[id] = e.target.value; onFilterChange(); });
}

$('#limit').addEventListener('change', (e) => { state.limit = Number(e.target.value); state.page = 1; load(); });

$$('.segmented button').forEach((b) => b.addEventListener('click', () => {
    state.type = b.dataset.type;
    state.page = 1;
    syncControls();
    load();
}));

$('#toggle-filters').addEventListener('click', (e) => {
    const box = $('#more-filters');
    box.hidden = !box.hidden;
    e.currentTarget.setAttribute('aria-expanded', String(!box.hidden));
});

function resetFilters() {
    for (const k of FILTER_KEYS) state[k] = k === 'type' ? 'all' : '';
    state.page = 1;
    syncControls();
    load();
}
$('#reset-filters').addEventListener('click', resetFilters);
$('#empty-reset').addEventListener('click', resetFilters);

$$('.sort').forEach((b) => b.addEventListener('click', () => {
    if (state.sort === b.dataset.sort) state.order = state.order === 'asc' ? 'desc' : 'asc';
    else { state.sort = b.dataset.sort; state.order = b.dataset.sort === 'name' ? 'asc' : 'desc'; }
    state.page = 1;
    load();
}));

function syncControls() {
    $('#q').value = state.q;
    for (const id of ['minEmployees', 'maxEmployees', 'minSalary', 'maxSalary']) $(`#${id}`).value = state[id];
    $('#limit').value = String(state.limit);
    $$('.segmented button').forEach((b) => b.classList.toggle('active', b.dataset.type === state.type));
    const hasExtra = ['minEmployees', 'maxEmployees', 'minSalary', 'maxSalary'].some((k) => state[k] !== '');
    $('#toggle-filters').classList.toggle('has-value', hasExtra);
    if (hasExtra) { $('#more-filters').hidden = false; $('#toggle-filters').setAttribute('aria-expanded', 'true'); }
}

// ---------- форма добавления / изменения ----------
const dialog = $('#org-dialog');
const form = $('#org-form');

function openForm(org) {
    form.reset();
    clearErrors();
    $('#org-id').value = org?._id || '';
    $('#form-title').textContent = org ? 'Изменить организацию' : 'Новая организация';
    $('#save-label').textContent = org ? 'Обновить' : 'Сохранить';
    if (org) {
        $('#name').value = org.name;
        $('#employees').value = org.employees;
        $('#avgSalary').value = org.avgSalary;
        $('#isProduction').checked = org.isProduction;
    }
    dialog.showModal();
    $('#name').focus();
}

function clearErrors() {
    $$('.field-error', form).forEach((el) => { el.textContent = ''; });
    $$('input', form).forEach((el) => el.removeAttribute('aria-invalid'));
}

function showErrors(errors = {}) {
    for (const [field, msg] of Object.entries(errors)) {
        const slot = $(`.field-error[data-for="${field}"]`, form);
        if (slot) slot.textContent = msg;
        $(`#${field}`, form)?.setAttribute('aria-invalid', 'true');
    }
    const first = Object.keys(errors)[0];
    if (first) $(`#${first}`, form)?.focus();
}

// та же проверка, что и на сервере — чтобы ошибка была видна сразу
function validateClient(d) {
    const e = {};
    if (!d.name) e.name = 'Введите название';
    else if (d.name.length < 2) e.name = 'Название не короче 2 символов';
    if (d.employees === '') e.employees = 'Укажите количество сотрудников';
    else if (!Number.isInteger(Number(d.employees))) e.employees = 'Должно быть целое число';
    else if (Number(d.employees) < 0) e.employees = 'Не может быть меньше 0';
    if (d.avgSalary === '') e.avgSalary = 'Укажите средний заработок';
    else if (Number(d.avgSalary) < 0) e.avgSalary = 'Не может быть меньше 0';
    return e;
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors();
    const data = {
        name: $('#name').value.trim(),
        employees: $('#employees').value,
        avgSalary: $('#avgSalary').value,
        isProduction: $('#isProduction').checked
    };
    const errors = validateClient(data);
    if (Object.keys(errors).length) return showErrors(errors);

    const id = $('#org-id').value;
    const btn = $('#save-btn');
    btn.disabled = true;
    try {
        await api(id ? `${API}/${id}` : API, { method: id ? 'PUT' : 'POST', body: JSON.stringify(data) });
        dialog.close();
        toast(id ? 'Изменения сохранены' : 'Организация добавлена');
        load();
    } catch (err) {
        if (err.errors) showErrors(err.errors);
        else toast(err.message, 'error');
    } finally {
        btn.disabled = false;
    }
});

form.addEventListener('input', (e) => {
    const slot = $(`.field-error[data-for="${e.target.id}"]`, form);
    if (slot) { slot.textContent = ''; e.target.removeAttribute('aria-invalid'); }
});

$('#add-btn').addEventListener('click', () => openForm());

$$('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
$$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

// ---------- действия в таблице ----------
tbody.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const tr = btn.closest('tr');
    const org = tr._org;
    if (btn.dataset.action === 'edit') openForm(org);
    if (btn.dataset.action === 'delete') askDelete(org);
    if (btn.dataset.action === 'rename') startRename(tr, org);
});

let pendingDelete = null;
function askDelete(org) {
    pendingDelete = org;
    $('#confirm-text').textContent = `«${org.name}» будет удалена без возможности восстановления.`;
    $('#confirm-dialog').showModal();
}

$('#confirm-yes').addEventListener('click', async () => {
    const org = pendingDelete;
    $('#confirm-dialog').close();
    if (!org) return;
    try {
        await api(`${API}/${org._id}`, { method: 'DELETE' });
        toast('Организация удалена');
        load();
    } catch (err) {
        toast(err.message, 'error');
    }
});

// переименование прямо в таблице: Enter — сохранить, Esc — отмена
function startRename(tr, org) {
    const td = $('.name-cell', tr);
    if ($('input', td)) return;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = org.name;
    input.maxLength = 100;
    input.className = 'inline-input';
    input.setAttribute('aria-label', 'Новое название');
    td.replaceChildren(input);
    input.focus();
    input.select();

    let done = false;
    const finish = async (save) => {
        if (done) return;
        done = true;
        const name = input.value.trim();
        if (!save || name === org.name) { td.replaceChildren(highlight(org.name)); return; }
        try {
            await api(`${API}/${org._id}/rename`, { method: 'PATCH', body: JSON.stringify({ newName: name }) });
            toast('Название изменено');
            load();
        } catch (err) {
            toast(err.errors?.name || err.message, 'error');
            td.replaceChildren(highlight(org.name));
        }
    };
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') finish(true);
        if (e.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));
}

// ---------- выборка по условию задания ----------
$('#report-btn').addEventListener('click', async () => {
    const maxAvgSalary = $('#maxAvgSalary').value || 0;
    const minEmployees = $('#minEmployeesReport').value || 0;
    try {
        const r = await api(`${API}/report?maxAvgSalary=${maxAvgSalary}&minEmployees=${minEmployees}`);

        console.log(`Организации со средним заработком ниже ${r.maxAvgSalary}:`);
        r.lowSalary.forEach((o) => console.log(`- ${o.name} | ср. зарплата: ${o.avgSalary}, сотрудников: ${o.employees}`));
        console.log(`Производственные организации с количеством сотрудников больше ${r.minEmployees}:`);
        r.bigProduction.forEach((o) => console.log(`- ${o.name} | сотрудников: ${o.employees}, ср. зарплата: ${o.avgSalary}`));

        const box = $('#report');
        box.replaceChildren(
            reportBlock(`Заработок ниже ${fmtMoney.format(r.maxAvgSalary)}`, r.lowSalary, (o) => fmtMoney.format(o.avgSalary)),
            reportBlock(`Производственные, сотрудников > ${fmtInt.format(r.minEmployees)}`, r.bigProduction, (o) => `${fmtInt.format(o.employees)} чел.`)
        );
        box.hidden = false;
    } catch (err) {
        toast(err.message, 'error');
    }
});

function reportBlock(title, items, value) {
    const div = document.createElement('div');
    div.className = 'report-block';
    const h = document.createElement('h3');
    h.textContent = `${title} — ${items.length}`;
    const ul = document.createElement('ul');
    if (!items.length) {
        const li = document.createElement('li');
        li.className = 'muted';
        li.textContent = 'нет подходящих';
        ul.append(li);
    }
    for (const o of items) {
        const li = document.createElement('li');
        const n = document.createElement('span');
        n.textContent = o.name;
        const v = document.createElement('b');
        v.textContent = value(o);
        li.append(n, v);
        ul.append(li);
    }
    div.append(h, ul);
    return div;
}

// ---------- горячие клавиши ----------
document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
        e.preventDefault();
        $('#q').focus();
    }
});

// ---------- старт ----------
readUrl();
syncControls();
load();
