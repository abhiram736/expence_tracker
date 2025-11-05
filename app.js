(function() {
  const STORAGE_KEY = 'expense_tracker_expenses_v1';

  const form = document.getElementById('expense-form');
  const dateInput = document.getElementById('date');
  const descriptionInput = document.getElementById('description');
  const amountInput = document.getElementById('amount');
  const categoryInput = document.getElementById('category');

  const tableBody = document.querySelector('#expenses-table tbody');
  const tableTotal = document.getElementById('table-total');

  const searchInput = document.getElementById('search');
  const filterCategory = document.getElementById('filter-category');
  const filterRange = document.getElementById('filter-range');

  const kpiWeek = document.getElementById('kpi-week');
  const kpiMonth = document.getElementById('kpi-month');
  const kpiAll = document.getElementById('kpi-all');

  let sortBy = 'date';
  let sortDir = 'desc';

  // Charts
  let weeklyChart;
  let monthCategoryChart;

  function todayISO() {
    const d = new Date();
    const tzOff = d.getTimezoneOffset();
    const local = new Date(d.getTime() - tzOff * 60 * 1000);
    return local.toISOString().slice(0, 10);
  }

  function loadExpenses() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error('Failed to parse storage', e);
      return [];
    }
  }

  function saveExpenses(expenses) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  }

  function addExpense(expense) {
    const expenses = loadExpenses();
    expenses.push(expense);
    saveExpenses(expenses);
  }

  function deleteExpense(id) {
    const expenses = loadExpenses().filter(e => e.id !== id);
    saveExpenses(expenses);
  }

  function formatCurrency(value) {
    const n = Number(value || 0);
    return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function startOfWeek(d) {
    const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const day = date.getUTCDay();
    const diff = (day + 6) % 7; // Monday=0
    date.setUTCDate(date.getUTCDate() - diff);
    return date; // UTC midnight Monday
  }

  function startOfMonth(d) {
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  }

  function parseISOToUTC(iso) {
    const [y, m, day] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, day));
  }

  function filterExpenses(expenses) {
    const q = (searchInput.value || '').trim().toLowerCase();
    const cat = filterCategory.value || '';
    const range = filterRange.value;

    const now = new Date();
    const nowUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const sow = startOfWeek(nowUTC);
    const som = startOfMonth(nowUTC);

    const fromDate = (function() {
      if (range === 'this-week') return sow;
      if (range === 'this-month') return som;
      if (range === 'last-30') return new Date(Date.UTC(nowUTC.getUTCFullYear(), nowUTC.getUTCMonth(), nowUTC.getUTCDate() - 30));
      return null;
    })();

    return expenses.filter(e => {
      if (q && !(e.description || '').toLowerCase().includes(q)) return false;
      if (cat && e.category !== cat) return false;
      if (fromDate) {
        const d = parseISOToUTC(e.date);
        if (d < fromDate) return false;
      }
      return true;
    });
  }

  function sortExpenses(expenses) {
    const sorted = [...expenses].sort((a, b) => {
      let va, vb;
      if (sortBy === 'date') {
        va = a.date;
        vb = b.date;
      } else if (sortBy === 'amount') {
        va = Number(a.amount);
        vb = Number(b.amount);
      } else if (sortBy === 'category') {
        va = a.category;
        vb = b.category;
      } else {
        va = a.date;
        vb = b.date;
      }
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return sorted;
  }

  function renderTable() {
    const filtered = sortExpenses(filterExpenses(loadExpenses()));
    const rows = filtered.map(e => {
      return `<tr>
        <td>${e.date}</td>
        <td>${escapeHtml(e.description)}</td>
        <td>${escapeHtml(e.category)}</td>
        <td class="num">${formatCurrency(e.amount)}</td>
        <td class="num"><button class="delete-btn" data-id="${e.id}">Delete</button></td>
      </tr>`;
    });
    tableBody.innerHTML = rows.join('');

    const total = filtered.reduce((s, e) => s + Number(e.amount || 0), 0);
    tableTotal.textContent = formatCurrency(total);

    tableBody.querySelectorAll('button.delete-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        deleteExpense(btn.getAttribute('data-id'));
        drawAll();
      });
    });
  }

  function escapeHtml(s) {
    return String(s || '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function computeKPIs() {
    const expenses = loadExpenses();
    const now = new Date();
    const nowUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const sow = startOfWeek(nowUTC);
    const som = startOfMonth(nowUTC);

    let week = 0, month = 0, all = 0;
    for (const e of expenses) {
      const amt = Number(e.amount || 0);
      all += amt;
      const d = parseISOToUTC(e.date);
      if (d >= sow) week += amt;
      if (d >= som) month += amt;
    }
    kpiWeek.textContent = formatCurrency(week);
    kpiMonth.textContent = formatCurrency(month);
    kpiAll.textContent = formatCurrency(all);
  }

  function computeWeeklyTotals(lastNWeeks = 8) {
    const expenses = loadExpenses();
    const now = new Date();
    const nowUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const startThisWeek = startOfWeek(nowUTC);

    const buckets = [];
    for (let i = 0; i < lastNWeeks; i++) {
      const start = new Date(startThisWeek);
      start.setUTCDate(start.getUTCDate() - i * 7);
      const end = new Date(start);
      end.setUTCDate(end.getUTCDate() + 7);
      buckets.push({ start, end, total: 0 });
    }

    for (const e of expenses) {
      const d = parseISOToUTC(e.date);
      for (const b of buckets) {
        if (d >= b.start && d < b.end) {
          b.total += Number(e.amount || 0);
          break;
        }
      }
    }

    const labels = buckets.map(b => {
      const m = b.start.getUTCMonth() + 1;
      const d = b.start.getUTCDate();
      return `${m}/${d}`;
    }).reverse();
    const data = buckets.map(b => b.total).reverse();
    return { labels, data };
  }

  function computeMonthByCategory() {
    const expenses = loadExpenses();
    const now = new Date();
    const nowUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const som = startOfMonth(nowUTC);
    const map = new Map();
    for (const e of expenses) {
      const d = parseISOToUTC(e.date);
      if (d >= som) {
        const key = e.category || 'Other';
        map.set(key, (map.get(key) || 0) + Number(e.amount || 0));
      }
    }
    const labels = Array.from(map.keys());
    const data = Array.from(map.values());
    return { labels, data };
  }

  function drawWeeklyChart() {
    const ctx = document.getElementById('weeklyChart');
    const { labels, data } = computeWeeklyTotals(8);
    if (weeklyChart) weeklyChart.destroy();
    weeklyChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Total',
          data,
          backgroundColor: 'rgba(59, 130, 246, 0.5)',
          borderColor: 'rgba(59, 130, 246, 1)',
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true }
        }
      }
    });
  }

  function drawMonthCategoryChart() {
    const ctx = document.getElementById('monthCategoryChart');
    const { labels, data } = computeMonthByCategory();
    if (monthCategoryChart) monthCategoryChart.destroy();
    const palette = [
      '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#84cc16'
    ];
    monthCategoryChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: labels.map((_, i) => palette[i % palette.length]),
          borderColor: '#0f1520'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } }
      }
    });
  }

  function drawAll() {
    renderTable();
    computeKPIs();
    drawWeeklyChart();
    drawMonthCategoryChart();
  }

  function initDefaultDate() {
    dateInput.value = todayISO();
  }

  // Event handlers
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const payload = {
      id: crypto.randomUUID(),
      date: dateInput.value,
      description: descriptionInput.value.trim(),
      category: categoryInput.value,
      amount: Number(amountInput.value)
    };
    if (!payload.date || !payload.description || !payload.category || !payload.amount) return;

    addExpense(payload);
    descriptionInput.value = '';
    amountInput.value = '';
    initDefaultDate();
    drawAll();
  });

  document.querySelectorAll('#expenses-table thead th[data-sort]')
    .forEach(th => th.addEventListener('click', () => {
      const key = th.getAttribute('data-sort');
      if (sortBy === key) {
        sortDir = sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        sortBy = key;
        sortDir = key === 'date' ? 'desc' : 'asc';
      }
      drawAll();
    }));

  [searchInput, filterCategory, filterRange].forEach(el => {
    el.addEventListener('input', () => drawAll());
    el.addEventListener('change', () => drawAll());
  });

  // Initial load
  initDefaultDate();
  drawAll();
})();


