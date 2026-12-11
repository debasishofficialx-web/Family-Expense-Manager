
import './style.css';
import { Capacitor } from '@capacitor/core';
import { initializeDatabase, getDatabase } from './database.js';

const app = document.querySelector('#app');

let currentPage = 'home';
let databaseReady = false;
let transactionFilter = 'all';
let transactionSearch = '';

const money = value =>
  '₹ ' + (Number(value || 0) / 100).toLocaleString('bn-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const today = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
};

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

/*
  সংশোধন:
  এখানে BEGIN TRANSACTION / COMMIT / ROLLBACK নেই।
  প্রতিটি SQL অপারেশন আলাদাভাবে সম্পন্ন হবে।
*/
async function inDatabaseTransaction(work) {
  const db = getDatabase();
  return await work(db);
}

function signedAmount(type, amount) {
  return type === 'income' ? Number(amount) : -Number(amount);
}

function shell(content) {
  app.innerHTML = `
    <header class="topbar">
      <button class="icon-btn" id="menuBtn" aria-label="মেনু">☰</button>
      <div class="brand">
        <strong>পারিবারিক খরচ ব্যবস্থাপক</strong>
        <small>পরিবারের আর্থিক ডায়েরি</small>
      </div>
      <button class="icon-btn" id="headerMoreBtn" aria-label="আরও">♧</button>
    </header>

    <main class="container" id="pageContent">${content}</main>

    <nav class="bottom-nav">
      <button data-page="home">⌂<small>হোম</small></button>
      <button data-page="transactions">⇄<small>লেনদেন</small></button>
      <button data-page="reports">▥<small>রিপোর্ট</small></button>
      <button data-page="shopping">🛒<small>বাজার</small></button>
      <button data-page="more">•••<small>আরও</small></button>
    </nav>
  `;

  const pageContent = document.querySelector('#pageContent');
  if (pageContent) pageContent.scrollTop = 0;

  document.querySelectorAll('.bottom-nav [data-page]').forEach(button => {
    if (button.dataset.page === currentPage) button.classList.add('active');
    button.addEventListener('click', () => openPage(button.dataset.page));
  });

  document.querySelector('#menuBtn').addEventListener('click', morePage);
  document.querySelector('#headerMoreBtn').addEventListener('click', morePage);
}

function homePage() {
  currentPage = 'home';

  shell(`
    <section class="welcome">
      <div>
        <small>স্বাগতম</small>
        <h2>আপনার পরিবার ❤️</h2>
      </div>
      <div class="avatar">👨‍👩‍👧</div>
    </section>

    <section class="balance-card">
      <span>মোট ব্যালেন্স</span>
      <h1 id="totalBalance">₹ ০.০০</h1>
      <div class="balance-footer">
        <span id="databaseStatus">ডেটাবেস প্রস্তুত হচ্ছে...</span>
        <span>ভারতীয় টাকা (₹)</span>
      </div>
    </section>

    <section class="summary-grid">
      <div class="summary-card income">
        <span>মোট আয়</span>
        <h2 id="totalIncome">₹ ০.০০</h2>
        <small>এই মাসে</small>
      </div>
      <div class="summary-card expense">
        <span>মোট ব্যয়</span>
        <h2 id="totalExpense">₹ ০.০০</h2>
        <small>এই মাসে</small>
      </div>
    </section>

    <section class="section">
      <div class="section-heading"><h3>দ্রুত কাজ</h3></div>
      <div class="action-grid">
        <button class="action-btn" data-entry="income">
          <span class="action-icon blue">＋</span><span>আয় এন্ট্রি</span>
        </button>
        <button class="action-btn" data-entry="expense">
          <span class="action-icon orange">−</span><span>ব্যয় এন্ট্রি</span>
        </button>
        <button class="action-btn" data-page="transfer">
          <span class="action-icon purple">⇄</span><span>ফান্ড ট্রান্সফার</span>
        </button>
        <button class="action-btn" data-page="shopping">
          <span class="action-icon green">🛒</span><span>বাজারের তালিকা</span>
        </button>
        <button class="action-btn" data-page="budget">
          <span class="action-icon blue">▤</span><span>বাজেট</span>
        </button>
        <button class="action-btn" data-page="reports">
          <span class="action-icon purple">▥</span><span>রিপোর্ট</span>
        </button>
      </div>
    </section>

    <section class="section">
      <div class="section-heading">
        <h3>সাম্প্রতিক লেনদেন</h3>
        <button class="text-action" data-page="transactions">সব দেখুন</button>
      </div>
      <div id="recentTransactions" class="empty-state">
        <div>📒</div><strong>লেনদেন লোড হচ্ছে...</strong>
      </div>
    </section>
  `);

  document.querySelectorAll('[data-entry]').forEach(button => {
    button.addEventListener('click', () => openEntry(button.dataset.entry));
  });

  document.querySelectorAll(
    '[data-page="transfer"], [data-page="shopping"], [data-page="budget"], [data-page="reports"]'
  ).forEach(button => {
    button.addEventListener('click', () => openPage(button.dataset.page));
  });

  loadDashboard();
}

async function loadDashboard() {
  if (!databaseReady) return;

  try {
    const db = getDatabase();

    const balance = await db.query(
      'SELECT COALESCE(SUM(current_balance_paise),0) AS total FROM accounts WHERE is_active=1'
    );

    const month = today().slice(0, 7);

    const income = await db.query(
      `SELECT COALESCE(SUM(amount_paise),0) AS total
       FROM transactions
       WHERE transaction_type='income'
       AND is_deleted=0
       AND substr(transaction_date,1,7)=?`,
      [month]
    );

    const expense = await db.query(
      `SELECT COALESCE(SUM(amount_paise),0) AS total
       FROM transactions
       WHERE transaction_type='expense'
       AND is_deleted=0
       AND substr(transaction_date,1,7)=?`,
      [month]
    );

    const setText = (selector, value) => {
      const element = document.querySelector(selector);
      if (element) element.textContent = value;
    };

    setText('#totalBalance', money(balance.values?.[0]?.total));
    setText('#totalIncome', money(income.values?.[0]?.total));
    setText('#totalExpense', money(expense.values?.[0]?.total));
    setText('#databaseStatus', '✓ অফলাইন ডেটাবেস চালু');

    const recent = await db.query(
      `SELECT title, transaction_type, amount_paise, transaction_date
       FROM transactions
       WHERE is_deleted=0
       ORDER BY transaction_date DESC, id DESC
       LIMIT 5`
    );

    const container = document.querySelector('#recentTransactions');
    if (!container) return;

    if (!recent.values?.length) {
      container.innerHTML = `
        <div>📒</div>
        <strong>এখনও কোনো লেনদেন নেই</strong>
        <small>আপনার প্রথম আয় অথবা ব্যয় যোগ করুন।</small>`;
    } else {
      container.innerHTML = recent.values.map(item => `
        <div class="transaction-row">
          <strong>${escapeHTML(item.title || 'লেনদেন')}</strong>
          <span class="${item.transaction_type}">
            ${item.transaction_type === 'income' ? '+' : '−'}
            ${money(item.amount_paise)}
          </span>
          <small>${escapeHTML(item.transaction_date)}</small>
        </div>
      `).join('');
    }
  } catch (error) {
    console.error(error);
    const status = document.querySelector('#databaseStatus');
    if (status) status.textContent = 'হিসাব লোড করা যায়নি';
  }
}

/* আয় ও ব্যয় এন্ট্রি */

async function openEntry(type) {
  if (!databaseReady) {
    alert('ডেটাবেস এখনও প্রস্তুত হয়নি।');
    return;
  }

  const isIncome = type === 'income';
  const db = getDatabase();

  try {
    const [categoryResult, accountResult] = await Promise.all([
      db.query(
        'SELECT id, name FROM categories WHERE category_type=? AND is_active=1 ORDER BY name',
        [type]
      ),
      db.query(
        'SELECT id, name FROM accounts WHERE is_active=1 ORDER BY id'
      )
    ]);

    const categories = categoryResult.values || [];
    const accounts = accountResult.values || [];

    currentPage = type;

    shell(`
      <section class="section">
        <div class="section-heading">
          <h3>${isIncome ? 'নতুন আয় এন্ট্রি' : 'নতুন ব্যয় এন্ট্রি'}</h3>
          <button class="back-btn" id="backTransactions">ফিরে যান</button>
        </div>

        <form id="entryForm" class="entry-form">
          <label>বিবরণ</label>
          <input name="title" required maxlength="100"
            placeholder="${isIncome ? 'যেমন: মাসিক বেতন' : 'যেমন: বাজার খরচ'}">

          <label>টাকার পরিমাণ (₹)</label>
          <input name="amount" type="number" min="0.01" step="0.01"
            required placeholder="যেমন: 500">

          <label>ক্যাটাগরি</label>
          <select name="category" required>
            <option value="">ক্যাটাগরি নির্বাচন করুন</option>
            ${categories.map(c =>
              `<option value="${c.id}">${escapeHTML(c.name)}</option>`
            ).join('')}
          </select>

          <label>কোন অ্যাকাউন্টে ${isIncome ? 'জমা' : 'খরচ'} হবে?</label>
          <select name="account" required>
            <option value="">অ্যাকাউন্ট নির্বাচন করুন</option>
            ${accounts.map(a =>
              `<option value="${a.id}">${escapeHTML(a.name)}</option>`
            ).join('')}
          </select>

          <label>তারিখ</label>
          <input name="date" type="date" value="${today()}" required>

          <label>নোট (ঐচ্ছিক)</label>
          <textarea name="note" rows="3" placeholder="প্রয়োজনে কিছু লিখুন"></textarea>

          <button class="save-btn" type="submit">
            ${isIncome ? 'আয় সংরক্ষণ করুন' : 'ব্যয় সংরক্ষণ করুন'}
          </button>
        </form>
      </section>
    `);

    document.querySelector('#backTransactions').addEventListener(
      'click',
      homePage
    );

    document.querySelector('#entryForm').addEventListener('submit', async event => {
      event.preventDefault();

      const form = event.currentTarget;
      const data = new FormData(form);

      const amount = Number(data.get('amount'));
      const amountPaise = Math.round(amount * 100);
      const accountId = Number(data.get('account'));
      const categoryId = Number(data.get('category'));

      if (!Number.isFinite(amount) || amountPaise <= 0 || !accountId || !categoryId) {
        alert('সব তথ্য সঠিকভাবে পূরণ করুন।');
        return;
      }

      const button = form.querySelector('.save-btn');
      button.disabled = true;
      button.textContent = 'সংরক্ষণ হচ্ছে...';

      try {
        const account = await db.query(
          'SELECT id FROM accounts WHERE id=? AND is_active=1',
          [accountId]
        );

        if (!account.values?.length) {
          throw new Error('অ্যাকাউন্ট পাওয়া যায়নি।');
        }

        const category = await db.query(
          'SELECT id FROM categories WHERE id=? AND category_type=? AND is_active=1',
          [categoryId, type]
        );

        if (!category.values?.length) {
          throw new Error('সঠিক ক্যাটাগরি নির্বাচন করুন।');
        }

        await inDatabaseTransaction(async database => {
          await database.run(
            `INSERT INTO transactions
            (transaction_type, amount_paise, account_id, category_id, title, note, transaction_date)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              type,
              amountPaise,
              accountId,
              categoryId,
              String(data.get('title')).trim(),
              String(data.get('note') || '').trim(),
              String(data.get('date'))
            ]
          );

          await database.run(
            `UPDATE accounts
             SET current_balance_paise=current_balance_paise+?
             WHERE id=?`,
            [signedAmount(type, amountPaise), accountId]
          );
        });

        alert('লেনদেন সফলভাবে সংরক্ষিত হয়েছে।');
        homePage();
      } catch (error) {
        console.error(error);
        alert(error.message || 'লেনদেন সংরক্ষণ করা যায়নি।');
        button.disabled = false;
        button.textContent = isIncome ? 'আয় সংরক্ষণ করুন' : 'ব্যয় সংরক্ষণ করুন';
      }
    });
  } catch (error) {
    console.error(error);
    alert(error.message || 'এন্ট্রি ফর্ম খোলা যায়নি।');
  }
}

/* লেনদেন তালিকা */

async function transactionsPage() {
  currentPage = 'transactions';

  shell(`
    <section class="section">
      <div class="section-heading">
        <h3>সকল লেনদেন</h3>
        <button class="back-btn" id="newExpenseBtn">＋ নতুন এন্ট্রি</button>
      </div>

      <input class="search-input" id="transactionSearch" type="search"
        placeholder="বিবরণ বা নোট দিয়ে খুঁজুন..."
        value="${escapeHTML(transactionSearch)}">

      <div class="filter-row" id="transactionFilters">
        <button data-filter="all" class="${transactionFilter === 'all' ? 'selected' : ''}">সব</button>
        <button data-filter="income" class="${transactionFilter === 'income' ? 'selected' : ''}">আয়</button>
        <button data-filter="expense" class="${transactionFilter === 'expense' ? 'selected' : ''}">ব্যয়</button>
      </div>

      <div id="transactionList" class="transaction-list">
        <div class="empty-state"><strong>লেনদেন লোড হচ্ছে...</strong></div>
      </div>
    </section>
  `);

  document.querySelector('#newExpenseBtn').addEventListener(
    'click',
    showEntryChooser
  );

  document.querySelector('#transactionSearch').addEventListener('input', event => {
    transactionSearch = event.target.value;
    renderTransactions();
  });

  document.querySelectorAll('[data-filter]').forEach(button => {
    button.addEventListener('click', () => {
      transactionFilter = button.dataset.filter;

      document.querySelectorAll('[data-filter]').forEach(item => {
        item.classList.toggle(
          'selected',
          item.dataset.filter === transactionFilter
        );
      });

      renderTransactions();
    });
  });

  await renderTransactions();
}

function showEntryChooser() {
  const choice = confirm(
    'আয় এন্ট্রি করতে OK চাপুন। ব্যয় এন্ট্রি করতে Cancel চাপুন।'
  );

  openEntry(choice ? 'income' : 'expense');
}

async function renderTransactions() {
  if (!databaseReady) return;

  const container = document.querySelector('#transactionList');
  if (!container) return;

  try {
    const db = getDatabase();
    const clauses = ['t.is_deleted=0'];
    const values = [];

    if (transactionFilter !== 'all') {
      clauses.push('t.transaction_type=?');
      values.push(transactionFilter);
    }

    if (transactionSearch.trim()) {
      clauses.push('(t.title LIKE ? OR t.note LIKE ? OR c.name LIKE ?)');
      const term = `%${transactionSearch.trim()}%`;
      values.push(term, term, term);
    }

    const result = await db.query(
      `SELECT t.id, t.transaction_type, t.amount_paise,
              t.account_id, t.category_id, t.title, t.note,
              t.transaction_date, a.name AS account_name,
              c.name AS category_name
       FROM transactions t
       LEFT JOIN accounts a ON a.id=t.account_id
       LEFT JOIN categories c ON c.id=t.category_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY t.transaction_date DESC, t.id DESC`,
      values
    );

    if (!container.isConnected) return;

    if (!result.values?.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div>📒</div>
          <strong>কোনো লেনদেন পাওয়া যায়নি</strong>
          <small>সার্চ পরিবর্তন করুন অথবা নতুন লেনদেন যোগ করুন।</small>
        </div>`;
      return;
    }

    container.innerHTML = result.values.map(item => `
      <article class="transaction-card">
        <div class="transaction-card-main">
          <div class="transaction-card-icon ${item.transaction_type}">
            ${item.transaction_type === 'income' ? '＋' : '−'}
          </div>

          <div class="transaction-card-info">
            <strong>${escapeHTML(item.title || 'লেনদেন')}</strong>
            <small>${escapeHTML(item.category_name || 'ক্যাটাগরি নেই')} · ${escapeHTML(item.account_name || 'অ্যাকাউন্ট নেই')}</small>
            <small>${escapeHTML(item.transaction_date)}</small>
          </div>

          <strong class="transaction-amount ${item.transaction_type}">
            ${item.transaction_type === 'income' ? '+' : '−'}${money(item.amount_paise)}
          </strong>
        </div>

        ${item.note ? `<p class="transaction-note">${escapeHTML(item.note)}</p>` : ''}

        <div class="transaction-actions">
          <button data-edit-transaction="${item.id}">✎ সম্পাদনা</button>
          <button class="danger-action" data-delete-transaction="${item.id}">♲ মুছুন</button>
        </div>
      </article>
    `).join('');

    container.querySelectorAll('[data-edit-transaction]').forEach(button => {
      button.addEventListener('click', () =>
        editTransaction(Number(button.dataset.editTransaction))
      );
    });

    container.querySelectorAll('[data-delete-transaction]').forEach(button => {
      button.addEventListener('click', () =>
        deleteTransaction(Number(button.dataset.deleteTransaction))
      );
    });
  } catch (error) {
    console.error(error);
    container.innerHTML = `
      <div class="empty-state">
        <strong>লেনদেন লোড করা যায়নি।</strong>
      </div>`;
  }
}

/* লেনদেন সম্পাদনা */

async function editTransaction(id) {
  const db = getDatabase();

  const result = await db.query(
    `SELECT id, transaction_type, amount_paise, account_id,
            category_id, title, note, transaction_date
     FROM transactions
     WHERE id=? AND is_deleted=0`,
    [id]
  );

  const item = result.values?.[0];

  if (!item) {
    alert('লেনদেনটি পাওয়া যায়নি।');
    return;
  }

  const [categoriesResult, accountsResult] = await Promise.all([
    db.query(
      'SELECT id, name FROM categories WHERE category_type=? AND is_active=1 ORDER BY name',
      [item.transaction_type]
    ),
    db.query(
      'SELECT id, name FROM accounts WHERE is_active=1 ORDER BY id'
    )
  ]);

  currentPage = 'edit-transaction';

  shell(`
    <section class="section">
      <div class="section-heading">
        <h3>লেনদেন সম্পাদনা</h3>
        <button class="back-btn" id="cancelEdit">ফিরে যান</button>
      </div>

      <form id="editTransactionForm" class="entry-form">
        <label>ধরন</label>
        <input value="${item.transaction_type === 'income' ? 'আয়' : 'ব্যয়'}" disabled>

        <label>বিবরণ</label>
        <input name="title" required maxlength="100"
          value="${escapeHTML(item.title || '')}">

        <label>টাকার পরিমাণ (₹)</label>
        <input name="amount" type="number" min="0.01" step="0.01"
          required value="${(Number(item.amount_paise) / 100).toFixed(2)}">

        <label>ক্যাটাগরি</label>
        <select name="category" required>
          ${(categoriesResult.values || []).map(c =>
            `<option value="${c.id}" ${Number(c.id) === Number(item.category_id) ? 'selected' : ''}>${escapeHTML(c.name)}</option>`
          ).join('')}
        </select>

        <label>অ্যাকাউন্ট</label>
        <select name="account" required>
          ${(accountsResult.values || []).map(a =>
            `<option value="${a.id}" ${Number(a.id) === Number(item.account_id) ? 'selected' : ''}>${escapeHTML(a.name)}</option>`
          ).join('')}
        </select>

        <label>তারিখ</label>
        <input name="date" type="date" required
          value="${escapeHTML(item.transaction_date)}">

        <label>নোট (ঐচ্ছিক)</label>
        <textarea name="note" rows="3">${escapeHTML(item.note || '')}</textarea>

        <button class="save-btn" type="submit">পরিবর্তন সংরক্ষণ করুন</button>
      </form>
    </section>
  `);

  document.querySelector('#cancelEdit').addEventListener(
    'click',
    transactionsPage
  );

  document.querySelector('#editTransactionForm').addEventListener('submit', async event => {
    event.preventDefault();

    const form = event.currentTarget;
    const data = new FormData(form);
    const amountPaise = Math.round(Number(data.get('amount')) * 100);
    const newAccountId = Number(data.get('account'));
    const newCategoryId = Number(data.get('category'));

    if (!Number.isFinite(amountPaise) || amountPaise <= 0 || !newAccountId || !newCategoryId) {
      alert('সঠিক তথ্য দিন।');
      return;
    }

    const button = form.querySelector('.save-btn');
    button.disabled = true;

    try {
      const accountCheck = await db.query(
        'SELECT id FROM accounts WHERE id=? AND is_active=1',
        [newAccountId]
      );

      const categoryCheck = await db.query(
        'SELECT id FROM categories WHERE id=? AND category_type=? AND is_active=1',
        [newCategoryId, item.transaction_type]
      );

      if (!accountCheck.values?.length || !categoryCheck.values?.length) {
        throw new Error('সঠিক অ্যাকাউন্ট ও ক্যাটাগরি নির্বাচন করুন।');
      }

      await inDatabaseTransaction(async database => {
        const oldEffect = signedAmount(item.transaction_type, item.amount_paise);
        const newEffect = signedAmount(item.transaction_type, amountPaise);

        await database.run(
          'UPDATE accounts SET current_balance_paise=current_balance_paise-? WHERE id=?',
          [oldEffect, item.account_id]
        );

        await database.run(
          'UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=?',
          [newEffect, newAccountId]
        );

        await database.run(
          `UPDATE transactions
           SET amount_paise=?, account_id=?, category_id=?,
               title=?, note=?, transaction_date=?,
               updated_at=CURRENT_TIMESTAMP
           WHERE id=? AND is_deleted=0`,
          [
            amountPaise,
            newAccountId,
            newCategoryId,
            String(data.get('title')).trim(),
            String(data.get('note') || '').trim(),
            String(data.get('date')),
            id
          ]
        );
      });

      alert('লেনদেন সফলভাবে আপডেট হয়েছে।');
      transactionsPage();
    } catch (error) {
      console.error(error);
      alert(error.message || 'পরিবর্তন সংরক্ষণ করা যায়নি।');
      button.disabled = false;
      button.textContent = 'পরিবর্তন সংরক্ষণ করুন';
    }
  });
}

/* Recycle Bin-এ পাঠানো */

async function deleteTransaction(id) {
  if (!confirm('এই লেনদেনটি Recycle Bin-এ পাঠাবেন?')) return;

  try {
    const db = getDatabase();

    const result = await db.query(
      'SELECT * FROM transactions WHERE id=? AND is_deleted=0',
      [id]
    );

    const item = result.values?.[0];
    if (!item) throw new Error('লেনদেনটি পাওয়া যায়নি।');

    await db.run(
      `INSERT INTO recycle_bin
       (original_table, original_id, record_data)
       VALUES (?, ?, ?)`,
      ['transactions', id, JSON.stringify(item)]
    );

    await db.run(
      'UPDATE transactions SET is_deleted=1, updated_at=CURRENT_TIMESTAMP WHERE id=?',
      [id]
    );

    await db.run(
      'UPDATE accounts SET current_balance_paise=current_balance_paise-? WHERE id=?',
      [signedAmount(item.transaction_type, item.amount_paise), item.account_id]
    );

    alert('লেনদেন Recycle Bin-এ পাঠানো হয়েছে।');
    await renderTransactions();
    await loadDashboard();
  } catch (error) {
    console.error(error);
    alert(error.message || 'লেনদেন মুছতে সমস্যা হয়েছে।');
  }
}

/* Recycle Bin */

async function recycleBinPage() {
  currentPage = 'recycle';

  shell(`
    <section class="section">
      <div class="section-heading">
        <h3>রিসাইকেল বিন</h3>
        <button class="back-btn" id="backMore">ফিরে যান</button>
      </div>

      <p class="helper-text">
        মুছে ফেলা লেনদেন এখানে থাকবে। Restore করলে আগের হিসাব ফিরবে।
      </p>

      <div id="recycleList" class="transaction-list">
        <div class="empty-state"><strong>লোড হচ্ছে...</strong></div>
      </div>
    </section>
  `);

  document.querySelector('#backMore').addEventListener('click', morePage);

  const container = document.querySelector('#recycleList');

  try {
    const result = await getDatabase().query(
      `SELECT id, original_id, record_data, deleted_at
       FROM recycle_bin
       WHERE original_table='transactions'
       ORDER BY id DESC`
    );

    if (!result.values?.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div>🗑️</div>
          <strong>রিসাইকেল বিন খালি</strong>
        </div>`;
      return;
    }

    container.innerHTML = result.values.map(row => {
      let item = {};

      try {
        item = JSON.parse(row.record_data);
      } catch (error) {
        console.error(error);
      }

      return `
        <article class="transaction-card">
          <div class="transaction-card-main">
            <div class="transaction-card-icon ${item.transaction_type === 'income' ? 'income' : 'expense'}">♲</div>

            <div class="transaction-card-info">
              <strong>${escapeHTML(item.title || 'লেনদেন')}</strong>
              <small>${escapeHTML(item.transaction_date || '')}</small>
              <small>মুছে ফেলা: ${escapeHTML(row.deleted_at || '')}</small>
            </div>

            <strong class="transaction-amount ${item.transaction_type === 'income' ? 'income' : 'expense'}">
              ${money(item.amount_paise)}
            </strong>
          </div>

          <div class="transaction-actions">
            <button data-restore="${row.id}">↶ Restore</button>
            <button class="danger-action" data-permanent-delete="${row.id}">স্থায়ীভাবে মুছুন</button>
          </div>
        </article>`;
    }).join('');

    container.querySelectorAll('[data-restore]').forEach(button => {
      button.addEventListener('click', () =>
        restoreTransaction(Number(button.dataset.restore))
      );
    });

    container.querySelectorAll('[data-permanent-delete]').forEach(button => {
      button.addEventListener('click', () =>
        permanentlyDeleteTransaction(Number(button.dataset.permanentDelete))
      );
    });
  } catch (error) {
    console.error(error);
    container.innerHTML = `
      <div class="empty-state"><strong>Recycle Bin লোড করা যায়নি।</strong></div>`;
  }
}

async function restoreTransaction(recycleId) {
  if (!confirm('এই লেনদেনটি Restore করবেন?')) return;

  try {
    const db = getDatabase();

    const result = await db.query(
      `SELECT id, original_id, record_data
       FROM recycle_bin
       WHERE id=? AND original_table='transactions'`,
      [recycleId]
    );

    const row = result.values?.[0];
    if (!row) throw new Error('রেকর্ডটি পাওয়া যায়নি।');

    const item = JSON.parse(row.record_data);

    const account = await db.query(
      'SELECT id FROM accounts WHERE id=?',
      [item.account_id]
    );

    if (!account.values?.length) {
      throw new Error('মূল অ্যাকাউন্টটি আর নেই। Restore করা যায়নি।');
    }

    await db.run(
      `UPDATE transactions
       SET is_deleted=0, updated_at=CURRENT_TIMESTAMP
       WHERE id=?`,
      [row.original_id]
    );

    await db.run(
      'UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=?',
      [signedAmount(item.transaction_type, item.amount_paise), item.account_id]
    );

    await db.run('DELETE FROM recycle_bin WHERE id=?', [recycleId]);

    alert('লেনদেন Restore হয়েছে।');
    recycleBinPage();
    await loadDashboard();
  } catch (error) {
    console.error(error);
    alert(error.message || 'Restore করা যায়নি।');
  }
}

async function permanentlyDeleteTransaction(recycleId) {
  if (!confirm('এই লেনদেন স্থায়ীভাবে মুছে ফেলবেন? এটি আর ফিরিয়ে আনা যাবে না।')) {
    return;
  }

  try {
    const db = getDatabase();

    const result = await db.query(
      `SELECT original_id FROM recycle_bin
       WHERE id=? AND original_table='transactions'`,
      [recycleId]
    );

    const row = result.values?.[0];
    if (!row) throw new Error('রেকর্ডটি পাওয়া যায়নি।');

    await db.run(
      'DELETE FROM transactions WHERE id=? AND is_deleted=1',
      [row.original_id]
    );

    await db.run('DELETE FROM recycle_bin WHERE id=?', [recycleId]);

    alert('লেনদেন স্থায়ীভাবে মুছে ফেলা হয়েছে।');
    recycleBinPage();
  } catch (error) {
    console.error(error);
    alert(error.message || 'স্থায়ীভাবে মুছতে সমস্যা হয়েছে।');
  }
}

/* আরও */

function morePage() {
  currentPage = 'more';

  shell(`
    <section class="section">
      <div class="section-heading"><h3>আরও</h3></div>

      <div class="more-list">
        <button data-more="recycle">🗑️ <span>রিসাইকেল বিন</span><b>›</b></button>
        <button data-more="accounts">🏦 <span>অ্যাকাউন্ট</span><b>›</b></button>
        <button data-more="categories">▦ <span>লেনদেন ক্যাটাগরি</span><b>›</b></button>
        <button data-more="settings">⚙️ <span>অ্যাপ সেটিংস</span><b>›</b></button>
      </div>
    </section>
  `);

  document.querySelector('[data-more="recycle"]').addEventListener(
    'click',
    recycleBinPage
  );

  document.querySelectorAll(
    '[data-more]:not([data-more="recycle"])'
  ).forEach(button => {
    button.addEventListener('click', () => {
      alert('এই বিভাগটি পরবর্তী ধাপে তৈরি হবে।');
    });
  });
}

/* পেজ নেভিগেশন */

function openPage(page) {
  if (page === 'home') return homePage();
  if (page === 'transactions') return transactionsPage();
  if (page === 'more') return morePage();
  if (page === 'recycle') return recycleBinPage();
  if (page === 'income' || page === 'expense') return openEntry(page);

  alert('এই বিভাগটি পরবর্তী ধাপে তৈরি হবে।');
}

/* অ্যাপ চালু */

async function startApp() {
  homePage();

  if (!Capacitor.isNativePlatform()) {
    const status = document.querySelector('#databaseStatus');
    if (status) status.textContent = 'Android অ্যাপে ডেটাবেস চালু হবে';
    return;
  }

  try {
    await initializeDatabase();
    databaseReady = true;

    const db = getDatabase();

    const accounts = await db.query(
      'SELECT COUNT(*) AS total FROM accounts'
    );

    if (Number(accounts.values?.[0]?.total || 0) === 0) {
      await db.run(
        `INSERT INTO accounts
         (name, account_type, opening_balance_paise, current_balance_paise)
         VALUES (?, ?, ?, ?)`,
        ['নগদ', 'cash', 0, 0]
      );
    }

    const categories = await db.query(
      'SELECT COUNT(*) AS total FROM categories'
    );

    if (Number(categories.values?.[0]?.total || 0) === 0) {
      const defaults = [
        ['বেতন', 'income', '💼'],
        ['অন্যান্য আয়', 'income', '💰'],
        ['বাজার', 'expense', '🛒'],
        ['বাড়ি ভাড়া', 'expense', '🏠'],
        ['বিদ্যুৎ বিল', 'expense', '💡'],
        ['চিকিৎসা', 'expense', '🏥'],
        ['যাতায়াত', 'expense', '🚌'],
        ['শিক্ষা', 'expense', '📚'],
        ['অন্যান্য ব্যয়', 'expense', '📦']
      ];

      for (const category of defaults) {
        await db.run(
          `INSERT INTO categories (name, category_type, icon)
           VALUES (?, ?, ?)`,
          category
        );
      }
    }

    await loadDashboard();

  } catch (error) {
    console.error('App startup error:', error);

    const status = document.querySelector('#databaseStatus');
    if (status) status.textContent = 'ডেটাবেস চালু হয়নি';

    alert('ডেটাবেস চালু করতে সমস্যা হয়েছে। অ্যাপের লগ পরীক্ষা করুন।');
  }
}

startApp();
