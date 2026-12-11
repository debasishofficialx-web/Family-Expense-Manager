
import './style.css';
import { Capacitor } from '@capacitor/core';
import { initializeDatabase, getDatabase } from './database.js';

const app = document.querySelector('#app');

let currentPage = 'home';
let databaseReady = false;

const money = value =>
  '₹ ' + (Number(value || 0) / 100).toLocaleString('bn-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

/* =================================
   APP SHELL
   ================================= */

function shell(content) {
  app.innerHTML = `
    <header class="topbar">
      <button class="icon-btn" id="menuBtn">☰</button>

      <div class="brand">
        <strong>পারিবারিক খরচ ব্যবস্থাপক</strong>
        <small>পরিবারের আর্থিক ডায়েরি</small>
      </div>

      <button class="icon-btn" aria-label="নোটিফিকেশন">♧</button>
    </header>

    <main class="container" id="pageContent">
      ${content}
    </main>

    <nav class="bottom-nav">
      <button data-page="home">⌂<small>হোম</small></button>
      <button data-page="transactions">⇄<small>লেনদেন</small></button>
      <button data-page="reports">▥<small>রিপোর্ট</small></button>
      <button data-page="shopping">🛒<small>বাজার</small></button>
      <button data-page="more">•••<small>আরও</small></button>
    </nav>
  `;

  // প্রতিটি নতুন পেজের স্ক্রল শুরু হবে উপরে
  const pageContent = document.querySelector('#pageContent');

  if (pageContent) {
    pageContent.scrollTop = 0;
  }

  // Bottom Navigation
  document.querySelectorAll('.bottom-nav [data-page]')
    .forEach(button => {
      if (button.dataset.page === currentPage) {
        button.classList.add('active');
      }

      button.addEventListener('click', () => {
        openPage(button.dataset.page);
      });
    });

  // Menu
  document.querySelector('#menuBtn').addEventListener('click', () => {
    alert('মেনু পরবর্তী ধাপে তৈরি হবে।');
  });
}

/* =================================
   HOME PAGE
   ================================= */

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
        <span id="databaseStatus">
          ডেটাবেস প্রস্তুত হচ্ছে...
        </span>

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
      <div class="section-heading">
        <h3>দ্রুত কাজ</h3>
      </div>

      <div class="action-grid">

        <button class="action-btn" data-entry="income">
          <span class="action-icon blue">＋</span>
          <span>আয় এন্ট্রি</span>
        </button>

        <button class="action-btn" data-entry="expense">
          <span class="action-icon orange">−</span>
          <span>ব্যয় এন্ট্রি</span>
        </button>

        <button class="action-btn" data-page="transfer">
          <span class="action-icon purple">⇄</span>
          <span>ফান্ড ট্রান্সফার</span>
        </button>

        <button class="action-btn" data-page="shopping">
          <span class="action-icon green">🛒</span>
          <span>বাজারের তালিকা</span>
        </button>

        <button class="action-btn" data-page="budget">
          <span class="action-icon blue">▤</span>
          <span>বাজেট</span>
        </button>

        <button class="action-btn" data-page="reports">
          <span class="action-icon purple">▥</span>
          <span>রিপোর্ট</span>
        </button>

      </div>
    </section>

    <section class="section">
      <div class="section-heading">
        <h3>সাম্প্রতিক লেনদেন</h3>
      </div>

      <div id="recentTransactions" class="empty-state">
        <div>📒</div>
        <strong>লেনদেন লোড হচ্ছে...</strong>
      </div>
    </section>
  `);

  document.querySelectorAll('[data-entry]').forEach(button => {
    button.addEventListener('click', () => {
      openEntry(button.dataset.entry);
    });
  });

  loadDashboard();
}

/* =================================
   DASHBOARD DATABASE
   ================================= */

async function loadDashboard() {
  if (!databaseReady) return;

  try {
    const db = getDatabase();

    const balance = await db.query(
      `SELECT COALESCE(SUM(current_balance_paise),0) AS total
       FROM accounts
       WHERE is_active=1`
    );

    const month = new Date().toISOString().slice(0, 7);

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

    const balanceElement = document.querySelector('#totalBalance');
    const incomeElement = document.querySelector('#totalIncome');
    const expenseElement = document.querySelector('#totalExpense');
    const statusElement = document.querySelector('#databaseStatus');

    if (!balanceElement) return;

    balanceElement.textContent =
      money(balance.values?.[0]?.total);

    incomeElement.textContent =
      money(income.values?.[0]?.total);

    expenseElement.textContent =
      money(expense.values?.[0]?.total);

    statusElement.textContent =
      '✓ অফলাইন ডেটাবেস চালু';

    const recent = await db.query(
      `SELECT title, transaction_type, amount_paise, transaction_date
       FROM transactions
       WHERE is_deleted=0
       ORDER BY id DESC LIMIT 5`
    );

    const container =
      document.querySelector('#recentTransactions');

    if (!container) return;

    if (!recent.values?.length) {
      container.innerHTML = `
        <div>📒</div>
        <strong>এখনও কোনো লেনদেন নেই</strong>
        <small>
          আপনার প্রথম আয় অথবা ব্যয় যোগ করুন।
        </small>
      `;
    } else {
      container.innerHTML = recent.values.map(item => `
        <div class="transaction-row">

          <strong>
            ${escapeHTML(item.title || 'লেনদেন')}
          </strong>

          <span class="${item.transaction_type}">
            ${item.transaction_type === 'income' ? '+' : '−'}
            ${money(item.amount_paise)}
          </span>

          <small>
            ${escapeHTML(item.transaction_date)}
          </small>

        </div>
      `).join('');
    }

  } catch (error) {
    console.error(error);

    const status = document.querySelector('#databaseStatus');

    if (status) {
      status.textContent = 'হিসাব লোড করা যায়নি';
    }
  }
}

/* =================================
   HTML SECURITY
   ================================= */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

/* =================================
   INCOME / EXPENSE ENTRY
   ================================= */

async function openEntry(type) {
  if (!databaseReady) {
    alert('ডেটাবেস এখনও প্রস্তুত হয়নি।');
    return;
  }

  const isIncome = type === 'income';
  const db = getDatabase();

  const categoryResult = await db.query(
    `SELECT id, name
     FROM categories
     WHERE category_type=?
     AND is_active=1
     ORDER BY name`,
    [type]
  );

  const accountResult = await db.query(
    `SELECT id, name
     FROM accounts
     WHERE is_active=1
     ORDER BY id`
  );

  const categories = categoryResult.values || [];
  const accounts = accountResult.values || [];

  currentPage = type;

  shell(`
    <section class="section">

      <div class="section-heading">
        <h3>
          ${isIncome ? 'নতুন আয় এন্ট্রি' : 'নতুন ব্যয় এন্ট্রি'}
        </h3>

        <button class="back-btn" id="backHome">
          ফিরে যান
        </button>
      </div>

      <form id="entryForm" class="entry-form">

        <label>বিবরণ</label>

        <input
          name="title"
          required
          maxlength="100"
          placeholder="${isIncome ? 'যেমন: মাসিক বেতন' : 'যেমন: বাজার খরচ'}"
        >

        <label>টাকার পরিমাণ (₹)</label>

        <input
          name="amount"
          type="number"
          min="0.01"
          step="0.01"
          required
          placeholder="যেমন: 500"
        >

        <label>ক্যাটাগরি</label>

        <select name="category" required>
          <option value="">ক্যাটাগরি নির্বাচন করুন</option>

          ${categories.map(c => `
            <option value="${c.id}">
              ${escapeHTML(c.name)}
            </option>
          `).join('')}

        </select>

        <label>
          কোন অ্যাকাউন্টে ${isIncome ? 'জমা' : 'খরচ'} হবে?
        </label>

        <select name="account" required>
          <option value="">অ্যাকাউন্ট নির্বাচন করুন</option>

          ${accounts.map(a => `
            <option value="${a.id}">
              ${escapeHTML(a.name)}
            </option>
          `).join('')}

        </select>

        <label>তারিখ</label>

        <input
          name="date"
          type="date"
          value="${new Date().toISOString().slice(0, 10)}"
          required
        >

        <label>নোট (ঐচ্ছিক)</label>

        <textarea
          name="note"
          rows="3"
          placeholder="প্রয়োজনে কিছু লিখুন"
        ></textarea>

        <button class="save-btn" type="submit">
          ${isIncome ? 'আয় সংরক্ষণ করুন' : 'ব্যয় সংরক্ষণ করুন'}
        </button>

      </form>
    </section>
  `);

  document.querySelector('#backHome')
    .addEventListener('click', homePage);

  document.querySelector('#entryForm')
    .addEventListener('submit', async event => {

      event.preventDefault();

      const form = event.currentTarget;
      const data = new FormData(form);

      const amount = Number(data.get('amount'));
      const amountPaise = Math.round(amount * 100);

      if (!Number.isFinite(amount) || amountPaise <= 0) {
        alert('সঠিক টাকার পরিমাণ লিখুন।');
        return;
      }

      const accountId = Number(data.get('account'));
      const categoryId = Number(data.get('category'));

      const button = form.querySelector('.save-btn');

      button.disabled = true;
      button.textContent = 'সংরক্ষণ হচ্ছে...';

      try {
        const selectedAccount = await db.query(
          `SELECT id
           FROM accounts
           WHERE id=?
           AND is_active=1`,
          [accountId]
        );

        if (!selectedAccount.values?.length) {
          throw new Error('অ্যাকাউন্ট পাওয়া যায়নি।');
        }

        await db.run(
          `INSERT INTO transactions
          (
            transaction_type,
            amount_paise,
            account_id,
            category_id,
            title,
            note,
            transaction_date
          )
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

        const change = isIncome
          ? amountPaise
          : -amountPaise;

        await db.run(
          `UPDATE accounts
           SET current_balance_paise =
           current_balance_paise + ?
           WHERE id=?`,
          [change, accountId]
        );

        alert('লেনদেন সফলভাবে সংরক্ষিত হয়েছে।');

        homePage();

      } catch (error) {
        console.error(error);

        alert('লেনদেন সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।');

        button.disabled = false;

        button.textContent = isIncome
          ? 'আয় সংরক্ষণ করুন'
          : 'ব্যয় সংরক্ষণ করুন';
      }
    });
}

/* =================================
   PAGE NAVIGATION
   ================================= */

function openPage(page) {
  if (page === 'home') {
    homePage();
    return;
  }

  if (page === 'income' || page === 'expense') {
    openEntry(page);
    return;
  }

  alert('এই বিভাগটি পরবর্তী ধাপে তৈরি হবে।');
}

/* =================================
   DATABASE INITIALIZATION
   ================================= */

async function startApp() {
  homePage();

  if (!Capacitor.isNativePlatform()) {
    const status = document.querySelector('#databaseStatus');

    if (status) {
      status.textContent =
        'Android অ্যাপে ডেটাবেস চালু হবে';
    }

    return;
  }

  try {
    await initializeDatabase();

    databaseReady = true;

    const db = getDatabase();

    // Default account
    const accounts = await db.query(
      `SELECT COUNT(*) AS total
       FROM accounts`
    );

    if (Number(accounts.values?.[0]?.total || 0) === 0) {
      await db.run(
        `INSERT INTO accounts
        (
          name,
          account_type,
          opening_balance_paise,
          current_balance_paise
        )
        VALUES (?, ?, ?, ?)`,
        ['নগদ', 'cash', 0, 0]
      );
    }

    // Default categories
    const categories = await db.query(
      `SELECT COUNT(*) AS total
       FROM categories`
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
          `INSERT INTO categories
          (name, category_type, icon)
          VALUES (?, ?, ?)`,
          category
        );
      }
    }

    await loadDashboard();

  } catch (error) {
    console.error('App startup error:', error);

    const status = document.querySelector('#databaseStatus');

    if (status) {
      status.textContent = 'ডেটাবেস চালু হয়নি';
    }
  }
}

/* =================================
   START APPLICATION
   ================================= */

startApp();
