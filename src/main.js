
import './style.css';
import { initializeDatabase, getDatabase } from './database.js';

let db;
let currentPage = 'home';
let entryType = 'expense';
let editingTransactionId = null;
let editingAccountId = null;
let transactionFilter = 'all';

const $ = (id) => document.getElementById(id);

const money = (value) =>
  '₹ ' + (Number(value || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const toPaise = (value) => {
  const n = Number(String(value ?? '').replace(/,/g, '').trim());
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
};

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const dateText = (value) => {
  if (!value) return '';
  const p = String(value).slice(0, 10).split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : esc(value);
};

async function rows(sql, params = []) {
  const result = await db.query(sql, params);
  return result.values || [];
}

async function first(sql, params = []) {
  const result = await rows(sql, params);
  return result[0] || null;
}

async function run(sql, params = []) {
  return db.run(sql, params);
}

async function changeBalance(accountId, amount) {
  if (!accountId || !amount) return;
  await run(
    'UPDATE accounts SET current_balance_paise = current_balance_paise + ? WHERE id = ?',
    [amount, accountId]
  );
}

function accountType(type) {
  return ({
    cash: 'নগদ',
    bank: 'ব্যাংক',
    upi: 'UPI',
    other: 'অন্যান্য'
  })[type] || 'অন্যান্য';
}

async function activeAccounts() {
  return rows('SELECT * FROM accounts WHERE is_active=1 ORDER BY id');
}

function render(title, content, back = false, nav = true) {
  currentPage = title;

  const app = $('app');
  if (!app) return;

  app.innerHTML = `
    <header class="topbar">
      <button class="icon-btn" id="headerBack" aria-label="ফিরে যান">
        ${back ? '‹' : '☰'}
      </button>
      <div class="brand">
        <strong>${esc(title === 'হোম' ? 'পারিবারিক খরচ ব্যবস্থাপক' : title)}</strong>
        <small>${title === 'হোম' ? 'পরিবারের আয়-ব্যয়ের সম্পূর্ণ হিসাব' : 'পারিবারিক হিসাব ব্যবস্থাপনা'}</small>
      </div>
    </header>

    <main class="container" id="pageContent">
      ${content}
    </main>

    ${nav ? `
      <nav class="bottom-nav">
        <button data-nav="home" class="${title === 'হোম' ? 'active' : ''}">
          ⌂<small>হোম</small>
        </button>
        <button data-nav="transactions" class="${title === 'লেনদেন' ? 'active' : ''}">
          ⇄<small>লেনদেন</small>
        </button>
        <button data-nav="reports">
          ▥<small>রিপোর্ট</small>
        </button>
        <button data-nav="budget">
          ◎<small>বাজেট</small>
        </button>
        <button data-nav="more" class="${title === 'আরও' ? 'active' : ''}">
          ☷<small>আরও</small>
        </button>
      </nav>
    ` : ''}
  `;

  $('headerBack')?.addEventListener('click', () => {
    if (back) homePage();
    else morePage();
  });

  document.querySelectorAll('[data-nav]').forEach(button => {
    button.addEventListener('click', () => openPage(button.dataset.nav));
  });
}

function emptyState(title, description = '') {
  return `
    <div class="empty-state">
      <div>📋</div>
      <strong>${esc(title)}</strong>
      <small>${esc(description)}</small>
    </div>
  `;
}

function section(title, content, action = '') {
  return `
    <section class="section">
      <div class="section-heading">
        <h3>${esc(title)}</h3>
        ${action}
      </div>
      ${content}
    </section>
  `;
}

function actionButton(icon, label, color, action) {
  return `
    <button class="action-btn" data-action="${action}">
      <span class="action-icon ${color}">${icon}</span>
      ${esc(label)}
    </button>
  `;
}

/* ---------------- HOME ---------------- */

async function homePage() {
  const total = await first(
    'SELECT COALESCE(SUM(current_balance_paise),0) AS total FROM accounts WHERE is_active=1'
  );

  const month = today().slice(0, 7);

  const income = await first(
    `SELECT COALESCE(SUM(amount_paise),0) AS total
     FROM transactions
     WHERE transaction_type='income' AND is_deleted=0
     AND substr(transaction_date,1,7)=?`,
    [month]
  );

  const expense = await first(
    `SELECT COALESCE(SUM(amount_paise),0) AS total
     FROM transactions
     WHERE transaction_type='expense' AND is_deleted=0
     AND substr(transaction_date,1,7)=?`,
    [month]
  );

  const accounts = await activeAccounts();

  const recent = await rows(
    `SELECT t.*, a.name AS account_name, c.name AS category_name
     FROM transactions t
     LEFT JOIN accounts a ON a.id=t.account_id
     LEFT JOIN categories c ON c.id=t.category_id
     WHERE t.is_deleted=0
     ORDER BY t.transaction_date DESC,t.id DESC LIMIT 5`
  );

  const accountHTML = accounts.map(a => `
    <div class="summary-card">
      <span>▣ ${esc(a.name)}</span>
      <h2>${money(a.current_balance_paise)}</h2>
      <small>${accountType(a.account_type)}</small>
    </div>
  `).join('');

  render('হোম', `
    <div class="welcome">
      <div>
        <small>আপনার পরিবারের হিসাব</small>
        <h2>স্বাগতম 👋</h2>
      </div>
      <div class="avatar">👨‍👩‍👧</div>
    </div>

    <section class="balance-card">
      <span>পরিবারের মোট ব্যালেন্স</span>
      <h1>${money(total?.total)}</h1>
      <div class="balance-footer">
        <span>সক্রিয় অ্যাকাউন্টগুলির মোট টাকা</span>
        <span>${accounts.length} টি অ্যাকাউন্ট</span>
      </div>
    </section>

    ${section(
      'আমার অ্যাকাউন্ট',
      `<div class="summary-grid">${accountHTML || emptyState('কোনো অ্যাকাউন্ট নেই')}</div>`,
      '<button class="text-action" data-action="accounts">সব দেখুন</button>'
    )}

    <div class="summary-grid">
      <div class="summary-card income">
        <span>এই মাসের আয়</span>
        <h2>${money(income?.total)}</h2>
        <small>চলতি মাস</small>
      </div>
      <div class="summary-card expense">
        <span>এই মাসের ব্যয়</span>
        <h2>${money(expense?.total)}</h2>
        <small>চলতি মাস</small>
      </div>
    </div>

    ${section('দ্রুত কাজ', `
      <div class="action-grid">
        ${actionButton('＋', 'আয় যোগ', 'green', 'income')}
        ${actionButton('−', 'ব্যয় যোগ', 'orange', 'expense')}
        ${actionButton('▣', 'অ্যাকাউন্ট', 'blue', 'accounts')}
        ${actionButton('⇄', 'লেনদেন', 'purple', 'transactions')}
      </div>
    `)}

    ${section(
      'সাম্প্রতিক লেনদেন',
      recent.length ? `<div class="transaction-list">${recent.map(transactionCard).join('')}</div>` : emptyState('এখনও কোনো লেনদেন নেই')
    , '<button class="text-action" data-action="transactions">সব দেখুন</button>')}
  `);

  bindActions();
}

/* ---------------- TRANSACTION CARD ---------------- */

function transactionCard(t) {
  const income = t.transaction_type === 'income';

  return `
    <article class="transaction-card">
      <div class="transaction-card-main">
        <div class="transaction-card-icon ${income ? 'income' : 'expense'}">
          ${income ? '＋' : '−'}
        </div>
        <div class="transaction-card-info">
          <strong>${esc(t.title || t.category_name || (income ? 'আয়' : 'ব্যয়'))}</strong>
          <small>${esc(t.category_name || 'অন্যান্য')} · ${dateText(t.transaction_date)}</small>
          <small>${esc(t.account_name || '')}</small>
        </div>
        <strong class="transaction-amount ${income ? 'income' : 'expense'}">
          ${income ? '+' : '−'}${money(t.amount_paise)}
        </strong>
      </div>

      ${t.note ? `<p class="transaction-note">${esc(t.note)}</p>` : ''}

      <div class="transaction-actions">
        <button data-edit="${t.id}">সম্পাদনা</button>
        <button class="danger-action" data-delete="${t.id}">মুছুন</button>
      </div>
    </article>
  `;
}

function bindActions() {
  document.querySelectorAll('[data-action]').forEach(button => {
    button.addEventListener('click', () => openPage(button.dataset.action));
  });

  document.querySelectorAll('[data-edit]').forEach(button => {
    button.addEventListener('click', () => editTransaction(Number(button.dataset.edit)));
  });

  document.querySelectorAll('[data-delete]').forEach(button => {
    button.addEventListener('click', () => deleteTransaction(Number(button.dataset.delete)));
  });
}

/* ---------------- INCOME / EXPENSE FORM ---------------- */

async function openEntry(type, transaction = null) {
  entryType = type;
  editingTransactionId = transaction?.id || null;

  const accounts = await activeAccounts();

  const categories = await rows(
    'SELECT * FROM categories WHERE category_type=? AND is_active=1 ORDER BY name',
    [type]
  );

  if (!accounts.length) {
    alert('প্রথমে একটি সক্রিয় অ্যাকাউন্ট তৈরি করুন।');
    await accountsPage();
    return;
  }

  const title = transaction
    ? 'লেনদেন সম্পাদনা'
    : type === 'income' ? 'আয় এন্ট্রি' : 'ব্যয় এন্ট্রি';

  render(title, `
    <form class="entry-form" id="entryForm">

      <div class="filter-row">
        <button type="button" class="${type === 'income' ? 'selected' : ''}" data-type="income">আয়</button>
        <button type="button" class="${type === 'expense' ? 'selected' : ''}" data-type="expense">ব্যয়</button>
      </div>

      <label>পরিমাণ (₹)</label>
      <input id="amount" type="number" min="0.01" step="0.01"
        placeholder="যেমন 1250.00" required
        value="${transaction ? (Number(transaction.amount_paise) / 100).toFixed(2) : ''}">

      <label>${type === 'income' ? 'আয়ের খাত' : 'ব্যয়ের খাত'}</label>
      <select id="category">
        <option value="">খাত নির্বাচন করুন</option>
        ${categories.map(c => `
          <option value="${c.id}" ${Number(transaction?.category_id) === Number(c.id) ? 'selected' : ''}>
            ${esc(c.icon || '')} ${esc(c.name)}
          </option>
        `).join('')}
      </select>

      <label>অ্যাকাউন্ট</label>
      <select id="account" required>
        ${accounts.map(a => `
          <option value="${a.id}" ${Number(transaction?.account_id) === Number(a.id) ? 'selected' : ''}>
            ${esc(a.name)} (${money(a.current_balance_paise)})
          </option>
        `).join('')}
      </select>

      <label>বিবরণের নাম</label>
      <input id="title" type="text" placeholder="যেমন: মাসিক বাজার"
        value="${esc(transaction?.title || '')}">

      <label>তারিখ</label>
      <input id="date" type="date" value="${transaction?.transaction_date || today()}" required>

      <label>নোট (ঐচ্ছিক)</label>
      <textarea id="note" rows="3" placeholder="কোনো অতিরিক্ত তথ্য">${esc(transaction?.note || '')}</textarea>

      <button class="save-btn" type="submit">সংরক্ষণ</button>
      <button class="text-action" type="button" id="cancelEntry">বাতিল</button>
    </form>
  `, true);

  document.querySelectorAll('[data-type]').forEach(button => {
    button.addEventListener('click', () => openEntry(button.dataset.type));
  });

  $('cancelEntry')?.addEventListener('click', homePage);
  $('entryForm')?.addEventListener('submit', saveEntry);
}

async function saveEntry(event) {
  event.preventDefault();

  const amount = toPaise($('amount')?.value);
  const accountId = Number($('account')?.value);
  const categoryId = $('category')?.value ? Number($('category').value) : null;
  const title = $('title')?.value.trim() || '';
  const note = $('note')?.value.trim() || '';
  const date = $('date')?.value || today();

  if (amount === null || amount <= 0) {
    alert('সঠিক পরিমাণ লিখুন।');
    return;
  }

  const account = await first(
    'SELECT * FROM accounts WHERE id=? AND is_active=1',
    [accountId]
  );

  if (!account) {
    alert('সক্রিয় অ্যাকাউন্ট নির্বাচন করুন।');
    return;
  }

  try {
    if (editingTransactionId) {
      const old = await first(
        'SELECT * FROM transactions WHERE id=? AND is_deleted=0',
        [editingTransactionId]
      );

      if (!old) throw new Error('পুরোনো লেনদেন পাওয়া যায়নি।');

      const oldEffect = old.transaction_type === 'income'
        ? Number(old.amount_paise)
        : -Number(old.amount_paise);

      const newEffect = entryType === 'income' ? amount : -amount;

      await changeBalance(old.account_id, -oldEffect);
      await changeBalance(accountId, newEffect);

      await run(
        `UPDATE transactions
         SET transaction_type=?,amount_paise=?,account_id=?,category_id=?,
             title=?,note=?,transaction_date=?,updated_at=CURRENT_TIMESTAMP
         WHERE id=?`,
        [entryType, amount, accountId, categoryId, title, note, date, editingTransactionId]
      );
    } else {
      await run(
        `INSERT INTO transactions
         (transaction_type,amount_paise,account_id,category_id,title,note,transaction_date)
         VALUES (?,?,?,?,?,?,?)`,
        [entryType, amount, accountId, categoryId, title, note, date]
      );

      await changeBalance(
        accountId,
        entryType === 'income' ? amount : -amount
      );
    }

    editingTransactionId = null;
    alert('সফলভাবে সংরক্ষণ হয়েছে।');
    await homePage();

  } catch (error) {
    console.error(error);
    alert('সংরক্ষণ করা যায়নি: ' + error.message);
  }
}

async function editTransaction(id) {
  const transaction = await first(
    'SELECT * FROM transactions WHERE id=? AND is_deleted=0',
    [id]
  );

  if (!transaction) {
    alert('লেনদেন পাওয়া যায়নি।');
    return;
  }

  await openEntry(transaction.transaction_type, transaction);
}

/* ---------------- TRANSACTIONS ---------------- */

async function transactionsPage() {
  const all = await rows(
    `SELECT t.*,a.name AS account_name,c.name AS category_name
     FROM transactions t
     LEFT JOIN accounts a ON a.id=t.account_id
     LEFT JOIN categories c ON c.id=t.category_id
     WHERE t.is_deleted=0
     ORDER BY t.transaction_date DESC,t.id DESC`
  );

  const filtered = transactionFilter === 'all'
    ? all
    : all.filter(t => t.transaction_type === transactionFilter);

  render('লেনদেন', `
    <div class="filter-row">
      <button data-filter="all" class="${transactionFilter === 'all' ? 'selected' : ''}">সব</button>
      <button data-filter="income" class="${transactionFilter === 'income' ? 'selected' : ''}">আয়</button>
      <button data-filter="expense" class="${transactionFilter === 'expense' ? 'selected' : ''}">ব্যয়</button>
    </div>

    <input class="search-input" id="transactionSearch" placeholder="লেনদেন খুঁজুন...">

    <div class="page-actions">
      <button class="text-action" data-add="income">＋ আয় যোগ</button>
      <button class="text-action" data-add="expense">＋ ব্যয় যোগ</button>
    </div>

    <div class="transaction-list" id="transactionList">
      ${filtered.map(transactionCard).join('') || emptyState('কোনো লেনদেন নেই')}
    </div>
  `, false);

  document.querySelectorAll('[data-filter]').forEach(button => {
    button.addEventListener('click', () => {
      transactionFilter = button.dataset.filter;
      transactionsPage();
    });
  });

  document.querySelectorAll('[data-add]').forEach(button => {
    button.addEventListener('click', () => openEntry(button.dataset.add));
  });

  bindActions();

  $('transactionSearch')?.addEventListener('input', event => {
    const value = event.target.value.toLowerCase();
    document.querySelectorAll('#transactionList .transaction-card').forEach(card => {
      card.style.display = card.textContent.toLowerCase().includes(value) ? '' : 'none';
    });
  });
}

/* ---------------- RECYCLE BIN ---------------- */

async function deleteTransaction(id) {
  const transaction = await first(
    'SELECT * FROM transactions WHERE id=? AND is_deleted=0',
    [id]
  );

  if (!transaction) return;

  if (!confirm('এই লেনদেন Recycle Bin-এ পাঠাবেন?')) return;

  try {
    const data = JSON.stringify(transaction);

    await run(
      `INSERT INTO recycle_bin(original_table,original_id,record_data)
       VALUES('transactions',?,?)`,
      [id, data]
    );

    await run(
      'UPDATE transactions SET is_deleted=1 WHERE id=?',
      [id]
    );

    const effect = transaction.transaction_type === 'income'
      ? -Number(transaction.amount_paise)
      : Number(transaction.amount_paise);

    await changeBalance(transaction.account_id, effect);

    alert('Recycle Bin-এ পাঠানো হয়েছে।');
    await transactionsPage();

  } catch (error) {
    alert('মুছতে সমস্যা: ' + error.message);
  }
}

async function recycleBinPage() {
  const deleted = await rows(
    `SELECT * FROM recycle_bin
     WHERE original_table='transactions'
     ORDER BY deleted_at DESC,id DESC`
  );

  render('Recycle Bin', `
    ${deleted.length ? deleted.map(item => {
      let record = {};
      try { record = JSON.parse(item.record_data); } catch {}

      return `
        <article class="transaction-card">
          <div class="transaction-card-main">
            <div class="transaction-card-icon expense">♲</div>
            <div class="transaction-card-info">
              <strong>${esc(record.title || 'লেনদেন')}</strong>
              <small>${dateText(record.transaction_date)}</small>
            </div>
            <strong>${money(record.amount_paise)}</strong>
          </div>
          <div class="transaction-actions">
            <button data-restore="${item.id}">ফিরিয়ে আনুন</button>
            <button class="danger-action" data-permanent="${item.id}">স্থায়ীভাবে মুছুন</button>
          </div>
        </article>
      `;
    }).join('') : emptyState('Recycle Bin খালি')}
  `, true);

  document.querySelectorAll('[data-restore]').forEach(button => {
    button.addEventListener('click', () => restoreTransaction(Number(button.dataset.restore)));
  });

  document.querySelectorAll('[data-permanent]').forEach(button => {
    button.addEventListener('click', () => permanentlyDelete(Number(button.dataset.permanent)));
  });
}

async function restoreTransaction(id) {
  const item = await first('SELECT * FROM recycle_bin WHERE id=?', [id]);
  if (!item) return;

  try {
    const record = JSON.parse(item.record_data);

    await run(
      'UPDATE transactions SET is_deleted=0 WHERE id=?',
      [item.original_id]
    );

    const effect = record.transaction_type === 'income'
      ? Number(record.amount_paise)
      : -Number(record.amount_paise);

    await changeBalance(record.account_id, effect);

    await run('DELETE FROM recycle_bin WHERE id=?', [id]);

    alert('লেনদেন ফিরিয়ে আনা হয়েছে।');
    await recycleBinPage();

  } catch (error) {
    alert('Restore করা যায়নি: ' + error.message);
  }
}

async function permanentlyDelete(id) {
  if (!confirm('এই লেনদেন স্থায়ীভাবে মুছে ফেলবেন?')) return;

  const item = await first('SELECT * FROM recycle_bin WHERE id=?', [id]);
  if (!item) return;

  try {
    await run('DELETE FROM transactions WHERE id=?', [item.original_id]);
    await run('DELETE FROM recycle_bin WHERE id=?', [id]);

    alert('স্থায়ীভাবে মুছে ফেলা হয়েছে।');
    await recycleBinPage();

  } catch (error) {
    alert('মুছে ফেলা যায়নি: ' + error.message);
  }
}

/* ---------------- ACCOUNT MANAGEMENT ---------------- */

async function accountsPage() {
  const accounts = await rows(
    'SELECT * FROM accounts ORDER BY is_active DESC,id DESC'
  );

  const total = await first(
    'SELECT COALESCE(SUM(current_balance_paise),0) AS total FROM accounts WHERE is_active=1'
  );

  render('অ্যাকাউন্ট', `
    <section class="balance-card">
      <span>সক্রিয় অ্যাকাউন্টের মোট ব্যালেন্স</span>
      <h1>${money(total?.total)}</h1>
      <div class="balance-footer">মোট ${accounts.filter(a => Number(a.is_active)).length} টি সক্রিয় অ্যাকাউন্ট</div>
    </section>

    <section class="section">
      <div class="section-heading">
        <h3>আমার অ্যাকাউন্ট</h3>
        <button class="text-action" id="newAccount">＋ নতুন যোগ</button>
      </div>

      <div class="transaction-list">
        ${accounts.map(a => `
          <article class="transaction-card">
            <div class="transaction-card-main">
              <div class="transaction-card-icon income">▣</div>
              <div class="transaction-card-info">
                <strong>${esc(a.name)}</strong>
                <small>${accountType(a.account_type)} · ${Number(a.is_active) ? 'সক্রিয়' : 'নিষ্ক্রিয়'}</small>
              </div>
              <strong class="transaction-amount">${money(a.current_balance_paise)}</strong>
            </div>
            <div class="transaction-actions">
              <button data-account-edit="${a.id}">সম্পাদনা</button>
              <button class="${Number(a.is_active) ? 'danger-action' : ''}"
                data-account-toggle="${a.id}" data-status="${a.is_active}">
                ${Number(a.is_active) ? 'নিষ্ক্রিয় করুন' : 'সক্রিয় করুন'}
              </button>
            </div>
          </article>
        `).join('') || emptyState('কোনো অ্যাকাউন্ট নেই')}
      </div>
    </section>

    <p class="helper-text">অ্যাকাউন্টে পুরোনো লেনদেন থাকলে সেটি মুছে ফেলা হবে না। নিষ্ক্রিয় করলে পুরোনো হিসাব অক্ষত থাকবে।</p>
  `, true);

  $('newAccount')?.addEventListener('click', () => accountForm());

  document.querySelectorAll('[data-account-edit]').forEach(button => {
    button.addEventListener('click', () => editAccount(Number(button.dataset.accountEdit)));
  });

  document.querySelectorAll('[data-account-toggle]').forEach(button => {
    button.addEventListener('click', () => toggleAccount(
      Number(button.dataset.accountToggle),
      Number(button.dataset.status)
    ));
  });
}

async function accountForm(account = null) {
  editingAccountId = account?.id || null;

  render(account ? 'অ্যাকাউন্ট সম্পাদনা' : 'নতুন অ্যাকাউন্ট', `
    <form class="entry-form" id="accountForm">
      <label>অ্যাকাউন্টের নাম</label>
      <input id="accountName" maxlength="60" required
        placeholder="যেমন: নগদ, SBI ব্যাংক, PhonePe"
        value="${esc(account?.name || '')}">

      <label>অ্যাকাউন্টের ধরন</label>
      <select id="accountType" required>
        <option value="cash" ${account?.account_type === 'cash' ? 'selected' : ''}>নগদ</option>
        <option value="bank" ${account?.account_type === 'bank' ? 'selected' : ''}>ব্যাংক</option>
        <option value="upi" ${account?.account_type === 'upi' ? 'selected' : ''}>UPI</option>
        <option value="other" ${account?.account_type === 'other' ? 'selected' : ''}>অন্যান্য</option>
      </select>

      ${account ? `
        <label>বর্তমান ব্যালেন্স</label>
        <input value="${money(account.current_balance_paise)}" disabled>
        <p class="helper-text">এখানে নাম ও ধরন বদলানো যাবে। ব্যালেন্স পরিবর্তন হবে না।</p>
      ` : `
        <label>প্রাথমিক ব্যালেন্স (₹)</label>
        <input id="openingBalance" type="number" min="0" step="0.01" value="0.00" required>
        <p class="helper-text">অ্যাকাউন্টে বর্তমানে যত টাকা আছে তা লিখুন।</p>
      `}

      <button class="save-btn" type="submit">সংরক্ষণ</button>
      <button class="text-action" type="button" id="cancelAccount">বাতিল</button>
    </form>
  `, true);

  $('cancelAccount')?.addEventListener('click', accountsPage);
  $('accountForm')?.addEventListener('submit', saveAccount);
}

async function saveAccount(event) {
  event.preventDefault();

  const name = $('accountName').value.trim();
  const type = $('accountType').value;

  if (!name) {
    alert('অ্যাকাউন্টের নাম লিখুন।');
    return;
  }

  const duplicate = await first(
    'SELECT id FROM accounts WHERE lower(name)=lower(?) AND id<>?',
    [name, editingAccountId || 0]
  );

  if (duplicate) {
    alert('এই নামে অ্যাকাউন্ট আগে থেকেই আছে।');
    return;
  }

  try {
    if (editingAccountId) {
      await run(
        'UPDATE accounts SET name=?,account_type=? WHERE id=?',
        [name, type, editingAccountId]
      );
      alert('অ্যাকাউন্ট আপডেট হয়েছে।');
    } else {
      const opening = toPaise($('openingBalance').value);

      if (opening === null) {
        alert('সঠিক প্রাথমিক ব্যালেন্স লিখুন।');
        return;
      }

      await run(
        `INSERT INTO accounts
         (name,account_type,opening_balance_paise,current_balance_paise,is_active)
         VALUES (?,?,?,?,1)`,
        [name, type, opening, opening]
      );

      alert('নতুন অ্যাকাউন্ট তৈরি হয়েছে।');
    }

    editingAccountId = null;
    await accountsPage();

  } catch (error) {
    alert('অ্যাকাউন্ট সংরক্ষণ করা যায়নি: ' + error.message);
  }
}

async function editAccount(id) {
  const account = await first('SELECT * FROM accounts WHERE id=?', [id]);
  if (!account) return;
  await accountForm(account);
}

async function toggleAccount(id, status) {
  const newStatus = Number(status) ? 0 : 1;

  if (newStatus === 0) {
    const count = await first('SELECT COUNT(*) AS total FROM accounts WHERE is_active=1');

    if (Number(count?.total || 0) <= 1) {
      alert('অন্তত একটি অ্যাকাউন্ট সক্রিয় রাখতে হবে।');
      return;
    }
  }

  const message = newStatus
    ? 'অ্যাকাউন্টটি আবার সক্রিয় করবেন?'
    : 'অ্যাকাউন্টটি নিষ্ক্রিয় করবেন? পুরোনো লেনদেন থাকবে।';

  if (!confirm(message)) return;

  try {
    await run('UPDATE accounts SET is_active=? WHERE id=?', [newStatus, id]);
    await accountsPage();
  } catch (error) {
    alert('পরিবর্তন করা যায়নি: ' + error.message);
  }
}

/* ---------------- MORE ---------------- */

function morePage() {
  render('আরও', `
    <div class="welcome">
      <div>
        <small>আপনার পরিবারের হিসাব</small>
        <h2>সেটিংস ও অন্যান্য</h2>
      </div>
      <div class="avatar">👨‍👩‍👧</div>
    </div>

    <div class="more-list">
      <button data-more="accounts">▣ <span>অ্যাকাউন্ট ম্যানেজমেন্ট</span><b>›</b></button>
      <button data-more="recycle">♲ <span>রিসাইকেল বিন</span><b>›</b></button>
      <button data-more="categories">▦ <span>লেনদেনের খাত</span><b>›</b></button>
      <button data-more="settings">⚙ <span>অ্যাপ সেটিংস</span><b>›</b></button>
      <button data-more="about">ⓘ <span>অ্যাপ সম্পর্কে</span><b>›</b></button>
    </div>
  `);

  document.querySelectorAll('[data-more]').forEach(button => {
    button.addEventListener('click', () => {
      const page = button.dataset.more;

      if (page === 'accounts') accountsPage();
      else if (page === 'recycle') recycleBinPage();
      else if (page === 'about') aboutPage();
      else alert('এই বিভাগটি পরবর্তী ধাপে তৈরি করা হবে।');
    });
  });
}

function aboutPage() {
  render('অ্যাপ সম্পর্কে', `
    <section class="entry-form">
      <h2>পারিবারিক খরচ ব্যবস্থাপক</h2>
      <p>পরিবারের আয়, ব্যয় ও অ্যাকাউন্টের হিসাব রাখার জন্য তৈরি একটি অফলাইন অ্যাপ।</p>
      <p>দৈনন্দিন হিসাবের জন্য ইন্টারনেট প্রয়োজন নেই।</p>
      <hr>
      <h3>Developer</h3>
      <p>নাম, ঠিকানা ও ফোন নম্বর পরে যুক্ত করা হবে।</p>
    </section>
  `, true);
}

/* ---------------- NAVIGATION ---------------- */

function openPage(page) {
  if (page === 'home') homePage();
  else if (page === 'transactions') transactionsPage();
  else if (page === 'more') morePage();
  else if (page === 'accounts') accountsPage();
  else if (page === 'recycle') recycleBinPage();
  else if (page === 'income') openEntry('income');
  else if (page === 'expense') openEntry('expense');
  else if (page === 'reports' || page === 'budget') {
    alert('এই বিভাগটি পরবর্তী ধাপে তৈরি করা হবে।');
  }
}

/* ---------------- START ---------------- */

async function startApp() {
  try {
    await initializeDatabase();
    db = getDatabase();

    await homePage();

    console.log('✓ অফলাইন ডেটাবেস চালু');

  } catch (error) {
    console.error('App start error:', error);

    const app = $('app');
    if (app) {
      app.innerHTML = `
        <div class="container">
          <section class="entry-form">
            <h2>অ্যাপ চালু করা যায়নি</h2>
            <p>${esc(error.message)}</p>
            <button class="save-btn" onclick="location.reload()">আবার চেষ্টা করুন</button>
          </section>
        </div>
      `;
    }
  }
}

startApp();
