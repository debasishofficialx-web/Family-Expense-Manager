import './style.css';
import { Capacitor } from '@capacitor/core';
import { initializeDatabase } from './database.js';

const app = document.querySelector('#app');

app.innerHTML = `
  <header class="topbar">
    <button class="icon-btn" id="menuBtn">☰</button>
    <div class="brand">
      <strong>পারিবারিক খরচ ব্যবস্থাপক</strong>
      <small>পরিবারের আর্থিক ডায়েরি</small>
    </div>
    <button class="icon-btn" aria-label="নোটিফিকেশন">♧</button>
  </header>

  <main class="container">
    <section class="welcome">
      <div>
        <small>স্বাগতম</small>
        <h2>আপনার পরিবার ❤️</h2>
      </div>
      <div class="avatar">👨‍👩‍👧</div>
    </section>

    <section class="balance-card">
      <span>মোট ব্যালেন্স</span>
      <h1>₹ ০.০০</h1>
      <div class="balance-footer">
        <span id="databaseStatus">ডেটাবেস প্রস্তুত হচ্ছে...</span>
        <span>ভারতীয় টাকা (₹)</span>
      </div>
    </section>

    <section class="summary-grid">
      <div class="summary-card income">
        <span>মোট আয়</span>
        <h2>₹ ০.০০</h2>
        <small>এই মাসে</small>
      </div>
      <div class="summary-card expense">
        <span>মোট ব্যয়</span>
        <h2>₹ ০.০০</h2>
        <small>এই মাসে</small>
      </div>
    </section>

    <section class="section">
      <div class="section-heading">
        <h3>দ্রুত কাজ</h3>
      </div>

      <div class="action-grid">
        <button class="action-btn" data-page="income">
          <span class="action-icon blue">＋</span>
          <span>আয় এন্ট্রি</span>
        </button>

        <button class="action-btn" data-page="expense">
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

    <section class="section recent">
      <div class="section-heading">
        <h3>সাম্প্রতিক লেনদেন</h3>
        <span>সব দেখুন ›</span>
      </div>

      <div class="empty-state">
        <div>📒</div>
        <strong>এখনও কোনো লেনদেন নেই</strong>
        <small>আপনার প্রথম আয় অথবা ব্যয় যোগ করুন।</small>
      </div>
    </section>
  </main>

  <nav class="bottom-nav">
    <button class="active" data-page="home">⌂<small>হোম</small></button>
    <button data-page="transactions">⇄<small>লেনদেন</small></button>
    <button data-page="reports">▥<small>রিপোর্ট</small></button>
    <button data-page="shopping">🛒<small>বাজার</small></button>
    <button data-page="more">•••<small>আরও</small></button>
  </nav>
`;

async function setupDatabase() {
  const status = document.querySelector('#databaseStatus');

  if (!Capacitor.isNativePlatform()) {
    status.textContent = 'Android অ্যাপে SQLite চালু হবে';
    return;
  }

  try {
    const db = await initializeDatabase();

    const accountCount = await db.query(
      'SELECT COUNT(*) AS total FROM accounts'
    );

    if (Number(accountCount.values?.[0]?.total || 0) === 0) {
      await db.run(
        `INSERT INTO accounts
        (name, account_type, opening_balance_paise, current_balance_paise)
        VALUES (?, ?, ?, ?)`,
        ['নগদ', 'cash', 0, 0]
      );
    }

    const categoryCount = await db.query(
      'SELECT COUNT(*) AS total FROM categories'
    );

    if (Number(categoryCount.values?.[0]?.total || 0) === 0) {
      const defaultCategories = [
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

      for (const category of defaultCategories) {
        await db.run(
          `INSERT INTO categories (name, category_type, icon)
           VALUES (?, ?, ?)`,
          category
        );
      }
    }

    status.textContent = '✓ অফলাইন ডেটাবেস চালু';
  } catch (error) {
    console.error('Database initialization failed:', error);
    status.textContent = 'ডেটাবেস চালু হয়নি';
  }
}

document.querySelectorAll('[data-page]').forEach(button => {
  button.addEventListener('click', () => {
    alert('এই বিভাগটি পরবর্তী ধাপে তৈরি হবে।');
  });
});

document.querySelector('#menuBtn').addEventListener('click', () => {
  alert('মেনু পরবর্তী ধাপে তৈরি হবে।');
});

setupDatabase();
