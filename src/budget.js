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
    return `<article class="transaction-card budget-detail-card">
      <div class="budget-detail-top">
        <strong>${esc(item.category_name || 'মুছে ফেলা খাত')}</strong>
        <b class="${over ? 'over' : ''}">${money(left)}</b>
      </div>
      <div class="budget-detail-values">
        <span>বাজেট <b>${money(limit)}</b></span>
        <span>খরচ <b>${money(spent)}</b></span>
        <span>বাকি <b class="${over ? 'over' : ''}">${money(left)}</b></span>
      </div>
      <div class="budget-progress"><i style="width:${Math.min(100,Math.max(0,pct))}%;${over?'background:#dc5865':''}"></i></div>
      <div class="budget-detail-foot">
        <small class="${over ? 'over' : ''}">${over ? `বাজেটের চেয়ে ${money(-left)} বেশি` : `${pct}% খরচ হয়েছে`}</small>
        <div class="transaction-actions">
          <button type="button" data-budget-edit="${item.ids[0]}">সম্পাদনা</button>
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

    <form class="entry-form budget-form-compact" id="budgetForm">
      <h3 id="budgetFormTitle" style="margin:0 0 7px;color:#102b5c">নতুন বাজেট যোগ করুন</h3>
      <label for="budgetCategory">ব্যয়ের খাত</label>
      <select id="budgetCategory" required>
        <option value="">খাত নির্বাচন করুন</option>
        ${categories.map(item=>`<option value="${item.id}">${esc(item.name)}</option>`).join('')}
      </select>
      <label for="budgetAmount">বাজেটের পরিমাণ (₹)</label>
      <input id="budgetAmount" type="number" min="0.01" step="0.01" required placeholder="যেমন 1500">
      <div style="display:flex;gap:8px;align-items:center">
        <button class="save-btn" id="budgetSave" type="submit">বাজেট সংরক্ষণ করুন</button>
        <button class="text-action" id="budgetCancel" type="button" style="display:none">বাতিল</button>
      </div>
      ${categories.length?'':'<small>প্রথমে Categories থেকে একটি সক্রিয় ব্যয়ের খাত তৈরি করুন।</small>'}
    </form>

    <section class="section">
      <div class="section-heading"><h3>বাজেট করা খাত (${budgetItems.length})</h3></div>
      <div class="transaction-list">${cards || '<div class="empty-state"><strong>এই মাসে বাজেট যোগ করা হয়নি</strong></div>'}</div>
    </section>
    <section class="section">
      <div class="section-heading"><h3>এখনও বাজেট করা হয়নি (${unbudgeted.length})</h3></div>
      <div>${unbudgetedHTML || '<div class="empty-state"><small>সব সক্রিয় ব্যয়ের খাতে বাজেট নির্ধারণ করা হয়েছে।</small></div>'}</div>
    </section>
  `, true);

  const resetForm = () => {
    editingBudgetId = null;
    $('budgetForm')?.reset();
    if ($('budgetFormTitle')) $('budgetFormTitle').textContent = 'নতুন বাজেট যোগ করুন';
    if ($('budgetSave')) $('budgetSave').textContent = 'বাজেট সংরক্ষণ করুন';
    if ($('budgetCancel')) $('budgetCancel').style.display = 'none';
  };

  $('budgetPeriod')?.addEventListener('change', event => {
    if (!/^\d{4}-\d{2}$/.test(event.target.value)) return;
    activeBudgetPeriod = event.target.value;
    editingBudgetId = null;
    budgetPage({rows,first,run,render,money,toPaise,today,esc});
  });

  $('budgetForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const categoryId = Number($('budgetCategory')?.value);
    const amount = toPaise($('budgetAmount')?.value);
    if (!categoryId || !amount || amount <= 0) {
      alert('সঠিক খাত ও বাজেটের পরিমাণ দিন।');
      return;
    }
    try {
      if (editingBudgetId) {
        const conflict = await first(
          'SELECT id FROM budgets WHERE category_id=? AND month=? AND year=? AND id<>? LIMIT 1',
          [categoryId,month,year,editingBudgetId]
        );
        if (conflict) {
          alert('এই মাসে এই খাতের বাজেট আগে থেকেই আছে।');
          return;
        }
        await run('UPDATE budgets SET category_id=?,budget_amount_paise=?,month=?,year=? WHERE id=?',
          [categoryId,amount,month,year,editingBudgetId]);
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
      editingBudgetId = null;
      await budgetPage({rows,first,run,render,money,toPaise,today,esc});
    } catch(error) {
      console.error('Budget save error:',error);
      alert(`বাজেট সংরক্ষণ করা যায়নি। ${error?.message || 'আবার চেষ্টা করুন।'}`);
    }
  });

  $('budgetCancel')?.addEventListener('click',resetForm);

  document.querySelectorAll('[data-budget-edit]').forEach(button=>{
    button.addEventListener('click',async()=>{
      try {
        const item=await first('SELECT * FROM budgets WHERE id=?',[Number(button.dataset.budgetEdit)]);
        if(!item)return;
        editingBudgetId=Number(item.id);
        $('budgetCategory').value=String(item.category_id);
        $('budgetAmount').value=(Number(item.budget_amount_paise||0)/100).toFixed(2);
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
      if(!confirm('এই খাতের বাজেট মুছে ফেলবেন?'))return;
      try {
        await run('DELETE FROM budgets WHERE category_id=? AND month=? AND year=?',
          [Number(button.dataset.budgetDelete),month,year]);
        await budgetPage({rows,first,run,render,money,toPaise,today,esc});
      } catch(error) {
        console.error('Budget delete error:',error);
        alert(`বাজেট মুছতে সমস্যা হয়েছে। ${error?.message||''}`);
      }
    });
  });
}
