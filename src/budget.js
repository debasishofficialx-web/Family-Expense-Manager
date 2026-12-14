let editingBudgetId = null;
let activeBudgetPeriod = '';

const $ = id => document.getElementById(id);

const formatPeriod = value => {
  const [year, month] = String(value || '').split('-').map(Number);
  if (!year || !month || month < 1 || month > 12) return '';
  return new Intl.DateTimeFormat('bn-IN', { month: 'long', year: 'numeric' })
    .format(new Date(year, month - 1, 1));
};

export async function budgetPage({ rows, first, run, render, money, toPaise, today, esc }) {
  const currentMonth = today().slice(0, 7);
  if (!activeBudgetPeriod) activeBudgetPeriod = currentMonth;
  const [year, month] = activeBudgetPeriod.split('-').map(Number);

  if (!year || !month || month < 1 || month > 12) {
    activeBudgetPeriod = currentMonth;
    return budgetPage({ rows, first, run, render, money, toPaise, today, esc });
  }

  const categories = await rows(
    "SELECT id, name FROM categories WHERE category_type='expense' AND is_active=1 ORDER BY name"
  );

  const budgets = await rows(`
    SELECT
      b.id,
      b.category_id,
      b.budget_amount_paise,
      b.month,
      b.year,
      c.name AS category_name,
      COALESCE((
        SELECT SUM(t.amount_paise)
        FROM transactions t
        WHERE t.category_id = b.category_id
          AND t.transaction_type = 'expense'
          AND t.is_deleted = 0
          AND substr(t.transaction_date, 1, 7) = ?
      ), 0) AS spent_paise
    FROM budgets b
    LEFT JOIN categories c ON c.id = b.category_id
    WHERE b.month = ? AND b.year = ?
    ORDER BY c.name COLLATE NOCASE, b.id
  `, [activeBudgetPeriod, month, year]);

  const totalBudget = budgets.reduce((sum, item) => sum + Number(item.budget_amount_paise || 0), 0);
  const totalSpent = budgets.reduce((sum, item) => sum + Number(item.spent_paise || 0), 0);
  const totalRemaining = totalBudget - totalSpent;
  const percent = totalBudget > 0 ? Math.round(totalSpent * 100 / totalBudget) : 0;

  const cards = budgets.map(item => {
    const limit = Number(item.budget_amount_paise || 0);
    const spent = Number(item.spent_paise || 0);
    const remaining = limit - spent;
    const ratio = limit > 0 ? Math.min(100, Math.round(spent * 100 / limit)) : 0;
    const over = spent > limit;
    const spentPercent = limit > 0 ? Math.round(spent * 100 / limit) : 0;

    return `
      <article class="transaction-card" data-budget-card="${item.id}">
        <div class="transaction-card-main">
          <div class="transaction-card-icon expense">৳</div>
          <div class="transaction-card-info">
            <strong>${esc(item.category_name || 'মুছে ফেলা খাত')}</strong>
            <small>বাজেট: ${money(limit)} · খরচ: ${money(spent)}</small>
          </div>
          <strong class="transaction-amount ${over ? 'expense' : 'income'}">${money(remaining)}</strong>
        </div>
        <div style="height:9px;background:#e7edf5;border-radius:9px;overflow:hidden;margin:10px 0 6px">
          <div style="height:100%;width:${ratio}%;background:${over ? '#dc5865' : '#159b65'};border-radius:9px"></div>
        </div>
        <small style="color:${over ? '#c43d4d' : '#77849a'}">${over ? `বাজেটের চেয়ে ${money(spent - limit)} বেশি খরচ হয়েছে` : `আরও ${money(remaining)} খরচ করা যাবে`} · ${spentPercent}% খরচ হয়েছে</small>
        <div class="transaction-actions">
          <button type="button" data-budget-edit="${item.id}">সম্পাদনা</button>
          <button type="button" class="danger-action" data-budget-delete="${item.id}">মুছুন</button>
        </div>
      </article>`;
  }).join('');

  render('বাজেট', `
    <section class="entry-form" style="margin-bottom:14px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <strong>মাসিক বাজেট</strong>
        <input id="budgetPeriod" type="month" value="${esc(activeBudgetPeriod)}" aria-label="বাজেটের মাস" style="width:auto;min-width:150px;margin:0">
      </div>
      <p class="helper-text" style="margin:8px 0 0">মাস নির্বাচন করলে ওই মাসের প্রতিটি খাতের বাজেট ও খরচ দেখা যাবে।</p>
    </section>

    <section class="summary-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
      <div class="summary-card"><span>মোট বাজেট</span><h2>${money(totalBudget)}</h2></div>
      <div class="summary-card expense"><span>মোট খরচ</span><h2>${money(totalSpent)}</h2></div>
      <div class="summary-card ${totalRemaining < 0 ? 'expense' : 'savings'}" style="grid-column:1/-1">
        <span>${totalRemaining < 0 ? 'বাজেটের অতিরিক্ত খরচ' : 'অবশিষ্ট বাজেট'}</span>
        <h2>${money(Math.abs(totalRemaining))}</h2>
        <small>${budgets.length ? `${formatPeriod(activeBudgetPeriod)} · ${percent}% খরচ হয়েছে` : 'এই মাসে এখনও বাজেট তৈরি হয়নি'}</small>
      </div>
    </section>

    <form class="entry-form" id="budgetForm">
      <h3 style="margin:0 0 8px;color:#102b5c" id="budgetFormTitle">নতুন বাজেট যোগ করুন</h3>
      <label for="budgetCategory">ব্যয়ের খাত</label>
      <select id="budgetCategory" required>
        <option value="">খাত নির্বাচন করুন</option>
        ${categories.map(category => `<option value="${category.id}">${esc(category.name)}</option>`).join('')}
      </select>
      <label for="budgetAmount">বাজেটের পরিমাণ (₹)</label>
      <input id="budgetAmount" type="number" min="0.01" step="0.01" required placeholder="যেমন 5000">
      <div style="display:flex;gap:8px">
        <button class="save-btn" id="budgetSave" type="submit">বাজেট সংরক্ষণ করুন</button>
        <button class="text-action" id="budgetCancel" type="button" style="display:none">বাতিল</button>
      </div>
      ${categories.length ? '' : '<p class="helper-text">প্রথমে Categories থেকে অন্তত একটি সক্রিয় ব্যয়ের খাত তৈরি করুন।</p>'}
    </form>

    <section class="section">
      <div class="section-heading"><h3>${esc(formatPeriod(activeBudgetPeriod))} — খাতভিত্তিক বাজেট</h3></div>
      <div class="transaction-list">${cards || '<div class="empty-state"><div>📊</div><strong>এই মাসে কোনো বাজেট নেই</strong><small>উপরের ফর্ম থেকে প্রথম বাজেটটি তৈরি করুন।</small></div>'}</div>
    </section>
  `, true);

  const resetForm = () => {
    editingBudgetId = null;
    $('budgetForm')?.reset();
    const title = $('budgetFormTitle');
    const save = $('budgetSave');
    const cancel = $('budgetCancel');
    if (title) title.textContent = 'নতুন বাজেট যোগ করুন';
    if (save) save.textContent = 'বাজেট সংরক্ষণ করুন';
    if (cancel) cancel.style.display = 'none';
  };

  $('budgetPeriod')?.addEventListener('change', event => {
    const value = event.target.value;
    if (!/^\d{4}-\d{2}$/.test(value)) return;
    activeBudgetPeriod = value;
    editingBudgetId = null;
    budgetPage({ rows, first, run, render, money, toPaise, today, esc });
  });

  $('budgetForm')?.addEventListener('submit', async event => {
    event.preventDefault();

    try {
      const categoryId = Number($('budgetCategory')?.value);
      const amount = toPaise($('budgetAmount')?.value);

      if (!categoryId || !amount || amount <= 0) {
        alert('সঠিক খাত ও বাজেটের পরিমাণ দিন।');
        return;
      }

      const existing = await first(
        'SELECT id FROM budgets WHERE category_id=? AND month=? AND year=? AND id<>COALESCE(?, -1) LIMIT 1',
        [categoryId, month, year, editingBudgetId]
      );

      if (existing && editingBudgetId) {
        alert('এই মাসে এই খাতের বাজেট আগে থেকেই আছে।');
        return;
      } else if (existing) {
        await run('UPDATE budgets SET budget_amount_paise=? WHERE id=?', [amount, existing.id]);
      } else if (editingBudgetId) {
        await run(
          'UPDATE budgets SET category_id=?, budget_amount_paise=?, month=?, year=? WHERE id=?',
          [categoryId, amount, month, year, editingBudgetId]
        );
      } else {
        await run(
          'INSERT INTO budgets(category_id,budget_amount_paise,month,year) VALUES(?,?,?,?)',
          [categoryId, amount, month, year]
        );
      }

      editingBudgetId = null;
      await budgetPage({ rows, first, run, render, money, toPaise, today, esc });
    } catch (error) {
      console.error('Budget save error:', error);
      alert(`বাজেট সংরক্ষণ করা যায়নি। ${error?.message || 'আবার চেষ্টা করুন।'}`);
    }
  });

  $('budgetCancel')?.addEventListener('click', resetForm);

  document.querySelectorAll('[data-budget-edit]').forEach(button => {
    button.addEventListener('click', async () => {
      try {
        const id = Number(button.dataset.budgetEdit);
        const item = await first('SELECT * FROM budgets WHERE id=?', [id]);
        if (!item) return;

        editingBudgetId = id;
        $('budgetCategory').value = String(item.category_id || '');
        $('budgetAmount').value = (Number(item.budget_amount_paise || 0) / 100).toFixed(2);
        $('budgetFormTitle').textContent = 'বাজেট সম্পাদনা করুন';
        $('budgetSave').textContent = 'পরিবর্তন সংরক্ষণ করুন';
        $('budgetCancel').style.display = 'inline-block';
        $('budgetForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (error) {
        console.error('Budget edit error:', error);
        alert(`বাজেটের তথ্য খোলা যায়নি। ${error?.message || ''}`);
      }
    });
  });

  document.querySelectorAll('[data-budget-delete]').forEach(button => {
    button.addEventListener('click', async () => {
      if (!confirm('এই মাসের বাজেটটি মুছে ফেলবেন?')) return;

      try {
        await run('DELETE FROM budgets WHERE id=?', [Number(button.dataset.budgetDelete)]);
        await budgetPage({ rows, first, run, render, money, toPaise, today, esc });
      } catch (error) {
        console.error('Budget delete error:', error);
        alert(`বাজেট মুছতে সমস্যা হয়েছে। ${error?.message || ''}`);
      }
    });
  });
}
