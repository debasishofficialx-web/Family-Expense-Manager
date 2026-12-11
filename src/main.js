
import './style.css';
import { initializeDatabase, getDatabase } from './database.js';

let db;
let currentPage = 'home';
let entryType = 'expense';
let editingTransactionId = null;
let editingAccountId = null;
let transactionFilter = 'all';

const $ = id => document.getElementById(id);

const money = value =>
  '₹ ' + (Number(value || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const toPaise = value => {
  const n = Number(String(value ?? '').replace(/,/g, '').trim());
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
};

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};

const dateText = value => {
  if (!value) return '';
  const p = String(value).slice(0,10).split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : esc(value);
};

async function rows(sql, params = []) {
  const result = await db.query(sql, params);
  return result.values || [];
}
async function first(sql, params = []) {
  return (await rows(sql, params))[0] || null;
}
async function run(sql, params = []) {
  return db.run(sql, params);
}
async function changeBalance(accountId, amount) {
  if (!accountId || !amount) return;
  await run(
    'UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=?',
    [amount, accountId]
  );
}
function accountType(type) {
  return ({cash:'নগদ',bank:'ব্যাংক',upi:'UPI',other:'অন্যান্য'})[type] || 'অন্যান্য';
}
async function activeAccounts() {
  return rows('SELECT * FROM accounts WHERE is_active=1 ORDER BY id');
}

/* নতুন ডিজাইন স্টাইল */
function installPremiumTheme() {
  if ($('premiumTheme')) return;

  const style = document.createElement('style');
  style.id = 'premiumTheme';
  style.textContent = `
    :root {
      --navy:#142b59;
      --navy2:#203f78;
      --blue:#3977d5;
      --green:#18a878;
      --red:#e45b66;
      --orange:#f29a43;
      --purple:#8064d9;
      --bg:#f4f7fc;
      --ink:#1d2b45;
      --muted:#7b879b;
      --white:#fff;
    }

    body { background:var(--bg)!important; color:var(--ink); }
    #app { min-height:100dvh; background:var(--bg); }

    .topbar {
      background:linear-gradient(125deg,#142b59,#234982)!important;
      color:white!important;
      min-height:76px;
      padding:12px 17px!important;
      display:flex;
      align-items:center;
      gap:13px;
      box-shadow:0 5px 18px #142b5922;
    }
    .topbar .brand { color:white!important; flex:1; }
    .topbar .brand strong { font-size:17px; font-weight:800; }
    .topbar .brand small { color:#d6e3ff!important; }
    .topbar .icon-btn {
      color:white!important;
      border:1px solid #ffffff35!important;
      background:#ffffff16!important;
      border-radius:13px!important;
      width:43px;height:43px;
      font-size:25px;
    }

    .container {
      padding:17px 15px 105px!important;
      max-width:720px;
      margin:auto;
    }
    .welcome {
      display:flex;align-items:center;justify-content:space-between;
      background:white;border-radius:20px;padding:16px;
      margin-bottom:16px;box-shadow:0 5px 20px #203f780c;
    }
    .welcome small { color:var(--muted);font-size:12px; }
    .welcome h2 { color:var(--navy);font-size:21px;margin:5px 0 0;font-weight:800; }
    .avatar {
      width:55px;height:55px;border-radius:18px;
      display:grid;place-items:center;font-size:29px;
      background:#eaf1ff;
    }

    .balance-card {
      background:linear-gradient(135deg,#142b59 0%,#244b87 65%,#3977bd 100%)!important;
      color:white!important;border:0!important;
      border-radius:24px!important;padding:23px 21px!important;
      margin:0 0 20px!important;
      box-shadow:0 12px 25px #142b5930!important;
      position:relative;overflow:hidden;
    }
    .balance-card:after {
      content:"";position:absolute;width:170px;height:170px;
      border:25px solid #ffffff0c;border-radius:50%;
      right:-65px;top:-75px;
    }
    .balance-card span { color:#dce8ff!important;font-size:13px; }
    .balance-card h1 {
      color:white!important;font-size:30px!important;
      font-weight:850;margin:12px 0 17px!important;
      letter-spacing:.2px;
    }
    .balance-footer {
      display:flex;justify-content:space-between;gap:8px;
      color:#dce8ff!important;font-size:11px;
      border-top:1px solid #ffffff30;padding-top:13px;
    }

    .section { margin:20px 0!important; }
    .section-heading {
      display:flex;align-items:center;justify-content:space-between;
      margin-bottom:12px!important;
    }
    .section-heading h3 {
      color:var(--navy)!important;font-size:16px!important;
      font-weight:800;margin:0!important;
    }
    .text-action { color:var(--blue)!important;font-weight:700; }

    .summary-grid {
      display:grid;grid-template-columns:repeat(2,minmax(0,1fr));
      gap:11px;margin:12px 0 17px;
    }
    .summary-card {
      background:white!important;border:1px solid #e9eef7!important;
      border-radius:18px!important;padding:15px!important;
      min-width:0;box-shadow:0 4px 15px #142b5909;
    }
    .summary-card > span { color:#68758c;font-size:12px; }
    .summary-card h2 {
      color:var(--navy);font-size:17px!important;
      font-weight:800;margin:9px 0 5px;
      overflow-wrap:anywhere;
    }
    .summary-card small { color:var(--muted);font-size:11px; }
    .summary-card.income { border-left:4px solid var(--green)!important; }
    .summary-card.income h2 { color:var(--green)!important; }
    .summary-card.expense { border-left:4px solid var(--red)!important; }
    .summary-card.expense h2 { color:var(--red)!important; }

    .account-tile {
      background:white;border-radius:17px;padding:14px;
      border:1px solid #e9eef7;box-shadow:0 4px 15px #142b5909;
      min-width:0;
    }
    .account-tile .tile-icon {
      width:37px;height:37px;border-radius:12px;
      display:grid;place-items:center;font-size:20px;
      margin-bottom:10px;
    }
    .account-tile strong { display:block;color:var(--navy);font-size:13px; }
    .account-tile b { display:block;font-size:15px;margin:7px 0;color:#203f78;overflow-wrap:anywhere; }
    .account-tile small { color:var(--muted);font-size:11px; }

    .action-grid {
      display:grid;grid-template-columns:repeat(4,minmax(0,1fr));
      gap:10px;
    }
    .action-btn {
      background:white!important;border:1px solid #eaf0f8!important;
      border-radius:17px!important;padding:12px 5px!important;
      display:flex;flex-direction:column;align-items:center;
      gap:9px;color:#34435c!important;font-size:11px;
      font-weight:700;min-width:0;
      box-shadow:0 4px 13px #142b5909;
    }
    .action-icon {
      width:48px;height:48px;border-radius:16px;
      display:grid;place-items:center;font-size:25px;
      font-weight:800;
    }
    .action-icon.green { background:#e3f8ef!important;color:#159b6c!important; }
    .action-icon.orange { background:#fff0df!important;color:#e88b2c!important; }
    .action-icon.blue { background:#e5efff!important;color:#3674d2!important; }
    .action-icon.purple { background:#f0eaff!important;color:#8064d9!important; }

    .transaction-card {
      background:white!important;border:1px solid #eaf0f8!important;
      border-radius:17px!important;margin-bottom:10px!important;
      padding:13px!important;box-shadow:0 4px 13px #142b5908;
    }
    .transaction-card-icon {
      width:42px;height:42px;border-radius:14px;
      display:grid;place-items:center;font-size:22px;
    }
    .transaction-card-icon.income { background:#e3f8ef;color:#159b6c; }
    .transaction-card-icon.expense { background:#fff0e8;color:#e47742; }
    .transaction-amount.income { color:var(--green)!important; }
    .transaction-amount.expense { color:var(--red)!important; }

    .bottom-nav {
      position:fixed!important;left:0;right:0;bottom:0;
      z-index:50;background:#fff!important;
      border-top:1px solid #e8edf5!important;
      box-shadow:0 -5px 20px #142b5910;
      padding:9px 7px calc(8px + env(safe-area-inset-bottom))!important;
      display:flex;justify-content:space-around;
    }
    .bottom-nav button {
      background:transparent!important;border:0!important;
      color:#8994a7!important;display:flex;flex-direction:column;
      align-items:center;gap:4px;font-size:22px;
      min-width:55px;padding:3px!important;
    }
    .bottom-nav button small { font-size:10px!important;font-weight:600; }
    .bottom-nav button.active { color:var(--blue)!important; }

    .entry-form,.empty-state {
      background:white!important;border-radius:19px!important;
      padding:17px!important;border:1px solid #e9eef7!important;
    }
    .entry-form label { color:var(--navy);font-weight:700; }
    .entry-form input,.entry-form select,.entry-form textarea,
    .search-input {
      border:1px solid #dce5f2!important;border-radius:12px!important;
      background:#f9fbff!important;padding:13px!important;
    }
    .save-btn {
      background:linear-gradient(120deg,#1c3970,#3977d5)!important;
      color:white!important;border:0!important;border-radius:14px!important;
      padding:14px!important;font-weight:800;
    }
    .filter-row button.selected {
      background:var(--navy)!important;color:white!important;
    }
    .more-list button {
      background:white!important;border-radius:15px!important;
      margin-bottom:10px;border:1px solid #e9eef7!important;
    }

    @media(max-width:390px) {
      .action-grid { gap:7px; }
      .action-btn { font-size:10px;padding:10px 3px!important; }
      .action-icon { width:43px;height:43px; }
      .balance-card h1 { font-size:25px!important; }
    }
  `;
  document.head.appendChild(style);
}

/* সাধারণ পেজ কাঠামো */
function render(title, content, back = false, nav = true) {
  currentPage = title;
  const app = $('app');
  if (!app) return;

  app.innerHTML = `
    <header class="topbar">
      <button class="icon-btn" id="headerBack">${back ? '‹' : '☰'}</button>
      <div class="brand">
        <strong>${esc(title === 'হোম' ? 'পারিবারিক খরচ ব্যবস্থাপক' : title)}</strong>
        <small>${title === 'হোম' ? 'পরিবারের আয়-ব্যয়ের সম্পূর্ণ হিসাব' : 'পারিবারিক হিসাব ব্যবস্থাপনা'}</small>
      </div>
      <span style="font-size:21px">🔔</span>
    </header>
    <main class="container" id="pageContent">${content}</main>
    ${nav ? `
      <nav class="bottom-nav">
        <button data-nav="home" class="${title==='হোম'?'active':''}">⌂<small>হোম</small></button>
        <button data-nav="transactions" class="${title==='লেনদেন'?'active':''}">⇄<small>লেনদেন</small></button>
        <button data-nav="reports">▥<small>রিপোর্ট</small></button>
        <button data-nav="budget">◎<small>বাজেট</small></button>
        <button data-nav="more" class="${title==='আরও'?'active':''}">☷<small>আরও</small></button>
      </nav>` : ''}
  `;

  $('headerBack')?.addEventListener('click', () => back ? homePage() : morePage());
  document.querySelectorAll('[data-nav]').forEach(b =>
    b.addEventListener('click', () => openPage(b.dataset.nav))
  );
}

function emptyState(title, description='') {
  return `<div class="empty-state"><div>📋</div><strong>${esc(title)}</strong><small>${esc(description)}</small></div>`;
}
function section(title, content, action='') {
  return `<section class="section"><div class="section-heading"><h3>${esc(title)}</h3>${action}</div>${content}</section>`;
}
function actionButton(icon,label,color,action) {
  return `<button class="action-btn" data-action="${action}"><span class="action-icon ${color}">${icon}</span>${esc(label)}</button>`;
}

/* হোম ড্যাশবোর্ড */
async function homePage() {
  const total = await first(
    'SELECT COALESCE(SUM(current_balance_paise),0) AS total FROM accounts WHERE is_active=1'
  );
  const month = today().slice(0,7);
  const income = await first(
    `SELECT COALESCE(SUM(amount_paise),0) AS total FROM transactions
     WHERE transaction_type='income' AND is_deleted=0 AND substr(transaction_date,1,7)=?`,
    [month]
  );
  const expense = await first(
    `SELECT COALESCE(SUM(amount_paise),0) AS total FROM transactions
     WHERE transaction_type='expense' AND is_deleted=0 AND substr(transaction_date,1,7)=?`,
    [month]
  );
  const accounts = await activeAccounts();
  const recent = await rows(
    `SELECT t.*,a.name AS account_name,c.name AS category_name
     FROM transactions t LEFT JOIN accounts a ON a.id=t.account_id
     LEFT JOIN categories c ON c.id=t.category_id
     WHERE t.is_deleted=0 ORDER BY t.transaction_date DESC,t.id DESC LIMIT 5`
  );

  const accountIcons = {cash:'💵',bank:'🏦',upi:'📱',other:'👛'};
  const accountColors = {cash:'#e4f8ee',bank:'#e8f0ff',upi:'#f0eaff',other:'#fff1df'};

  const accountHTML = accounts.map(a => `
    <div class="account-tile">
      <div class="tile-icon" style="background:${accountColors[a.account_type] || '#eaf1ff'}">
        ${accountIcons[a.account_type] || '👛'}
      </div>
      <strong>${esc(a.name)}</strong>
      <b>${money(a.current_balance_paise)}</b>
      <small>${accountType(a.account_type)}</small>
    </div>
  `).join('');

  render('হোম', `
    <div class="welcome">
      <div><small>আপনার পরিবারের হিসাব</small><h2>স্বাগতম 👋</h2></div>
      <div class="avatar">👨‍👩‍👧</div>
    </div>

    <section class="balance-card">
      <span>পরিবারের মোট ব্যালেন্স</span>
      <h1>${money(total?.total)}</h1>
      <div class="balance-footer">
        <span>সক্রিয় অ্যাকাউন্টের মোট টাকা</span>
        <span>${accounts.length} টি অ্যাকাউন্ট</span>
      </div>
    </section>

    ${section('আমার অ্যাকাউন্ট', `
      <div class="summary-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
        ${accountHTML || emptyState('কোনো অ্যাকাউন্ট নেই')}
      </div>
    `, '<button class="text-action" data-action="accounts">সব দেখুন ›</button>')}

    <div class="summary-grid">
      <div class="summary-card income">
        <span>🟢 এই মাসের আয়</span>
        <h2>${money(income?.total)}</h2><small>চলতি মাস</small>
      </div>
      <div class="summary-card expense">
        <span>🔴 এই মাসের ব্যয়</span>
        <h2>${money(expense?.total)}</h2><small>চলতি মাস</small>
      </div>
    </div>

    ${section('দ্রুত কাজ', `
      <div class="action-grid">
        ${actionButton('💰','আয় যোগ','green','income')}
        ${actionButton('🛍️','ব্যয় যোগ','orange','expense')}
        ${actionButton('🏦','অ্যাকাউন্ট','blue','accounts')}
        ${actionButton('📊','লেনদেন','purple','transactions')}
      </div>
    `)}

    ${section('সাম্প্রতিক লেনদেন',
      recent.length ? `<div class="transaction-list">${recent.map(transactionCard).join('')}</div>` : emptyState('এখনও কোনো লেনদেন নেই'),
      '<button class="text-action" data-action="transactions">সব দেখুন ›</button>'
    )}
  `);
  bindActions();
}

/* লেনদেন কার্ড */
function transactionCard(t) {
  const inc = t.transaction_type === 'income';
  return `
    <article class="transaction-card">
      <div class="transaction-card-main">
        <div class="transaction-card-icon ${inc?'income':'expense'}">${inc?'＋':'−'}</div>
        <div class="transaction-card-info">
          <strong>${esc(t.title || t.category_name || (inc?'আয়':'ব্যয়'))}</strong>
          <small>${esc(t.category_name || 'অন্যান্য')} · ${dateText(t.transaction_date)}</small>
          <small>${esc(t.account_name || '')}</small>
        </div>
        <strong class="transaction-amount ${inc?'income':'expense'}">${inc?'+':'−'}${money(t.amount_paise)}</strong>
      </div>
      ${t.note ? `<p class="transaction-note">${esc(t.note)}</p>` : ''}
      <div class="transaction-actions">
        <button data-edit="${t.id}">সম্পাদনা</button>
        <button class="danger-action" data-delete="${t.id}">মুছুন</button>
      </div>
    </article>`;
}

function bindActions() {
  document.querySelectorAll('[data-action]').forEach(b =>
    b.addEventListener('click', () => openPage(b.dataset.action))
  );
  document.querySelectorAll('[data-edit]').forEach(b =>
    b.addEventListener('click', () => editTransaction(Number(b.dataset.edit)))
  );
  document.querySelectorAll('[data-delete]').forEach(b =>
    b.addEventListener('click', () => deleteTransaction(Number(b.dataset.delete)))
  );
}

/* আয় ও ব্যয় */
async function openEntry(type, transaction=null) {
  entryType = type;
  editingTransactionId = transaction?.id || null;
  const accounts = await activeAccounts();
  const categories = await rows(
    'SELECT * FROM categories WHERE category_type=? AND is_active=1 ORDER BY name',[type]
  );

  if (!accounts.length) {
    alert('প্রথমে একটি সক্রিয় অ্যাকাউন্ট তৈরি করুন।');
    return accountsPage();
  }

  render(transaction?'লেনদেন সম্পাদনা':type==='income'?'আয় এন্ট্রি':'ব্যয় এন্ট্রি', `
    <form class="entry-form" id="entryForm">
      <div class="filter-row">
        <button type="button" class="${type==='income'?'selected':''}" data-type="income">আয়</button>
        <button type="button" class="${type==='expense'?'selected':''}" data-type="expense">ব্যয়</button>
      </div>
      <label>পরিমাণ (₹)</label>
      <input id="amount" type="number" min="0.01" step="0.01" placeholder="যেমন 1250.00" required
        value="${transaction?(Number(transaction.amount_paise)/100).toFixed(2):''}">
      <label>${type==='income'?'আয়ের খাত':'ব্যয়ের খাত'}</label>
      <select id="category"><option value="">খাত নির্বাচন করুন</option>
        ${categories.map(c=>`<option value="${c.id}" ${Number(transaction?.category_id)===Number(c.id)?'selected':''}>${esc(c.icon||'')} ${esc(c.name)}</option>`).join('')}
      </select>
      <label>অ্যাকাউন্ট</label>
      <select id="account" required>
        ${accounts.map(a=>`<option value="${a.id}" ${Number(transaction?.account_id)===Number(a.id)?'selected':''}>${esc(a.name)} (${money(a.current_balance_paise)})</option>`).join('')}
      </select>
      <label>বিবরণের নাম</label>
      <input id="title" placeholder="যেমন: মাসিক বাজার" value="${esc(transaction?.title||'')}">
      <label>তারিখ</label>
      <input id="date" type="date" value="${transaction?.transaction_date||today()}" required>
      <label>নোট (ঐচ্ছিক)</label>
      <textarea id="note" rows="3" placeholder="কোনো অতিরিক্ত তথ্য">${esc(transaction?.note||'')}</textarea>
      <button class="save-btn" type="submit">সংরক্ষণ করুন</button>
      <button class="text-action" type="button" id="cancelEntry">বাতিল</button>
    </form>
  `,true);

  document.querySelectorAll('[data-type]').forEach(b =>
    b.addEventListener('click',()=>openEntry(b.dataset.type))
  );
  $('cancelEntry')?.addEventListener('click',homePage);
  $('entryForm')?.addEventListener('submit',saveEntry);
}

async function saveEntry(event) {
  event.preventDefault();
  const amount = toPaise($('amount').value);
  const accountId = Number($('account').value);
  const categoryId = $('category').value ? Number($('category').value) : null;
  const title = $('title').value.trim();
  const note = $('note').value.trim();
  const date = $('date').value || today();

  if (amount===null || amount<=0) return alert('সঠিক পরিমাণ লিখুন।');
  const account = await first('SELECT * FROM accounts WHERE id=? AND is_active=1',[accountId]);
  if (!account) return alert('সক্রিয় অ্যাকাউন্ট নির্বাচন করুন।');

  try {
    if (editingTransactionId) {
      const old = await first('SELECT * FROM transactions WHERE id=? AND is_deleted=0',[editingTransactionId]);
      if (!old) throw new Error('পুরোনো লেনদেন পাওয়া যায়নি।');
      const oldEffect = old.transaction_type==='income'?Number(old.amount_paise):-Number(old.amount_paise);
      const newEffect = entryType==='income'?amount:-amount;
      await changeBalance(old.account_id,-oldEffect);
      await changeBalance(accountId,newEffect);
      await run(`UPDATE transactions SET transaction_type=?,amount_paise=?,account_id=?,category_id=?,title=?,note=?,transaction_date=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`,
        [entryType,amount,accountId,categoryId,title,note,date,editingTransactionId]);
    } else {
      await run(`INSERT INTO transactions(transaction_type,amount_paise,account_id,category_id,title,note,transaction_date) VALUES(?,?,?,?,?,?,?)`,
        [entryType,amount,accountId,categoryId,title,note,date]);
      await changeBalance(accountId,entryType==='income'?amount:-amount);
    }
    editingTransactionId=null;
    alert('সফলভাবে সংরক্ষণ হয়েছে।');
    await homePage();
  } catch(error) {
    console.error(error);
    alert('সংরক্ষণ করা যায়নি: '+error.message);
  }
}

async function editTransaction(id) {
  const t = await first('SELECT * FROM transactions WHERE id=? AND is_deleted=0',[id]);
  if (!t) return alert('লেনদেন পাওয়া যায়নি।');
  await openEntry(t.transaction_type,t);
}

/* সব লেনদেন */
async function transactionsPage() {
  const all = await rows(`SELECT t.*,a.name AS account_name,c.name AS category_name
    FROM transactions t LEFT JOIN accounts a ON a.id=t.account_id
    LEFT JOIN categories c ON c.id=t.category_id
    WHERE t.is_deleted=0 ORDER BY t.transaction_date DESC,t.id DESC`);
  const filtered = transactionFilter==='all'?all:all.filter(t=>t.transaction_type===transactionFilter);

  render('লেনদেন',`
    <div class="filter-row">
      <button data-filter="all" class="${transactionFilter==='all'?'selected':''}">সব</button>
      <button data-filter="income" class="${transactionFilter==='income'?'selected':''}">আয়</button>
      <button data-filter="expense" class="${transactionFilter==='expense'?'selected':''}">ব্যয়</button>
    </div>
    <input class="search-input" id="transactionSearch" placeholder="লেনদেন খুঁজুন...">
    <div class="page-actions">
      <button class="text-action" data-add="income">＋ আয় যোগ</button>
      <button class="text-action" data-add="expense">＋ ব্যয় যোগ</button>
    </div>
    <div class="transaction-list" id="transactionList">${filtered.map(transactionCard).join('')||emptyState('কোনো লেনদেন নেই')}</div>
  `);

  document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{transactionFilter=b.dataset.filter;transactionsPage();}));
  document.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>openEntry(b.dataset.add)));
  bindActions();
  $('transactionSearch')?.addEventListener('input',e=>{
    const v=e.target.value.toLowerCase();
    document.querySelectorAll('#transactionList .transaction-card').forEach(c=>c.style.display=c.textContent.toLowerCase().includes(v)?'':'none');
  });
}

/* রিসাইকেল বিন */
async function deleteTransaction(id) {
  const t=await first('SELECT * FROM transactions WHERE id=? AND is_deleted=0',[id]);
  if(!t || !confirm('এই লেনদেন রিসাইকেল বিনে পাঠাবেন?')) return;
  try {
    await run("INSERT INTO recycle_bin(original_table,original_id,record_data) VALUES('transactions',?,?)",[id,JSON.stringify(t)]);
    await run('UPDATE transactions SET is_deleted=1 WHERE id=?',[id]);
    await changeBalance(t.account_id,t.transaction_type==='income'?-Number(t.amount_paise):Number(t.amount_paise));
    alert('রিসাইকেল বিনে পাঠানো হয়েছে।');
    await transactionsPage();
  } catch(e) { alert('মুছতে সমস্যা: '+e.message); }
}

async function recycleBinPage() {
  const deleted=await rows("SELECT * FROM recycle_bin WHERE original_table='transactions' ORDER BY deleted_at DESC,id DESC");
  render('রিসাইকেল বিন',deleted.length?deleted.map(item=>{
    let r={};try{r=JSON.parse(item.record_data);}catch{}
    return `<article class="transaction-card"><div class="transaction-card-main">
      <div class="transaction-card-icon expense">♲</div>
      <div class="transaction-card-info"><strong>${esc(r.title||'লেনদেন')}</strong><small>${dateText(r.transaction_date)}</small></div>
      <strong>${money(r.amount_paise)}</strong></div>
      <div class="transaction-actions"><button data-restore="${item.id}">ফিরিয়ে আনুন</button><button class="danger-action" data-permanent="${item.id}">স্থায়ীভাবে মুছুন</button></div></article>`;
  }).join(''):emptyState('রিসাইকেল বিন খালি'),true);

  document.querySelectorAll('[data-restore]').forEach(b=>b.addEventListener('click',()=>restoreTransaction(Number(b.dataset.restore))));
  document.querySelectorAll('[data-permanent]').forEach(b=>b.addEventListener('click',()=>permanentlyDelete(Number(b.dataset.permanent))));
}
async function restoreTransaction(id) {
  const item=await first('SELECT * FROM recycle_bin WHERE id=?',[id]);
  if(!item)return;
  try {
    const r=JSON.parse(item.record_data);
    await run('UPDATE transactions SET is_deleted=0 WHERE id=?',[item.original_id]);
    await changeBalance(r.account_id,r.transaction_type==='income'?Number(r.amount_paise):-Number(r.amount_paise));
    await run('DELETE FROM recycle_bin WHERE id=?',[id]);
    alert('লেনদেন ফিরিয়ে আনা হয়েছে।');await recycleBinPage();
  } catch(e){alert('Restore করা যায়নি: '+e.message);}
}
async function permanentlyDelete(id) {
  if(!confirm('এই লেনদেন স্থায়ীভাবে মুছে ফেলবেন?'))return;
  const item=await first('SELECT * FROM recycle_bin WHERE id=?',[id]);
  if(!item)return;
  await run('DELETE FROM transactions WHERE id=?',[item.original_id]);
  await run('DELETE FROM recycle_bin WHERE id=?',[id]);
  alert('স্থায়ীভাবে মুছে ফেলা হয়েছে।');await recycleBinPage();
}

/* অ্যাকাউন্ট */
async function accountsPage() {
  const accounts=await rows('SELECT * FROM accounts ORDER BY is_active DESC,id DESC');
  const total=await first('SELECT COALESCE(SUM(current_balance_paise),0) AS total FROM accounts WHERE is_active=1');

  render('অ্যাকাউন্ট',`
    <section class="balance-card"><span>সক্রিয় অ্যাকাউন্টের মোট ব্যালেন্স</span><h1>${money(total?.total)}</h1><div class="balance-footer">মোট ${accounts.filter(a=>Number(a.is_active)).length} টি সক্রিয় অ্যাকাউন্ট</div></section>
    <section class="section"><div class="section-heading"><h3>আমার অ্যাকাউন্ট</h3><button class="text-action" id="newAccount">＋ নতুন যোগ</button></div>
    <div class="transaction-list">${accounts.map(a=>`
      <article class="transaction-card"><div class="transaction-card-main">
        <div class="transaction-card-icon income">🏦</div>
        <div class="transaction-card-info"><strong>${esc(a.name)}</strong><small>${accountType(a.account_type)} · ${Number(a.is_active)?'সক্রিয়':'নিষ্ক্রিয়'}</small></div>
        <strong>${money(a.current_balance_paise)}</strong></div>
      <div class="transaction-actions"><button data-account-edit="${a.id}">সম্পাদনা</button>
      <button data-account-toggle="${a.id}" data-status="${a.is_active}">${Number(a.is_active)?'নিষ্ক্রিয় করুন':'সক্রিয় করুন'}</button></div></article>`).join('')||emptyState('কোনো অ্যাকাউন্ট নেই')}</div></section>
    <p class="helper-text">অ্যাকাউন্ট নিষ্ক্রিয় করলে পুরোনো হিসাব অক্ষত থাকবে।</p>
  `,true);

  $('newAccount')?.addEventListener('click',()=>accountForm());
  document.querySelectorAll('[data-account-edit]').forEach(b=>b.addEventListener('click',()=>editAccount(Number(b.dataset.accountEdit))));
  document.querySelectorAll('[data-account-toggle]').forEach(b=>b.addEventListener('click',()=>toggleAccount(Number(b.dataset.accountToggle),Number(b.dataset.status))));
}
async function accountForm(account=null) {
  editingAccountId=account?.id||null;
  render(account?'অ্যাকাউন্ট সম্পাদনা':'নতুন অ্যাকাউন্ট',`
    <form class="entry-form" id="accountForm">
      <label>অ্যাকাউন্টের নাম</label><input id="accountName" maxlength="60" required value="${esc(account?.name||'')}" placeholder="যেমন: নগদ, SBI ব্যাংক">
      <label>অ্যাকাউন্টের ধরন</label><select id="accountType">
        <option value="cash" ${account?.account_type==='cash'?'selected':''}>নগদ</option>
        <option value="bank" ${account?.account_type==='bank'?'selected':''}>ব্যাংক</option>
        <option value="upi" ${account?.account_type==='upi'?'selected':''}>UPI</option>
        <option value="other" ${account?.account_type==='other'?'selected':''}>অন্যান্য</option>
      </select>
      ${account?`<label>বর্তমান ব্যালেন্স</label><input value="${money(account.current_balance_paise)}" disabled>`:`<label>প্রাথমিক ব্যালেন্স (₹)</label><input id="openingBalance" type="number" min="0" step="0.01" value="0.00" required>`}
      <button class="save-btn" type="submit">সংরক্ষণ</button><button class="text-action" type="button" id="cancelAccount">বাতিল</button>
    </form>`,true);
  $('cancelAccount')?.addEventListener('click',accountsPage);
  $('accountForm')?.addEventListener('submit',saveAccount);
}
async function saveAccount(e) {
  e.preventDefault();
  const name=$('accountName').value.trim(),type=$('accountType').value;
  if(!name)return alert('অ্যাকাউন্টের নাম লিখুন।');
  const dup=await first('SELECT id FROM accounts WHERE lower(name)=lower(?) AND id<>?',[name,editingAccountId||0]);
  if(dup)return alert('এই নামে অ্যাকাউন্ট আগে থেকেই আছে।');
  try {
    if(editingAccountId) {
      await run('UPDATE accounts SET name=?,account_type=? WHERE id=?',[name,type,editingAccountId]);
      alert('অ্যাকাউন্ট আপডেট হয়েছে।');
    } else {
      const opening=toPaise($('openingBalance').value);
      if(opening===null)return alert('সঠিক প্রাথমিক ব্যালেন্স লিখুন।');
      await run('INSERT INTO accounts(name,account_type,opening_balance_paise,current_balance_paise,is_active) VALUES(?,?,?,?,1)',[name,type,opening,opening]);
      alert('নতুন অ্যাকাউন্ট তৈরি হয়েছে।');
    }
    editingAccountId=null;await accountsPage();
  } catch(e){alert('অ্যাকাউন্ট সংরক্ষণ করা যায়নি: '+e.message);}
}
async function editAccount(id) {
  const a=await first('SELECT * FROM accounts WHERE id=?',[id]);
  if(a)await accountForm(a);
}
async function toggleAccount(id,status) {
  const next=Number(status)?0:1;
  if(!next) {
    const c=await first('SELECT COUNT(*) AS total FROM accounts WHERE is_active=1');
    if(Number(c?.total||0)<=1)return alert('অন্তত একটি অ্যাকাউন্ট সক্রিয় রাখতে হবে।');
  }
  if(!confirm(next?'অ্যাকাউন্টটি আবার সক্রিয় করবেন?':'অ্যাকাউন্টটি নিষ্ক্রিয় করবেন?'))return;
  await run('UPDATE accounts SET is_active=? WHERE id=?',[next,id]);
  await accountsPage();
}

/* আরও */
function morePage() {
  render('আরও',`
    <div class="welcome"><div><small>আপনার পরিবারের হিসাব</small><h2>সেটিংস ও অন্যান্য</h2></div><div class="avatar">👨‍👩‍👧</div></div>
    <div class="more-list">
      <button data-more="accounts">🏦 <span>অ্যাকাউন্ট ম্যানেজমেন্ট</span><b>›</b></button>
      <button data-more="recycle">♻️ <span>রিসাইকেল বিন</span><b>›</b></button>
      <button data-more="categories">🗂️ <span>লেনদেনের খাত</span><b>›</b></button>
      <button data-more="settings">⚙️ <span>অ্যাপ সেটিংস</span><b>›</b></button>
      <button data-more="about">ⓘ <span>অ্যাপ সম্পর্কে</span><b>›</b></button>
    </div>`);
  document.querySelectorAll('[data-more]').forEach(b=>{
    b.addEventListener('click',()=>{
      const p=b.dataset.more;
      if(p==='accounts')accountsPage();
      else if(p==='recycle')recycleBinPage();
      else if(p==='about')aboutPage();
      else alert('এই বিভাগটি পরবর্তী ধাপে তৈরি করা হবে।');
    });
  });
}
function aboutPage() {
  render('অ্যাপ সম্পর্কে',`
    <section class="entry-form"><h2>পারিবারিক খরচ ব্যবস্থাপক</h2>
    <p>পরিবারের আয়, ব্যয় ও অ্যাকাউন্টের হিসাব রাখার জন্য তৈরি একটি অফলাইন অ্যাপ।</p>
    <p>দৈনন্দিন হিসাবের জন্য ইন্টারনেট প্রয়োজন নেই।</p><hr>
    <h3>ডেভেলপার</h3><p>নাম, ঠিকানা ও ফোন নম্বর পরে যুক্ত করা হবে।</p></section>`,true);
}

/* নেভিগেশন */
function openPage(page) {
  if(page==='home')homePage();
  else if(page==='transactions')transactionsPage();
  else if(page==='more')morePage();
  else if(page==='accounts')accountsPage();
  else if(page==='recycle')recycleBinPage();
  else if(page==='income')openEntry('income');
  else if(page==='expense')openEntry('expense');
  else if(page==='reports'||page==='budget')alert('এই বিভাগটি পরবর্তী ধাপে তৈরি করা হবে।');
}

/* অ্যাপ চালু */
async function startApp() {
  try {
    installPremiumTheme();
    await initializeDatabase();
    db=getDatabase();
    await homePage();
    console.log('✓ অফলাইন ডেটাবেস চালু');
  } catch(error) {
    console.error('App start error:',error);
    const app=$('app');
    if(app)app.innerHTML=`<div class="container"><section class="entry-form"><h2>অ্যাপ চালু করা যায়নি</h2><p>${esc(error.message)}</p><button class="save-btn" onclick="location.reload()">আবার চেষ্টা করুন</button></section></div>`;
  }
}
startApp();
