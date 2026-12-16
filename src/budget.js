let editingBudgetIds = [];
let activeBudgetPeriod = '';

const $ = id => document.getElementById(id);

const formatPeriod = value => {
  const [year, month] = String(value || '').split('-').map(Number);
  if (!year || !month || month < 1 || month > 12) return '';
  return new Intl.DateTimeFormat('bn-IN', { month: 'long', year: 'numeric' })
    .format(new Date(year, month - 1, 1));
};

export async function budgetPage({ rows, first, run, render, money, toPaise, today, esc, openPage }) {
  const currentMonth = today().slice(0, 7);
  if (!activeBudgetPeriod) activeBudgetPeriod = currentMonth;
  const [year, month] = activeBudgetPeriod.split('-').map(Number);

  if (!year || !month || month < 1 || month > 12) {
    activeBudgetPeriod = currentMonth;
    return budgetPage({ rows, first, run, render, money, toPaise, today, esc, openPage });
  }

  const categories = await rows(
    "SELECT id, name FROM categories WHERE category_type='expense' AND is_active=1 ORDER BY name COLLATE NOCASE"
  );

  const budgets = await rows(`
    SELECT b.id, b.category_id, b.budget_amount_paise, b.month, b.year,
      c.name AS category_name,
      COALESCE((SELECT SUM(t.amount_paise) FROM transactions t
        WHERE t.category_id=b.category_id AND t.transaction_type='expense'
          AND t.is_deleted=0 AND substr(t.transaction_date,1,7)=?),0) AS spent_paise
    FROM budgets b LEFT JOIN categories c ON c.id=b.category_id
    WHERE b.month=? AND b.year=?
    ORDER BY c.name COLLATE NOCASE,b.id
  `, [activeBudgetPeriod, month, year]);

  // Consolidate any legacy duplicate rows by category for display.
  const grouped = new Map();
  for (const item of budgets) {
    const key = String(item.category_id);
    const found = grouped.get(key);
    if (found) {
      found.budget_amount_paise += Number(item.budget_amount_paise || 0);
      found.ids.push(Number(item.id));
    } else {
      grouped.set(key, {
        ...item,
        budget_amount_paise: Number(item.budget_amount_paise || 0),
        spent_paise: Number(item.spent_paise || 0),
        ids: [Number(item.id)]
      });
    }
  }
  const budgetItems = [...grouped.values()];
  const totalBudget = budgetItems.reduce((sum, item) => sum + item.budget_amount_paise, 0);
  const totalSpent = budgetItems.reduce((sum, item) => sum + item.spent_paise, 0);
  const remaining = totalBudget - totalSpent;
  const percent = totalBudget > 0 ? Math.round(totalSpent * 100 / totalBudget) : 0;
  const usedCategories = new Set(budgetItems.map(item => String(item.category_id)));
  const unbudgeted = categories.filter(item => !usedCategories.has(String(item.id)));

  const cards = budgetItems.map(item => {
    const limit = item.budget_amount_paise;
    const spent = item.spent_paise;
    const left = limit - spent;
    const over = left < 0;
    const pct = limit > 0 ? Math.round(spent * 100 / limit) : 0;
    const warning = !over && pct >= 80;
    const statusText = over ? 'বাজেট অতিক্রম' : warning ? 'সতর্কতা · ৮০%+ খরচ' : 'স্বাভাবিক';
    const statusClass = over ? 'over' : warning ? 'warning' : 'normal';
    return `<article class="transaction-card budget-detail-card">
      <div class="budget-detail-top">
        <strong>${esc(item.category_name || 'মুছে ফেলা ক্যাটাগরি')}</strong>
        <b class="${over ? 'over' : ''}">${money(left)}</b>
      </div>
      <div class="budget-detail-values">
        <span>বাজেট <b>${money(limit)}</b></span>
        <span>খরচ <b>${money(spent)}</b></span>
        <span>বাকি <b class="${over ? 'over' : ''}">${money(left)}</b></span>
      </div>
      <div class="budget-progress"><i style="width:${Math.min(100,Math.max(0,pct))}%;${over?'background:#dc5865':warning?'background:#ee8b2c':''}"></i></div>
      <div class="budget-detail-foot">
        <small class="${statusClass}">${statusText} · ${over ? `বাজেটের চেয়ে ${money(-left)} বেশি` : `${pct}% খরচ হয়েছে`}</small>
        <div class="transaction-actions">
          <button type="button" data-budget-edit="${item.ids.join(',')}">সম্পাদনা</button>
          <button type="button" class="danger-action" data-budget-delete="${item.category_id}">মুছুন</button>
        </div>
      </div>
    </article>`;
  }).join('');

  const unbudgetedHTML = unbudgeted.map(item => `
    <div class="budget-unset-row">
      <span>${esc(item.name)}</span>
      <button type="button" data-budget-add-category="${item.id}">বাজেট যোগ</button>
    </div>`).join('');

  render('বাজেট', `
    <style>
      .budget-summary-compact{display:grid;grid-template-columns:1fr 1fr 1fr;gap:7px;margin:10px 0}
      .budget-summary-compact>div{padding:9px 8px;border:1px solid #e5edf8;border-radius:12px;background:#fff;min-width:0}
      .budget-summary-compact small{display:block;color:#687994;font-size:9px;font-weight:700}
      .budget-summary-compact strong{display:block;color:#102b5c;font-size:clamp(12px,3.6vw,17px);margin-top:3px;white-space:nowrap}
      .budget-summary-compact .spent strong{color:#bd3949}
      .budget-summary-compact .left strong{color:${remaining<0?'#dc5865':'#159b65'}}
      .budget-manage-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:5px 0 8px}
      .budget-manage-head h3{margin:0;color:#102b5c;font-size:14px}
      .budget-manage-head input{width:auto;max-width:150px;margin:0;padding:8px!important}
      .budget-detail-card{padding:11px!important;margin-bottom:8px!important}
      .budget-detail-top,.budget-detail-values,.budget-detail-foot{display:flex;justify-content:space-between;align-items:center;gap:8px}
      .budget-detail-top strong{font-size:12px;color:#102b5c}
      .budget-detail-top>b{font-size:12px;color:#159b65;white-space:nowrap}
      .budget-detail-top>b.over,.budget-detail-values b.over,.budget-detail-foot small.over{color:#dc5865}
      .budget-detail-foot small.warning{color:#c47712;font-weight:800}
      .budget-detail-foot small.normal{color:#159b65}
      .budget-detail-values{margin-top:6px;flex-wrap:wrap}
      .budget-detail-values span{font-size:9px;color:#718098}
      .budget-detail-values b{color:#243d61;font-size:10px}
      .budget-progress{height:5px;background:#e7edf5;border-radius:8px;overflow:hidden;margin:7px 0 4px}
      .budget-progress i{display:block;height:100%;background:#159b65;border-radius:8px}
      .budget-detail-foot small{font-size:9px;color:#718098}
      .budget-detail-foot .transaction-actions{margin:0}
      .budget-detail-foot .transaction-actions button{padding:5px 8px}
      .budget-unset-row{display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border:1px solid #e8eef7;border-radius:10px;background:#fff;margin-bottom:6px;font-size:11px}
      .budget-unset-row button{border:0;background:#edf4ff;color:#1769d2;border-radius:8px;padding:6px 9px;font-size:10px;font-weight:800}
      .budget-alert{padding:10px 12px;border-radius:11px;margin:0 0 12px;font-size:11px;font-weight:800}
      .budget-alert-warning{background:#fff5e5;border:1px solid #f4d8a8;color:#a96508}
      .budget-alert-over{background:#fff0f1;border:1px solid #f0c4c8;color:#c33c4a}
      .budget-form-compact{padding:13px!important}
      .budget-form-compact h3{font-size:14px}
      @media(max-width:360px){.budget-summary-compact{gap:4px}.budget-summary-compact>div{padding:8px 5px}.budget-detail-values{gap:5px}}
    </style>
    <section class="budget-manage-head">
      <h3>মাসিক বাজেট</h3>
      <input id="budgetPeriod" type="month" value="${esc(activeBudgetPeriod)}" aria-label="বাজেটের মাস">
    </section>
    <section class="budget-summary-compact">
      <div><small>মোট বাজেট</small><strong>${money(totalBudget)}</strong></div>
      <div class="spent"><small>মোট খরচ</small><strong>${money(totalSpent)}</strong></div>
      <div class="left"><small>${remaining<0?'অতিরিক্ত':'অবশিষ্ট'}</small><strong>${money(Math.abs(remaining))}</strong></div>
    </section>
    <div style="font-size:10px;color:#718098;margin:0 2px 12px">${esc(formatPeriod(activeBudgetPeriod))} · ${percent}% বাজেট খরচ হয়েছে</div>
    ${totalBudget > 0 && percent >= 100
      ? `<div class="budget-alert budget-alert-over">⚠️ বাজেট অতিক্রম হয়েছে। মোট বাজেটের ${percent}% খরচ হয়েছে।</div>`
      : totalBudget > 0 && percent >= 80
        ? `<div class="budget-alert budget-alert-warning">⚠️ সতর্কতা: মোট বাজেটের ${percent}% খরচ হয়ে গেছে।</div>`
        : ''}

    <form class="entry-form budget-form-compact" id="budgetForm">
      <h3 id="budgetFormTitle" style="margin:0 0 7px;color:#102b5c">নতুন বাজেট যোগ করুন</h3>
      <label for="budgetCategory">ব্যয়ের ক্যাটাগরি</label>
      <select id="budgetCategory" required>
        <option value="">ক্যাটাগরি নির্বাচন করুন</option>
        ${categories.map(item=>`<option value="${item.id}">${esc(item.name)}</option>`).join('')}
      </select>
      <label for="budgetAmount">বাজেটের পরিমাণ (₹)</label>
      <input id="budgetAmount" type="number" min="0.01" step="0.01" required placeholder="যেমন 1500">
      <div style="display:flex;gap:8px;align-items:center">
        <button class="save-btn" id="budgetSave" type="submit">বাজেট সংরক্ষণ করুন</button>
        <button class="text-action" id="budgetCancel" type="button" style="display:none">বাতিল</button>
      </div>
      ${categories.length?'':'<small>প্রথমে Categories থেকে একটি সক্রিয় ব্যয়ের ক্যাটাগরি তৈরি করুন।</small>'}
    </form>

    <section class="section">
      <div class="section-heading"><h3>বাজেট করা খাত (${budgetItems.length})</h3></div>
      <div class="transaction-list">${cards || '<div class="empty-state"><strong>এই মাসে বাজেট যোগ করা হয়নি</strong></div>'}</div>
    </section>
    <section class="section">
      <div class="section-heading"><h3>এখনও বাজেট করা হয়নি (${unbudgeted.length})</h3></div>
      <div>${unbudgetedHTML || '<div class="empty-state"><small>সব সক্রিয় ব্যয়ের ক্যাটাগরিে বাজেট নির্ধারণ করা হয়েছে।</small></div>'}</div>
    </section>
  `, true);

  const resetForm = () => {
    editingBudgetIds = [];
    $('budgetForm')?.reset();
    if ($('budgetFormTitle')) $('budgetFormTitle').textContent = 'নতুন বাজেট যোগ করুন';
    if ($('budgetSave')) $('budgetSave').textContent = 'বাজেট সংরক্ষণ করুন';
    if ($('budgetCancel')) $('budgetCancel').style.display = 'none';
  };

  $('budgetPeriod')?.addEventListener('change', event => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(event.target.value)) return;
    activeBudgetPeriod = event.target.value;
    editingBudgetIds = [];
    budgetPage({rows,first,run,render,money,toPaise,today,esc,openPage});
  });

  $('budgetForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const categoryId = Number($('budgetCategory')?.value);
    const amount = toPaise($('budgetAmount')?.value);
    if (!categoryId || !amount || amount <= 0) {
      alert('সঠিক ক্যাটাগরি ও বাজেটের পরিমাণ দিন।');
      return;
    }
    try {
      if (editingBudgetIds.length) {
        const placeholders = editingBudgetIds.map(() => '?').join(',');
        const conflict = await first(
          `SELECT id FROM budgets WHERE category_id=? AND month=? AND year=? AND id NOT IN (${placeholders}) LIMIT 1`,
          [categoryId,month,year,...editingBudgetIds]
        );
        if (conflict) {
          alert('এই মাসে এই ক্যাটাগরির বাজেট আগে থেকেই আছে।');
          return;
        }
        await run('UPDATE budgets SET category_id=?,budget_amount_paise=?,month=?,year=? WHERE id=?',
          [categoryId,amount,month,year,editingBudgetIds[0]]);
        if (editingBudgetIds.length > 1) {
          const duplicatePlaceholders = editingBudgetIds.slice(1).map(() => '?').join(',');
          await run(`DELETE FROM budgets WHERE id IN (${duplicatePlaceholders})`, editingBudgetIds.slice(1));
        }
      } else {
        const existing = await first(
          'SELECT id FROM budgets WHERE category_id=? AND month=? AND year=? ORDER BY id LIMIT 1',
          [categoryId,month,year]
        );
        if (existing) {
          await run('UPDATE budgets SET budget_amount_paise=? WHERE id=?',[amount,Number(existing.id)]);
        } else {
          await run('INSERT INTO budgets(category_id,budget_amount_paise,month,year) VALUES(?,?,?,?)',
            [categoryId,amount,month,year]);
        }
      }
      editingBudgetIds = [];
      await budgetPage({rows,first,run,render,money,toPaise,today,esc,openPage});
    } catch(error) {
      console.error('Budget save error:',error);
      alert(`বাজেট সংরক্ষণ করা যায়নি। ${error?.message || 'আবার চেষ্টা করুন।'}`);
    }
  });

  $('budgetCancel')?.addEventListener('click',resetForm);

  document.querySelectorAll('[data-budget-edit]').forEach(button=>{
    button.addEventListener('click',async()=>{
      try {
        const ids = String(button.dataset.budgetEdit).split(',').map(Number).filter(id => Number.isInteger(id) && id > 0);
        if (!ids.length) return;
        const placeholders = ids.map(() => '?').join(',');
        const editItems = await rows(`SELECT * FROM budgets WHERE id IN (${placeholders}) ORDER BY id`, ids);
        if(!editItems.length)return;
        const item = editItems[0];
        editingBudgetIds = editItems.map(row => Number(row.id));
        const combinedAmount = editItems.reduce((sum, row) => sum + Number(row.budget_amount_paise || 0), 0);
        $('budgetCategory').value=String(item.category_id);
        $('budgetAmount').value=(combinedAmount/100).toFixed(2);
        $('budgetFormTitle').textContent='বাজেট সম্পাদনা করুন';
        $('budgetSave').textContent='পরিবর্তন সংরক্ষণ করুন';
        $('budgetCancel').style.display='inline-block';
        $('budgetForm').scrollIntoView({behavior:'smooth',block:'start'});
      } catch(error) {
        console.error('Budget edit error:',error);
        alert(`বাজেট সম্পাদনা করা যায়নি। ${error?.message||''}`);
      }
    });
  });

  document.querySelectorAll('[data-budget-add-category]').forEach(button=>{
    button.addEventListener('click',()=>{
      $('budgetCategory').value=String(button.dataset.budgetAddCategory);
      $('budgetAmount').focus();
      $('budgetForm').scrollIntoView({behavior:'smooth',block:'center'});
    });
  });

  document.querySelectorAll('[data-budget-delete]').forEach(button=>{
    button.addEventListener('click',async()=>{
      if(!confirm('এই ক্যাটাগরির বাজেট মুছে ফেলবেন?'))return;
      try {
        await run('DELETE FROM budgets WHERE category_id=? AND month=? AND year=?',
          [Number(button.dataset.budgetDelete),month,year]);
        await budgetPage({rows,first,run,render,money,toPaise,today,esc,openPage});
      } catch(error) {
        console.error('Budget delete error:',error);
        alert(`বাজেট মুছতে সমস্যা হয়েছে। ${error?.message||''}`);
      }
    });
  });
}


let activeHistoryPeriod = '';
let activeHistoryCategory = null;

function historyPeriodText(value) {
  const [year, month] = String(value || '').split('-').map(Number);
  if (!year || !month || month < 1 || month > 12) return '';
  return new Intl.DateTimeFormat('bn-IN', { month: 'long', year: 'numeric' })
    .format(new Date(year, month - 1, 1));
}

/* Home Budget: read-only monthly history */
export async function budgetHistoryPage({ rows, render, money, today, esc }) {
  const currentMonth = today().slice(0, 7);
  if (!activeHistoryPeriod) activeHistoryPeriod = currentMonth;
  if (!/^\d{4}-\d{2}$/.test(activeHistoryPeriod)) activeHistoryPeriod = currentMonth;

  const [year, month] = activeHistoryPeriod.split('-').map(Number);
  const items = await rows(`
    SELECT b.category_id, c.name AS category_name,
      SUM(b.budget_amount_paise) AS budget_paise,
      COALESCE((
        SELECT SUM(t.amount_paise)
        FROM transactions t
        WHERE t.category_id=b.category_id
          AND t.transaction_type='expense'
          AND t.is_deleted=0
          AND substr(t.transaction_date,1,7)=?
      ),0) AS spent_paise
    FROM budgets b
    LEFT JOIN categories c ON c.id=b.category_id
    WHERE b.month=? AND b.year=?
    GROUP BY b.category_id,c.name
    ORDER BY c.name COLLATE NOCASE
  `, [activeHistoryPeriod, month, year]);

  const totalBudget = items.reduce((sum, item) => sum + Number(item.budget_paise || 0), 0);
  const totalSpent = items.reduce((sum, item) => sum + Number(item.spent_paise || 0), 0);
  const remaining = totalBudget - totalSpent;
  const percent = totalBudget > 0 ? Math.round(totalSpent * 100 / totalBudget) : 0;

  const categoryCards = items.map(item => {
    const limit = Number(item.budget_paise || 0);
    const spent = Number(item.spent_paise || 0);
    const left = limit - spent;
    const pct = limit > 0 ? Math.min(100, Math.max(0, Math.round(spent * 100 / limit))) : 0;
    const over = left < 0;
    return `<button type="button" class="history-category-card" data-history-category="${Number(item.category_id)}">
      <span class="history-category-icon">◷</span>
      <span class="history-category-copy">
        <strong>${esc(item.category_name || 'মুছে ফেলা ক্যাটাগরি')}</strong>
        <small>বাজেট ${money(limit)} · খরচ ${money(spent)}</small>
        <i class="history-progress"><b style="width:${pct}%;${over?'background:#dc5865':''}"></b></i>
      </span>
      <span class="history-category-remaining ${over?'over':''}">
        <small>${over?'বেশি খরচ':'অবশিষ্ট'}</small>
        <strong>${money(Math.abs(left))}</strong>
      </span>
      <span class="history-chevron">›</span>
    </button>`;
  }).join('');

  render('বাজেটের ইতিহাস', `
    <style>
      .history-period{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:5px 0 12px}
      .history-period h3{font-size:15px;color:#102b5c;margin:0}
      .history-period input{max-width:165px;width:auto;margin:0;padding:9px!important}
      .history-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:10px 0}
      .history-summary>div{background:#fff;border:1px solid #e5edf8;border-radius:14px;padding:10px 8px;min-width:0}
      .history-summary small{display:block;color:#718098;font-size:10px;font-weight:700}
      .history-summary strong{display:block;color:#102b5c;font-size:clamp(12px,3.6vw,16px);margin-top:4px;white-space:nowrap}
      .history-summary .spent strong{color:#bd3949}
      .history-summary .remaining strong{color:${remaining<0?'#dc5865':'#159b65'}}
      .history-percent{background:#fff;border:1px solid #e5edf8;border-radius:14px;padding:12px;margin-bottom:14px}
      .history-percent-line{display:flex;justify-content:space-between;gap:8px;font-size:11px;color:#425775;font-weight:750}
      .history-progress{display:block;height:8px;background:#e5edf7;border-radius:10px;overflow:hidden;margin-top:8px}
      .history-progress b{display:block;height:100%;background:#159b65;border-radius:10px}
      .history-category-card{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:#fff;border:1px solid #e6edf7;border-radius:15px;padding:12px;margin:0 0 9px;color:#172b4d;box-shadow:0 4px 12px #142b5908}
      .history-category-icon{width:40px;height:40px;border-radius:14px;display:grid;place-items:center;flex:none;background:#eaf2ff;color:#1769d2;font-size:24px}
      .history-category-copy{flex:1;min-width:0}
      .history-category-copy strong{display:block;color:#102b5c;font-size:13px}
      .history-category-copy small{display:block;color:#687994;font-size:10px;margin:4px 0}
      .history-category-copy .history-progress{height:5px;margin:0}
      .history-category-remaining{min-width:75px;text-align:right}
      .history-category-remaining small{display:block;color:#718098;font-size:9px}
      .history-category-remaining strong{display:block;color:#159b65;font-size:11px;white-space:nowrap}
      .history-category-remaining.over strong{color:#dc5865}
      .history-chevron{font-size:24px;color:#6c7e99}
      .history-readonly-note{font-size:11px;color:#718098;margin:10px 2px}
      .history-detail-card{background:#fff;border:1px solid #e6edf7;border-radius:14px;padding:12px;margin-bottom:8px}
      .history-detail-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
      .history-detail-head strong{color:#102b5c;font-size:13px}
      .history-detail-head b{color:#bd3949;font-size:13px;white-space:nowrap}
      .history-detail-card small{display:block;color:#718098;font-size:10px;margin-top:5px}
      .history-detail-card p{font-size:11px;color:#425775;margin:7px 0 0;white-space:pre-wrap}
      .history-detail-total{display:flex;justify-content:space-between;background:#fff8e8;border:1px solid #f4dfb3;border-radius:12px;padding:12px;font-weight:850;color:#102b5c;margin-top:12px}
      @media(max-width:360px){.history-summary{gap:4px}.history-summary>div{padding:8px 5px}.history-category-card{gap:7px;padding:10px}.history-category-remaining{min-width:68px}}
    </style>
    <section class="history-period">
      <h3>মাসভিত্তিক বাজেট ইতিহাস</h3>
      <input id="historyPeriod" type="month" value="${esc(activeHistoryPeriod)}" aria-label="ইতিহাসের মাস">
    </section>
    <section class="history-summary">
      <div><small>মোট বাজেট</small><strong>${money(totalBudget)}</strong></div>
      <div class="spent"><small>মোট খরচ</small><strong>${money(totalSpent)}</strong></div>
      <div class="remaining"><small>${remaining<0?'অতিরিক্ত':'অবশিষ্ট'}</small><strong>${money(Math.abs(remaining))}</strong></div>
    </section>
    <section class="history-percent">
      <div class="history-percent-line"><span>${esc(historyPeriodText(activeHistoryPeriod))} · বাজেটের ব্যবহার</span><b>${percent}%</b></div>
      <i class="history-progress"><b style="width:${Math.min(100,Math.max(0,percent))}%;${percent>100?'background:#dc5865':''}"></b></i>
    </section>
    <h3 style="color:#102b5c;font-size:15px;margin:14px 2px 10px">ক্যাটাগরিভিত্তিক বাজেটের বিবরণ</h3>
    ${categoryCards || '<div class="empty-state"><strong>এই মাসে কোনো বাজেট নির্ধারণ করা হয়নি</strong><small>Navigation-এর Budget থেকে বাজেট যোগ করতে পারবেন।</small></div>'}
    <p class="history-readonly-note">শুধু দেখার জন্য · কোনো বাজেট বা লেনদেন এখানে সম্পাদনা বা মুছে ফেলা যাবে না।</p>
  `, true);

  $('historyPeriod')?.addEventListener('change', event => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(event.target.value)) return;
    activeHistoryPeriod = event.target.value;
    budgetHistoryPage({ rows, render, money, today, esc });
  });

  document.querySelectorAll('[data-history-category]').forEach(button => {
    button.addEventListener('click', () => {
      const item = items.find(x => String(x.category_id) === String(button.dataset.historyCategory));
      if (item) budgetHistoryDetailPage({ rows, render, money, esc }, item, activeHistoryPeriod);
    });
  });
}

async function budgetHistoryDetailPage({ rows, render, money, esc }, item, period) {
  const transactions = await rows(`
    SELECT t.id,t.title,t.note,t.amount_paise,t.transaction_date,
      a.name AS account_name, fm.name AS member_name
    FROM transactions t
    LEFT JOIN accounts a ON a.id=t.account_id
    LEFT JOIN family_members fm ON fm.id=t.member_id
    WHERE t.category_id=?
      AND t.transaction_type='expense'
      AND t.is_deleted=0
      AND substr(t.transaction_date,1,7)=?
    ORDER BY t.transaction_date DESC,t.id DESC
  `, [Number(item.category_id), period]);

  const spent = transactions.reduce((sum, transaction) => sum + Number(transaction.amount_paise || 0), 0);
  const limit = Number(item.budget_paise || 0);
  const remaining = limit - spent;
  const pct = limit > 0 ? Math.round(spent * 100 / limit) : 0;

  render('বাজেটের খরচ', `
    <style>
      .history-detail-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:10px 0 14px}
      .history-detail-summary>div{background:#fff;border:1px solid #e5edf8;border-radius:12px;padding:9px 7px;min-width:0}
      .history-detail-summary small{display:block;color:#718098;font-size:9px}
      .history-detail-summary strong{display:block;color:#102b5c;font-size:clamp(11px,3.3vw,15px);margin-top:4px;white-space:nowrap}
      .history-detail-summary .spent strong{color:#bd3949}
      .history-detail-summary .left strong{color:${remaining<0?'#dc5865':'#159b65'}}
    </style>
    <h3 style="color:#102b5c;margin:5px 0 2px">${esc(item.category_name || 'খরচের ক্যাটাগরি')}</h3>
    <small style="color:#718098">${esc(historyPeriodText(period))} · শুধু দেখার জন্য</small>
    <section class="history-detail-summary">
      <div><small>বাজেট</small><strong>${money(limit)}</strong></div>
      <div class="spent"><small>মোট খরচ</small><strong>${money(spent)}</strong></div>
      <div class="left"><small>${remaining<0?'অতিরিক্ত':'অবশিষ্ট'}</small><strong>${money(Math.abs(remaining))}</strong></div>
    </section>
    <h3 style="color:#102b5c;font-size:14px;margin:12px 0">খরচের লেনদেন (${transactions.length}টি)</h3>
    ${transactions.map(t => `
      <article class="history-detail-card">
        <div class="history-detail-head">
          <strong>${esc(t.title || item.category_name || 'খরচ')}</strong>
          <b>${money(t.amount_paise)}</b>
        </div>
        <small>তারিখ: ${esc(String(t.transaction_date || '').slice(0,10))}</small>
        <small>অ্যাকাউন্ট: ${esc(t.account_name || 'উল্লেখ নেই')}${t.member_name ? ' · সদস্য: '+esc(t.member_name) : ''}</small>
        ${t.note ? `<p>নোট: ${esc(t.note)}</p>` : ''}
      </article>
    `).join('') || '<div class="empty-state"><strong>এই খাতে এই মাসে কোনো খরচ নেই</strong></div>'}
    <div class="history-detail-total"><span>মোট খরচ</span><span>${money(spent)}</span></div>
  `, true);
}
