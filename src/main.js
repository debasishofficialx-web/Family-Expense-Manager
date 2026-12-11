
import './style.css';
import { Capacitor } from '@capacitor/core';
import { initializeDatabase, getDatabase } from './database.js';

const $ = (id) => document.getElementById(id);

let db = null;
let currentPage = 'home';
let currentEntryType = 'expense';
let editingTransactionId = null;
let editingAccountId = null;

const money = (value) =>
  '₹ ' + (Number(value || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const rupeesToPaise = (value) => {
  const number = Number(String(value || '').replace(/,/g, '').trim());
  if (!Number.isFinite(number) || number < 0) return null;
  return Math.round(number * 100);
};

const escapeHTML = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatDate = (value) => {
  if (!value) return '';
  const d = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return escapeHTML(value);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

const accountTypeLabel = (type) => ({
  cash: 'নগদ',
  bank: 'ব্যাংক',
  upi: 'UPI',
  other: 'অন্যান্য'
}[type] || 'অন্যান্য');

async function run(sql, params = []) {
  return db.run(sql, params);
}

async function query(sql, params = []) {
  const result = await db.query(sql, params);
  return result.values || [];
}

async function one(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

function setPage(title, content, showBack = false) {
  currentPage = title;
  const app = $('app');
  if (!app) return;

  app.innerHTML = `
    <div class="app-shell">
      <header class="app-header">
        <button class="icon-button" id="backButton" aria-label="ফিরে যান">
          ${showBack ? '‹' : '☰'}
        </button>
        <div class="header-title">${escapeHTML(title)}</div>
        <div class="header-space"></div>
      </header>

      <main class="container" id="pageContent">
        ${content}
      </main>

      <nav class="bottom-nav">
        <button data-nav="home" class="${title === 'হোম' ? 'active' : ''}">
          <span>⌂</span><small>হোম</small>
        </button>
        <button data-nav="transactions" class="${title === 'লেনদেন' ? 'active' : ''}">
          <span>⇄</span><small>লেনদেন</small>
        </button>
        <button data-nav="reports">
          <span>▥</span><small>রিপোর্ট</small>
        </button>
        <button data-nav="budget">
          <span>◎</span><small>বাজেট</small>
        </button>
        <button data-nav="more" class="${title === 'আরও' ? 'active' : ''}">
          <span>☷</span><small>আরও</small>
        </button>
      </nav>
    </div>
  `;

  $('backButton')?.addEventListener('click', () => {
    if (showBack) homePage();
    else morePage();
  });

  document.querySelectorAll('[data-nav]').forEach((button) => {
    button.addEventListener('click', () => openPage(button.dataset.nav));
  });
}

async function getActiveAccounts() {
  return query('SELECT * FROM accounts WHERE is_active = 1 ORDER BY id');
}

async function getAllAccounts() {
  return query('SELECT * FROM accounts ORDER BY is_active DESC, id DESC');
}

async function getAccountTotal() {
  const row = await one(
    'SELECT COALESCE(SUM(current_balance_paise), 0) AS total FROM accounts WHERE is_active = 1'
  );
  return Number(row?.total || 0);
}

async function updateAccountBalance(accountId, difference) {
  if (!accountId || !difference) return;
  await run(
    'UPDATE accounts SET current_balance_paise = current_balance_paise + ? WHERE id = ?',
    [difference, accountId]
  );
}

async function homePage() {
  const balance = await getAccountTotal();

  const month = today().slice(0, 7);
  const income = await one(
    `SELECT COALESCE(SUM(amount_paise),0) AS total
     FROM transactions
     WHERE transaction_type='income' AND is_deleted=0
     AND substr(transaction_date,1,7)=?`,
    [month]
  );

  const expense = await one(
    `SELECT COALESCE(SUM(amount_paise),0) AS total
     FROM transactions
     WHERE transaction_type='expense' AND is_deleted=0
     AND substr(transaction_date,1,7)=?`,
    [month]
  );

  const accounts = await getActiveAccounts();
  const recent = await query(
    `SELECT t.*, a.name AS account_name, c.name AS category_name
     FROM transactions t
     LEFT JOIN accounts a ON a.id=t.account_id
     LEFT JOIN categories c ON c.id=t.category_id
     WHERE t.is_deleted=0
     ORDER BY t.transaction_date DESC, t.id DESC LIMIT 5`
  );

  setPage('হোম', `
    <section class="balance-card">
      <div class="small-light">পরিবারের মোট ব্যালেন্স</div>
      <h1>${money(balance)}</h1>
      <div class="balance-caption">সক্রিয় অ্যাকাউন্টগুলির মোট টাকা</div>
    </section>

    <section class="section-block">
      <div class="section-heading">
        <h3>আমার অ্যাকাউন্ট</h3>
        <button class="text-button" data-action="accounts">সব দেখুন</button>
      </div>
      <div class="account-mini-grid">
        ${accounts.map(a => `
          <div class="account-mini-card">
            <div class="account-icon">▣</div>
            <div class="account-name">${escapeHTML(a.name)}</div>
            <strong>${money(a.current_balance_paise)}</strong>
          </div>
        `).join('') || '<p class="empty-message">কোনো অ্যাকাউন্ট নেই।</p>'}
      </div>
    </section>

    <div class="summary-grid">
      <div class="summary-card income-card">
        <span>এই মাসের আয়</span>
        <strong>${money(income?.total)}</strong>
      </div>
      <div class="summary-card expense-card">
        <span>এই মাসের ব্যয়</span>
        <strong>${money(expense?.total)}</strong>
      </div>
    </div>

    <section class="section-block">
      <h3>দ্রুত কাজ</h3>
      <div class="quick-grid">
        <button data-action="income"><span>＋</span>আয় যোগ</button>
        <button data-action="expense"><span>−</span>ব্যয় যোগ</button>
        <button data-action="accounts"><span>▣</span>অ্যাকাউন্ট</button>
        <button data-action="transactions"><span>⇄</span>লেনদেন</button>
      </div>
    </section>

    <section class="section-block">
      <div class="section-heading">
        <h3>সাম্প্রতিক লেনদেন</h3>
        <button class="text-button" data-action="transactions">সব দেখুন</button>
      </div>
      ${recent.map(transactionCard).join('') || '<p class="empty-message">এখনও কোনো লেনদেন নেই।</p>'}
    </section>
  `);

  bindActions();
}

function transactionCard(t) {
  const isIncome = t.transaction_type === 'income';
  return `
    <div class="transaction-card">
      <div class="transaction-icon ${isIncome ? 'income-icon' : 'expense-icon'}">
        ${isIncome ? '＋' : '−'}
      </div>
      <div class="transaction-info">
        <strong>${escapeHTML(t.title || t.category_name || (isIncome ? 'আয়' : 'ব্যয়'))}</strong>
        <small>${escapeHTML(t.category_name || 'অন্যান্য')} · ${formatDate(t.transaction_date)}</small>
        <small>${escapeHTML(t.account_name || '')}</small>
      </div>
      <strong class="${isIncome ? 'income-text' : 'expense-text'}">
        ${isIncome ? '+' : '−'}${money(t.amount_paise)}
      </strong>
      <button class="more-button" data-edit-transaction="${t.id}">⋮</button>
    </div>
  `;
}

function bindActions() {
  document.querySelectorAll('[data-action]').forEach(button => {
    button.addEventListener('click', () => {
      const action = button.dataset.action;
      if (action === 'income' || action === 'expense') openEntry(action);
      else openPage(action);
    });
  });

  document.querySelectorAll('[data-edit-transaction]').forEach(button => {
    button.addEventListener('click', () => editTransaction(Number(button.dataset.editTransaction)));
  });
}

async function openEntry(type, transaction = null) {
  currentEntryType = type;
  editingTransactionId = transaction?.id || null;

  const accounts = await getActiveAccounts();
  const categories = await query(
    'SELECT * FROM categories WHERE category_type = ? AND is_active = 1 ORDER BY name',
    [type]
  );

  const title = transaction
    ? 'লেনদেন সম্পাদনা'
    : type === 'income' ? 'আয় এন্ট্রি' : 'ব্যয় এন্ট্রি';

  setPage(title, `
    <form id="entryForm" class="form-card">
      <div class="type-switch">
        <button type="button" data-entry-type="income" class="${type === 'income' ? 'selected' : ''}">আয়</button>
        <button type="button" data-entry-type="expense" class="${type === 'expense' ? 'selected' : ''}">ব্যয়</button>
      </div>

      <label>পরিমাণ (₹)</label>
      <input id="entryAmount" type="number" min="0.01" step="0.01"
        placeholder="যেমন 1250.00" required
        value="${transaction ? (Number(transaction.amount_paise) / 100).toFixed(2) : ''}">

      <label>${type === 'income' ? 'আয়ের খাত' : 'ব্যয়ের খাত'}</label>
      <select id="entryCategory">
        <option value="">খাত নির্বাচন করুন</option>
        ${categories.map(c => `
          <option value="${c.id}" ${Number(transaction?.category_id) === Number(c.id) ? 'selected' : ''}>
            ${escapeHTML(c.name)}
          </option>
        `).join('')}
      </select>

      <label>অ্যাকাউন্ট</label>
      <select id="entryAccount" required>
        ${accounts.map(a => `
          <option value="${a.id}" ${Number(transaction?.account_id) === Number(a.id) ? 'selected' : ''}>
            ${escapeHTML(a.name)} (${money(a.current_balance_paise)})
          </option>
        `).join('')}
      </select>

      <label>বিবরণ</label>
      <input id="entryTitle" type="text" placeholder="বিবরণের নাম"
        value="${escapeHTML(transaction?.title || '')}">

      <label>তারিখ</label>
      <input id="entryDate" type="date" value="${transaction?.transaction_date || today()}" required>

      <label>নোট (ঐচ্ছিক)</label>
      <textarea id="entryNote" rows="3" placeholder="কোনো অতিরিক্ত তথ্য">${escapeHTML(transaction?.note || '')}</textarea>

      <button class="primary-button" type="submit">সংরক্ষণ</button>
      <button class="secondary-button" type="button" id="cancelEntry">বাতিল</button>
    </form>
  `, true);

  document.querySelectorAll('[data-entry-type]').forEach(button => {
    button.addEventListener('click', () => openEntry(button.dataset.entryType));
  });

  $('cancelEntry')?.addEventListener('click', homePage);

  $('entryForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    await saveEntry();
  });
}

async function saveEntry() {
  const amount = rupeesToPaise($('entryAmount')?.value);
  const accountId = Number($('entryAccount')?.value);
  const categoryId = $('entryCategory')?.value
    ? Number($('entryCategory').value)
    : null;
  const title = $('entryTitle')?.value.trim() || '';
  const note = $('entryNote')?.value.trim() || '';
  const date = $('entryDate')?.value || today();

  if (amount === null || amount <= 0) {
    alert('সঠিক পরিমাণ লিখুন।');
    return;
  }
  if (!accountId) {
    alert('একটি অ্যাকাউন্ট নির্বাচন করুন।');
    return;
  }

  const account = await one('SELECT * FROM accounts WHERE id=? AND is_active=1', [accountId]);
  if (!account) {
    alert('সক্রিয় অ্যাকাউন্ট নির্বাচন করুন।');
    return;
  }

  try {
    if (editingTransactionId) {
      const old = await one('SELECT * FROM transactions WHERE id=?', [editingTransactionId]);
      if (!old) throw new Error('লেনদেনটি পাওয়া যায়নি।');

      const oldEffect = old.transaction_type === 'income'
        ? Number(old.amount_paise)
        : -Number(old.amount_paise);

      const newEffect = currentEntryType === 'income' ? amount : -amount;

      await updateAccountBalance(old.account_id, -oldEffect);
      await updateAccountBalance(accountId, newEffect);

      await run(
        `UPDATE transactions
         SET transaction_type=?, amount_paise=?, account_id=?, category_id=?,
             title=?, note=?, transaction_date=?, updated_at=CURRENT_TIMESTAMP
         WHERE id=?`,
        [
          currentEntryType, amount, accountId, categoryId,
          title, note, date, editingTransactionId
        ]
      );
    } else {
      const effect = currentEntryType === 'income' ? amount : -amount;

      await run(
        `INSERT INTO transactions
         (transaction_type, amount_paise, account_id, category_id, title, note, transaction_date, is_deleted, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [currentEntryType, amount, accountId, categoryId, title, note, date]
      );

      await updateAccountBalance(accountId, effect);
    }

    alert('সফলভাবে সংরক্ষণ হয়েছে।');
    await homePage();
  } catch (error) {
    alert('সংরক্ষণ করা যায়নি: ' + error.message);
  }
}

async function transactionsPage() {
  const rows = await query(
    `SELECT t.*, a.name AS account_name, c.name AS category_name
     FROM transactions t
     LEFT JOIN accounts a ON a.id=t.account_id
     LEFT JOIN categories c ON c.id=t.category_id
     WHERE t.is_deleted=0
     ORDER BY t.transaction_date DESC, t.id DESC`
  );

  setPage('লেনদেন', `
    <div class="page-actions">
      <button class="primary-button" data-action="income">＋ আয় যোগ</button>
      <button class="secondary-button" data-action="expense">＋ ব্যয় যোগ</button>
    </div>
    <div class="search-box">
      <input id="transactionSearch" placeholder="লেনদেন খুঁজুন...">
    </div>
    <div id="transactionList">
      ${rows.map(transactionCard).join('') || '<p class="empty-message">কোনো লেনদেন পাওয়া যায়নি।</p>'}
    </div>
  `);

  bindActions();

  $('transactionSearch')?.addEventListener('input', (event) => {
    const term = event.target.value.toLowerCase();
    document.querySelectorAll('#transactionList .transaction-card').forEach(card => {
      card.style.display = card.textContent.toLowerCase().includes(term) ? '' : 'none';
    });
  });

  document.querySelectorAll('[data-edit-transaction]').forEach(button => {
    button.addEventListener('click', () => showTransactionOptions(Number(button.dataset.editTransaction)));
  });
}

async function showTransactionOptions(id) {
  const action = prompt('১ লিখুন সম্পাদনা করতে, ২ লিখুন Recycle Bin-এ পাঠাতে।');
  if (action === '1') await editTransaction(id);
  if (action === '2') await deleteTransaction(id);
}

async function editTransaction(id) {
  const transaction = await one('SELECT * FROM transactions WHERE id=? AND is_deleted=0', [id]);
  if (!transaction) return alert('লেনদেন পাওয়া যায়নি।');
  await openEntry(transaction.transaction_type, transaction);
}

async function deleteTransaction(id) {
  const transaction = await one('SELECT * FROM transactions WHERE id=? AND is_deleted=0', [id]);
  if (!transaction) return;

  if (!confirm('এই লেনদেন Recycle Bin-এ পাঠাবেন?')) return;

  try {
    const effect = transaction.transaction_type === 'income'
      ? -Number(transaction.amount_paise)
      : Number(transaction.amount_paise);

    await updateAccountBalance(transaction.account_id, effect);

    await run(
      `INSERT INTO recycle_bin
       (transaction_id, transaction_type, amount_paise, account_id, category_id,
        title, note, transaction_date, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      [
        transaction.id, transaction.transaction_type, transaction.amount_paise,
        transaction.account_id, transaction.category_id, transaction.title,
        transaction.note, transaction.transaction_date
      ]
    );

    await run('UPDATE transactions SET is_deleted=1 WHERE id=?', [id]);
    alert('Recycle Bin-এ পাঠানো হয়েছে।');
    await transactionsPage();
  } catch (error) {
    alert('লেনদেন সরানো যায়নি: ' + error.message);
  }
}

async function recycleBinPage() {
  const rows = await query(
    'SELECT * FROM recycle_bin ORDER BY deleted_at DESC, id DESC'
  );

  setPage('Recycle Bin', `
    <div class="section-block">
      <h3>মুছে ফেলা লেনদেন</h3>
      ${rows.map(row => `
        <div class="transaction-card">
          <div class="transaction-info">
            <strong>${escapeHTML(row.title || 'লেনদেন')}</strong>
            <small>${escapeHTML(row.transaction_type || '')} · ${formatDate(row.transaction_date)}</small>
            <strong>${money(row.amount_paise)}</strong>
          </div>
          <button class="small-button" data-restore="${row.id}">ফিরিয়ে আনুন</button>
          <button class="small-button danger-button" data-permanent="${row.id}">স্থায়ীভাবে মুছুন</button>
        </div>
      `).join('') || '<p class="empty-message">Recycle Bin খালি।</p>'}
    </div>
  `, true);

  document.querySelectorAll('[data-restore]').forEach(button => {
    button.addEventListener('click', () => restoreTransaction(Number(button.dataset.restore)));
  });

  document.querySelectorAll('[data-permanent]').forEach(button => {
    button.addEventListener('click', () => permanentlyDeleteTransaction(Number(button.dataset.permanent)));
  });
}

async function restoreTransaction(id) {
  const row = await one('SELECT * FROM recycle_bin WHERE id=?', [id]);
  if (!row) return;

  try {
    await run('UPDATE transactions SET is_deleted=0 WHERE id=?', [row.transaction_id]);

    const effect = row.transaction_type === 'income'
      ? Number(row.amount_paise)
      : -Number(row.amount_paise);

    await updateAccountBalance(row.account_id, effect);
    await run('DELETE FROM recycle_bin WHERE id=?', [id]);

    alert('লেনদেন ফিরিয়ে আনা হয়েছে।');
    await recycleBinPage();
  } catch (error) {
    alert('Restore করা যায়নি: ' + error.message);
  }
}

async function permanentlyDeleteTransaction(id) {
  if (!confirm('এই লেনদেন স্থায়ীভাবে মুছে ফেলবেন?')) return;

  const row = await one('SELECT * FROM recycle_bin WHERE id=?', [id]);
  if (!row) return;

  try {
    await run('DELETE FROM transactions WHERE id=?', [row.transaction_id]);
    await run('DELETE FROM recycle_bin WHERE id=?', [id]);
    alert('স্থায়ীভাবে মুছে ফেলা হয়েছে।');
    await recycleBinPage();
  } catch (error) {
    alert('মুছে ফেলা যায়নি: ' + error.message);
  }
}

/* ---------------- ACCOUNT MANAGEMENT ---------------- */

async function accountsPage() {
  const accounts = await getAllAccounts();
  const activeTotal = await getAccountTotal();

  setPage('অ্যাকাউন্ট', `
    <section class="balance-card">
      <div class="small-light">সক্রিয় অ্যাকাউন্টের মোট ব্যালেন্স</div>
      <h1>${money(activeTotal)}</h1>
    </section>

    <div class="page-actions">
      <button class="primary-button" id="addAccountButton">＋ নতুন অ্যাকাউন্ট</button>
    </div>

    <section class="section-block">
      <h3>সব অ্যাকাউন্ট</h3>
      ${accounts.map(account => `
        <div class="account-row ${Number(account.is_active) ? '' : 'inactive-account'}">
          <div class="account-row-icon">▣</div>
          <div class="account-row-info">
            <strong>${escapeHTML(account.name)}</strong>
            <small>${accountTypeLabel(account.account_type)}</small>
            <small>${Number(account.is_active) ? 'সক্রিয়' : 'নিষ্ক্রিয়'}</small>
            <strong>${money(account.current_balance_paise)}</strong>
          </div>
          <div class="account-row-actions">
            <button class="small-button" data-edit-account="${account.id}">সম্পাদনা</button>
            <button class="small-button ${Number(account.is_active) ? 'danger-button' : ''}"
              data-toggle-account="${account.id}" data-status="${Number(account.is_active)}">
              ${Number(account.is_active) ? 'নিষ্ক্রিয়' : 'সক্রিয় করুন'}
            </button>
          </div>
        </div>
      `).join('') || '<p class="empty-message">এখনও কোনো অ্যাকাউন্ট তৈরি হয়নি।</p>'}
    </section>
    <p class="helper-text">যে অ্যাকাউন্টে পুরোনো লেনদেন রয়েছে, সেটি মুছে ফেলা হয় না। প্রয়োজনে নিষ্ক্রিয় করা যায়।</p>
  `, true);

  $('addAccountButton')?.addEventListener('click', () => openAccountForm());

  document.querySelectorAll('[data-edit-account]').forEach(button => {
    button.addEventListener('click', () => editAccount(Number(button.dataset.editAccount)));
  });

  document.querySelectorAll('[data-toggle-account]').forEach(button => {
    button.addEventListener('click', () => toggleAccountStatus(
      Number(button.dataset.toggleAccount),
      Number(button.dataset.status)
    ));
  });
}

async function openAccountForm(account = null) {
  editingAccountId = account?.id || null;

  setPage(account ? 'অ্যাকাউন্ট সম্পাদনা' : 'নতুন অ্যাকাউন্ট', `
    <form id="accountForm" class="form-card">
      <label>অ্যাকাউন্টের নাম</label>
      <input id="accountName" type="text" maxlength="60"
        placeholder="যেমন: নগদ, SBI ব্যাংক, PhonePe"
        value="${escapeHTML(account?.name || '')}" required>

      <label>অ্যাকাউন্টের ধরন</label>
      <select id="accountType" required>
        <option value="cash" ${account?.account_type === 'cash' ? 'selected' : ''}>নগদ</option>
        <option value="bank" ${account?.account_type === 'bank' ? 'selected' : ''}>ব্যাংক</option>
        <option value="upi" ${account?.account_type === 'upi' ? 'selected' : ''}>UPI</option>
        <option value="other" ${account?.account_type === 'other' ? 'selected' : ''}>অন্যান্য</option>
      </select>

      ${account ? `
        <div class="info-card">
          <span>বর্তমান ব্যালেন্স</span>
          <strong>${money(account.current_balance_paise)}</strong>
          <small>সম্পাদনার সময় ব্যালেন্স পরিবর্তন হবে না।</small>
        </div>
      ` : `
        <label>প্রাথমিক ব্যালেন্স (₹)</label>
        <input id="openingBalance" type="number" min="0" step="0.01" value="0.00" required>
        <small class="helper-text">এই অ্যাকাউন্টে বর্তমানে যত টাকা আছে, তা লিখুন।</small>
      `}

      <button class="primary-button" type="submit">সংরক্ষণ</button>
      <button class="secondary-button" type="button" id="cancelAccount">বাতিল</button>
    </form>
  `, true);

  $('cancelAccount')?.addEventListener('click', accountsPage);
  $('accountForm')?.addEventListener('submit', saveAccount);
}

async function saveAccount(event) {
  event.preventDefault();

  const name = $('accountName')?.value.trim();
  const type = $('accountType')?.value;

  if (!name) {
    alert('অ্যাকাউন্টের নাম লিখুন।');
    return;
  }

  const duplicate = await one(
    'SELECT id FROM accounts WHERE lower(name)=lower(?) AND id != ?',
    [name, editingAccountId || 0]
  );

  if (duplicate) {
    alert('এই নামে একটি অ্যাকাউন্ট আগে থেকেই রয়েছে।');
    return;
  }

  try {
    if (editingAccountId) {
      await run(
        'UPDATE accounts SET name=?, account_type=? WHERE id=?',
        [name, type, editingAccountId]
      );
      alert('অ্যাকাউন্ট আপডেট হয়েছে।');
    } else {
      const openingBalance = rupeesToPaise($('openingBalance')?.value);
      if (openingBalance === null) {
        alert('সঠিক প্রাথমিক ব্যালেন্স লিখুন।');
        return;
      }

      await run(
        `INSERT INTO accounts
         (name, account_type, opening_balance_paise, current_balance_paise, is_active, created_at)
         VALUES (?, ?, ?, ?, 1, CURRENT_TIMESTAMP)`,
        [name, type, openingBalance, openingBalance]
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
  const account = await one('SELECT * FROM accounts WHERE id=?', [id]);
  if (!account) return alert('অ্যাকাউন্ট পাওয়া যায়নি।');
  await openAccountForm(account);
}

async function toggleAccountStatus(id, currentStatus) {
  const newStatus = currentStatus ? 0 : 1;
  const message = currentStatus
    ? 'এই অ্যাকাউন্ট নিষ্ক্রিয় করবেন? পুরোনো লেনদেন থাকবে।'
    : 'এই অ্যাকাউন্ট আবার সক্রিয় করবেন?';

  if (!confirm(message)) return;

  try {
    if (newStatus === 0) {
      const activeCount = await one('SELECT COUNT(*) AS total FROM accounts WHERE is_active=1');
      if (Number(activeCount?.total || 0) <= 1) {
        alert('অন্তত একটি অ্যাকাউন্ট সক্রিয় রাখতে হবে।');
        return;
      }
    }

    await run('UPDATE accounts SET is_active=? WHERE id=?', [newStatus, id]);
    await accountsPage();
  } catch (error) {
    alert('অ্যাকাউন্টের অবস্থা পরিবর্তন করা যায়নি: ' + error.message);
  }
}

/* ---------------- MORE / NAVIGATION ---------------- */

function morePage() {
  setPage('আরও', `
    <section class="profile-card">
      <div class="profile-avatar">👨‍👩‍👧</div>
      <div>
        <strong>পারিবারিক খরচ ব্যবস্থাপক</strong>
        <small>পরিবারের আয়-ব্যয়ের হিসাব</small>
      </div>
    </section>

    <div class="menu-list">
      <button data-more="accounts"><span>▣</span> অ্যাকাউন্ট ম্যানেজমেন্ট <b>›</b></button>
      <button data-more="recycle"><span>♲</span> রিসাইকেল বিন <b>›</b></button>
      <button data-more="categories"><span>▦</span> লেনদেনের খাত <b>›</b></button>
      <button data-more="settings"><span>⚙</span> অ্যাপ সেটিংস <b>›</b></button>
      <button data-more="about"><span>ⓘ</span> অ্যাপ সম্পর্কে <b>›</b></button>
    </div>
  `);

  document.querySelectorAll('[data-more]').forEach(button => {
    button.addEventListener('click', () => {
      const value = button.dataset.more;
      if (value === 'accounts') accountsPage();
      else if (value === 'recycle') recycleBinPage();
      else if (value === 'about') aboutPage();
      else alert('এই বিভাগটি পরবর্তী ধাপে তৈরি করা হবে।');
    });
  });
}

function aboutPage() {
  setPage('অ্যাপ সম্পর্কে', `
    <section class="form-card">
      <h2>পারিবারিক খরচ ব্যবস্থাপক</h2>
      <p>পরিবারের আয়, ব্যয় ও অ্যাকাউন্টের হিসাব রাখার জন্য তৈরি একটি অফলাইন অ্যাপ।</p>
      <p><strong>ডেটা সংরক্ষণ:</strong> আপনার ডিভাইসের স্থানীয় ডেটাবেসে।</p>
      <p><strong>ইন্টারনেট:</strong> দৈনন্দিন হিসাব ব্যবহারের জন্য প্রয়োজন নেই।</p>
      <hr>
      <h3>Developer</h3>
      <p>নাম, ঠিকানা ও ফোন নম্বর পরবর্তী ধাপে যুক্ত করা হবে।</p>
    </section>
  `, true);
}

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

/* ---------------- APP START ---------------- */

async function startApp() {
  try {
    if (!Capacitor.isNativePlatform()) {
      console.warn('অ্যাপটি Android ডিভাইসে চালালে SQLite ডেটাবেস ব্যবহার হবে।');
    }

    await initializeDatabase();
    db = getDatabase();

    const accountCount = await one('SELECT COUNT(*) AS total FROM accounts');
    if (Number(accountCount?.total || 0) === 0) {
      await run(
        `INSERT INTO accounts
         (name, account_type, opening_balance_paise, current_balance_paise, is_active, created_at)
         VALUES ('নগদ', 'cash', 0, 0, 1, CURRENT_TIMESTAMP)`
      );
    }

    homePage();
    console.log('✓ অফলাইন ডেটাবেস চালু');
  } catch (error) {
    console.error(error);
    const app = $('app');
    if (app) {
      app.innerHTML = `
        <div class="error-screen">
          <h2>ডেটাবেস চালু করা যায়নি</h2>
          <p>${escapeHTML(error.message)}</p>
          <button onclick="location.reload()">আবার চেষ্টা করুন</button>
        </div>
      `;
    }
  }
}

startApp();
