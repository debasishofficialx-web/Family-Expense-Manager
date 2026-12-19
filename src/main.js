import './style.css';
import { initializeDatabase, getDatabase } from './database.js';
import { renderBackupPage } from './backup.js';
import { budgetPage, budgetHistoryPage } from './budget.js';
import { App } from '@capacitor/app';
import incomeWalletIcon from './assets/icons/01_income_wallet.png';
import expenseWalletIcon from './assets/icons/02_expense_wallet.png';
import transferIcon from './assets/icons/03_fund_transfer.png';
import shoppingBasketIcon from './assets/icons/04_shopping_basket.png';
import debtHandshakeIcon from './assets/icons/05_debt_handshake.png';
import budgetPieIcon from './assets/icons/06_budget_pie_chart.png';
import reportsChartIcon from './assets/icons/07_reports_bar_chart.png';
import calendarIcon from './assets/icons/08_calendar.png';
import cashIcon from './assets/icons/09_cash.png';
import bankIcon from './assets/icons/10_bank.png';
import familyLogoIcon from './assets/icons/12_family_logo.png';
import familyAvatarIcon from './assets/icons/13_family_avatar.png';
import balanceWalletIcon from './assets/icons/14_balance_wallet.png';
import monthIncomeIcon from './assets/icons/15_month_income.png';
import monthExpenseIcon from './assets/icons/16_month_expense.png';
import monthSavingsIcon from './assets/icons/17_month_savings.png';
import recentClipboardIcon from './assets/icons/18_recent_clipboard.png';
import backupCloudIcon from './assets/icons/19_backup_cloud.png';
import familyMembersIcon from './assets/icons/20_family_members.png';

let db;
let currentPage = 'home';
let entryType = 'expense';
let editingTransactionId = null;
let editingAccountId = null;
let editingTransferId = null;
let transactionFilter = 'all';
let balanceVisible = true;
let transactionSearchQuery = '';
let transactionDateFrom = '';
let transactionDateTo = '';
let transactionDatePreset = 'month';
let transactionCategoryId = '';
let transactionAccountId = '';
let transactionMemberId = '';
let transactionAmountMin = '';
let transactionAmountMax = '';
let homeFilterOpen = false;
let navigationStack = ['home'];
let activeRoute = 'home';
let restoringNavigation = false;
let backHandlerReady = false;
let marketBackAction = null;
let calendarViewMonth = '';
let calendarSelectedDate = '';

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

const todayEnglish = () => {
  const d = new Date();
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric'
  }).format(d);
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

// Use this ONLY after db.beginTransaction(). The third argument false is
// essential: SQLite plugin run() is transactional by default and would try
// to open a nested transaction inside the manually managed market transaction.
async function marketRunInTransaction(sql, params = []) {
  return db.run(sql, params, false);
}

async function changeBalance(accountId, amount) {
  if (!accountId || !amount) return;
  await run(
    'UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=?',
    [amount, accountId]
  );
}

function accountType(type) {
  return ({cash:'নগদ',bank:'ব্যাঙ্ক',upi:'পুরোনো UPI',other:'পুরোনো অ্যাকাউন্ট'})[type] || 'পুরোনো অ্যাকাউন্ট';
}

async function activeAccounts() {
  return rows('SELECT * FROM accounts WHERE is_active=1 ORDER BY id');
}

/* অনুমোদিত Navy + White Premium Design */
function installPremiumTheme() {
  if ($('premiumTheme')) return;

  const style = document.createElement('style');
  style.id = 'premiumTheme';
  style.textContent = `
    :root {
      --navy:#102b5c;
      --navy2:#1d477f;
      --blue:#1769d2;
      --green:#159b65;
      --red:#dc5865;
      --orange:#ee8b2c;
      --purple:#8055d7;
      --bg:#f4f7fd;
      --ink:#172b4d;
      --muted:#77849a;
    }

    * { box-sizing:border-box; }

    body {
      background:var(--bg)!important;
      color:var(--ink);
    }

    #app {
      min-height:100dvh;
      background:var(--bg);
    }

    .topbar {
      background:linear-gradient(125deg,#102754,#214a83)!important;
      color:#fff!important;
      min-height:76px;
      padding:12px 15px!important;
      display:flex;
      align-items:center;
      gap:12px;
      box-shadow:0 5px 18px #10275422;
    }

    .topbar .brand {
      color:#fff!important;
      flex:1;
      min-width:0;
    }

    .topbar .brand strong {
      font-size:17px;
      font-weight:850;
    }

    .topbar .brand small {
      color:#d9e6ff!important;
      display:block;
      margin-top:3px;
    }

    .topbar .icon-btn {
      color:#fff!important;
      border:1px solid #ffffff35!important;
      background:#ffffff16!important;
      border-radius:13px!important;
      width:43px;
      height:43px;
      font-size:25px;
      flex:none;
    }

    .container {
      padding:13px 13px calc(105px + env(safe-area-inset-bottom))!important;
      max-width:720px;
      margin:auto;
    }

    .welcome {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
      background:#fff;
      border-radius:19px;
      padding:13px;
      margin-bottom:12px;
      box-shadow:0 4px 16px #203f780c;
    }

    .welcome small {
      color:var(--muted);
      font-size:12px;
    }

    .welcome h2 {
      color:var(--navy);
      font-size:20px;
      margin:4px 0 0;
      font-weight:850;
    }

    .avatar {
      width:49px;
      height:49px;
      border-radius:16px;
      display:grid;
      place-items:center;
      font-size:27px;
      background:#eaf1ff;
      flex:none;
    }

    .date-chip {
      color:#174b9b;
      background:#edf3ff;
      border-radius:30px;
      padding:8px 10px;
      font-size:11px;
      font-weight:750;
      white-space:nowrap;
    }

    .balance-card {
      background:linear-gradient(125deg,#102957 0%,#17447f 65%,#075fd0 100%)!important;
      color:#fff!important;
      border:0!important;
      border-radius:23px!important;
      padding:19px 20px!important;
      margin:0 0 14px!important;
      box-shadow:0 10px 23px #142b5930!important;
      position:relative;
      overflow:hidden;
    }

    .balance-card:after {
      content:"";
      position:absolute;
      width:175px;
      height:175px;
      border:24px solid #ffffff0c;
      border-radius:50%;
      right:-65px;
      top:-85px;
      pointer-events:none;
    }

    .balance-top {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
    }

    .balance-card span {
      color:#e0eaff!important;
      font-size:13px;
      font-weight:650;
    }

    .balance-card h1 {
      color:#fff!important;
      font-size:31px!important;
      font-weight:900;
      margin:8px 0 12px!important;
      letter-spacing:.1px;
      overflow-wrap:anywhere;
    }

    .balance-eye {
      border:1px solid #ffffff50;
      background:#ffffff18;
      color:#fff;
      width:39px;
      height:39px;
      border-radius:50%;
      font-size:18px;
      z-index:1;
    }

    .balance-footer {
      display:flex;
      justify-content:space-between;
      gap:8px;
      color:#dce8ff!important;
      font-size:11px;
      border-top:1px solid #ffffff30;
      padding-top:10px;
    }

    .section {
      margin:16px 0!important;
    }

    .section-heading {
      display:flex;
      align-items:center;
      justify-content:space-between;
      margin-bottom:10px!important;
    }

    .section-heading h3 {
      color:var(--navy)!important;
      font-size:16px!important;
      font-weight:850;
      margin:0!important;
    }

    .text-action {
      color:var(--blue)!important;
      font-weight:750;
      background:transparent;
      border:0;
    }

    .account-grid {
      display:grid;
      grid-template-columns:repeat(3,minmax(0,1fr));
      gap:9px;
    }

    .account-tile {
      background:#fff;
      border-radius:17px;
      padding:11px 8px;
      border:1px solid #e9eef7;
      box-shadow:0 4px 14px #142b5909;
      min-width:0;
      text-align:center;
    }

    .account-tile .tile-icon {
      width:39px;
      height:39px;
      border-radius:13px;
      display:grid;
      place-items:center;
      font-size:22px;
      margin:0 auto 7px;
    }

    .account-tile strong {
      display:block;
      color:var(--navy);
      font-size:12px;
    }

    .account-tile b {
      display:block;
      font-size:13px;
      margin:6px 0 3px;
      color:#203f78;
      overflow-wrap:anywhere;
    }

    .account-tile small {
      color:var(--muted);
      font-size:10px;
    }

    .summary-grid {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:10px;
      margin:12px 0 15px;
    }

    .summary-grid .summary-card { border:0; width:100%; text-align:left; font:inherit; cursor:pointer; }
    .summary-card {
      background:#fff!important;
      border:1px solid #e9eef7!important;
      border-radius:18px!important;
      padding:13px!important;
      min-width:0;
      box-shadow:0 4px 15px #142b5909;
    }

    .summary-card > span {
      color:#68758c;
      font-size:12px;
    }

    .summary-card h2 {
      color:var(--navy);
      font-size:17px!important;
      font-weight:850;
      margin:8px 0 4px;
      overflow-wrap:anywhere;
    }

    .summary-card small {
      color:var(--muted);
      font-size:10px;
    }

    .summary-card.income {
      background:linear-gradient(135deg,#e9fbf1,#dff8eb)!important;
      border-color:#d8f3e4!important;
    }

    .summary-card.income h2 {
      color:#087a4e!important;
    }

    .summary-card.expense {
      background:linear-gradient(135deg,#fff0f1,#ffe6e9)!important;
      border-color:#f9dfe3!important;
    }

    .summary-card.expense h2 {
      color:#bd3949!important;
    }

    .action-grid {
      display:grid;
      grid-template-columns:repeat(4,minmax(0,1fr));
      gap:9px;
    }

    .action-btn {
      background:#fff!important;
      border:1px solid #eaf0f8!important;
      border-radius:17px!important;
      padding:11px 4px!important;
      display:flex;
      flex-direction:column;
      align-items:center;
      justify-content:center;
      gap:7px;
      color:#243653!important;
      font-size:11px;
      font-weight:800;
      line-height:1.25;
      min-width:0;
      min-height:105px;
      box-shadow:0 4px 13px #142b5909;
    }

    .action-icon {
      width:47px;
      height:47px;
      border-radius:15px;
      display:grid;
      place-items:center;
      font-size:26px;
    }

    .action-icon.green { background:#e2f8ec!important; }
    .action-icon.orange { background:#fff0df!important; }
    .action-icon.blue { background:#e5efff!important; }
    .action-icon.purple { background:#f0eaff!important; }
    .action-icon.teal { background:#e2f7f5!important; }
    .action-icon.pink { background:#ffedf3!important; }

    .action-btn:active {
      transform:scale(.97);
    }

    .transaction-card {
      background:#fff!important;
      border:1px solid #eaf0f8!important;
      border-radius:16px!important;
      margin-bottom:9px!important;
      padding:12px!important;
      box-shadow:0 4px 13px #142b5908;
    }

    .transaction-card-main {
      display:flex;
      align-items:center;
      gap:10px;
      min-width:0;
    }

    .transaction-card-icon {
      width:40px;
      height:40px;
      border-radius:13px;
      display:grid;
      place-items:center;
      font-size:21px;
      flex:none;
    }

    .transaction-card-icon.income {
      background:#e3f8ef;
      color:#159b6c;
    }

    .transaction-card-icon.expense {
      background:#fff0e8;
      color:#e47742;
    }

    .transaction-card-info {
      flex:1;
      min-width:0;
    }

    .transaction-card-info strong {
      display:block;
      font-size:13px;
    }

    .transaction-card-info small {
      display:block;
      color:var(--muted);
      font-size:10px;
      margin-top:3px;
    }

    .transaction-amount {
      font-size:12px;
      white-space:nowrap;
    }

    .transaction-amount.income {
      color:var(--green)!important;
    }

    .transaction-amount.expense {
      color:var(--red)!important;
    }

    .transaction-actions {
      display:flex;
      gap:8px;
      margin-top:9px;
      justify-content:flex-end;
    }

    .transaction-actions button {
      border:0;
      background:#edf3ff;
      color:#2459a4;
      border-radius:9px;
      padding:6px 10px;
      font-size:11px;
      font-weight:700;
    }

    .transaction-actions .danger-action {
      background:#fff0f1;
      color:#c43d4d;
    }

    .transaction-note {
      font-size:11px;
      color:var(--muted);
      margin:8px 0 0;
    }

    .bottom-nav {
      position:fixed!important;
      left:0;
      right:0;
      bottom:0;
      z-index:50;
      background:#fff!important;
      border-top:1px solid #e8edf5!important;
      box-shadow:0 -5px 20px #142b5910;
      padding:8px 5px calc(7px + env(safe-area-inset-bottom))!important;
      display:flex;
      justify-content:space-around;
    }

    .bottom-nav button {
      background:transparent!important;
      border:0!important;
      color:#8994a7!important;
      display:flex;
      flex-direction:column;
      align-items:center;
      gap:3px;
      font-size:22px;
      min-width:52px;
      padding:3px!important;
    }

    .bottom-nav button small {
      font-size:10px!important;
      font-weight:700;
    }

    .bottom-nav button.active {
      color:var(--blue)!important;
    }

    .entry-form,.empty-state {
      background:#fff!important;
      border-radius:19px!important;
      padding:16px!important;
      border:1px solid #e9eef7!important;
    }

    .entry-form label {
      color:var(--navy);
      font-weight:750;
      display:block;
      margin:12px 0 6px;
    }

    .entry-form input,
    .entry-form select,
    .entry-form textarea,
    .search-input {
      width:100%;
      border:1px solid #dce5f2!important;
      border-radius:12px!important;
      background:#f9fbff!important;
      padding:12px!important;
      color:var(--ink);
      margin-bottom:8px;
    }

    .save-btn {
      width:100%;
      background:linear-gradient(120deg,#1c3970,#3977d5)!important;
      color:#fff!important;
      border:0!important;
      border-radius:14px!important;
      padding:14px!important;
      font-weight:850;
      margin-top:12px;
    }

    /* Compact income/expense entry layout */
    #entryForm .entry-grid {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      column-gap:12px;
      row-gap:2px;
    }
    #entryForm .entry-field { min-width:0; }
    #entryForm .entry-field.full { grid-column:1 / -1; }
    #entryForm label { margin:8px 0 5px; }
    #entryForm input, #entryForm select, #entryForm textarea {
      min-width:0;
      min-height:46px;
      padding:10px 11px!important;
      margin-bottom:5px;
    }
    #entryForm textarea { min-height:76px; }
    #entryForm .save-btn { min-height:48px; padding:11px!important; margin-top:8px; }
    @media (max-width:360px) {
      #entryForm .entry-grid { column-gap:8px; }
      #entryForm input, #entryForm select { padding:9px 8px!important; }
    }

    .filter-row {
      display:flex;
      gap:8px;
      margin:10px 0 14px;
    }

    .filter-row button {
      border:1px solid #dce5f2;
      background:#fff;
      color:var(--navy);
      border-radius:10px;
      padding:8px 13px;
      font-weight:700;
    }

    .filter-row button.selected {
      background:var(--navy)!important;
      color:#fff!important;
    }

    .empty-state {
      text-align:center;
      padding:25px 15px!important;
      color:var(--muted);
    }

    .empty-state div {
      font-size:34px;
      margin-bottom:8px;
    }

    .empty-state strong {
      display:block;
      color:var(--ink);
    }

    .empty-state small {
      display:block;
      margin-top:5px;
    }

    .more-list button {
      width:100%;
      display:flex;
      align-items:center;
      gap:12px;
      background:#fff!important;
      border-radius:15px;
      margin-bottom:9px;
      border:1px solid #e9eef7!important;
      padding:14px!important;
      color:var(--ink);
      text-align:left;
      font-weight:700;
    }

    .more-list button b {
      margin-left:auto;
      color:var(--muted);
    }

    @media(max-width:390px) {
      .container {
        padding-left:10px!important;
        padding-right:10px!important;
      }

      .action-grid {
        gap:7px;
      }

      .action-btn {
        min-height:98px;
        font-size:10px;
        padding:9px 2px!important;
      }

      .action-icon {
        width:42px;
        height:42px;
        font-size:23px;
      }

      .balance-card h1 {
        font-size:26px!important;
      }

      .account-tile {
        padding:9px 5px;
      }

      .account-tile b {
        font-size:12px;
      }
    }

    /* Premium 3D dashboard + reliable single scroll region */
    #app {
      position:fixed!important;
      inset:0!important;
      width:100%!important;
      height:100vh!important;
      height:100dvh!important;
      min-height:0!important;
      display:flex!important;
      flex-direction:column!important;
      overflow:hidden!important;
      padding-top:env(safe-area-inset-top,0px)!important;
      padding-bottom:0!important;
    }
    .topbar { position:relative; flex:0 0 auto!important; }
    .container {
      flex:1 1 auto!important;
      min-height:0!important;
      height:auto!important;
      overflow-x:hidden!important;
      overflow-y:auto!important;
      -webkit-overflow-scrolling:touch;
      overscroll-behavior-y:contain;
      padding:13px 13px 22px!important;
      scrollbar-width:none;
    }
    .container::-webkit-scrollbar { display:none; }
    .bottom-nav {
      position:relative!important;
      left:auto!important; right:auto!important; bottom:auto!important;
      flex:0 0 auto!important;
      width:100%;
      padding:8px 5px calc(8px + env(safe-area-inset-bottom,0px))!important;
    }
    .premium-welcome {
      align-items:center;
      background:linear-gradient(120deg,#ffffff 0%,#eef5ff 62%,#dcecff 100%)!important;
      border:1px solid #d9e8ff;
      box-shadow:0 7px 18px #2758a51a!important;
    }
    .welcome-copy p { margin:4px 0 0; color:#687994; font-size:12px; }
    .welcome-meta { display:flex; align-items:center; gap:8px; }
    .premium-welcome .avatar {
      background:linear-gradient(145deg,#dff0ff,#f7e8ff);
      border:2px solid #fff;
      box-shadow:0 4px 12px #2457a533;
    }
    .home-search {
      display:flex; align-items:center; gap:8px;
      background:#fff; border:2px solid #3985ff; border-radius:17px;
      padding:5px 9px; margin:0 0 13px;
      box-shadow:0 4px 12px #1769d222;
    }
    .home-search .search-symbol { font-size:25px; color:#1769d2; line-height:1; }
    .home-search input {
      flex:1; min-width:0; border:0!important; outline:0;
      background:transparent!important; padding:8px 2px!important;
      margin:0!important; color:#172b4d; font-size:12px;
    }
    .home-search button {
      border:0; border-radius:11px; width:36px; height:36px;
      background:linear-gradient(145deg,#2379ed,#6844db);
      color:#fff; font-size:17px;
      box-shadow:0 4px 9px #2369c944;
    }
    .premium-balance {
      display:flex; align-items:center; gap:12px;
      background:linear-gradient(120deg,#06275f 0%,#0753ad 70%,#05a6e8 100%)!important;
      border:2px solid #a7dfff!important;
      box-shadow:0 8px 18px #0755a644, inset 0 1px #ffffff55!important;
    }
    .balance-visual {
      flex:0 0 62px; width:62px; height:62px; display:grid; place-items:center;
      border-radius:19px; font-size:36px;
      background:linear-gradient(145deg,#ffffff35,#ffffff0b);
      box-shadow:inset 0 2px 8px #ffffff55,0 5px 12px #001b4b55;
    }
    .balance-content { min-width:0; flex:1; }
    .premium-balance .balance-footer { border-top:1px solid #ffffff35; }
    .account-tile {
      position:relative; overflow:hidden;
      border:1px solid #ffffff!important;
      box-shadow:0 5px 13px #193c7020,inset 0 1px #ffffffcc!important;
    }
    .account-tile.cash { background:linear-gradient(145deg,#d7f8ff,#83dfff)!important; }
    .account-tile.bank { background:linear-gradient(145deg,#f0e4ff,#c6a7ff)!important; }
    .account-tile.other { background:linear-gradient(145deg,#dcffed,#9debc3)!important; }
    .account-tile .tile-icon {
      background:#ffffff88!important; border:1px solid #ffffffaa;
      box-shadow:0 3px 8px #163b7020;
    }
    .premium-summary { grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
    .premium-summary .summary-card {
      min-height:91px; padding:11px 9px!important;
      box-shadow:0 5px 13px #183c701b,inset 0 1px #ffffffcc!important;
    }
    .premium-summary .summary-card span { font-size:10px; font-weight:800; }
    .premium-summary .summary-card h2 { font-size:clamp(13px,3.6vw,18px)!important; }
    .summary-card.savings {
      background:linear-gradient(145deg,#dff4ff,#8bd9ff)!important;
      border-color:#b6eaff!important;
    }
    .summary-card.savings h2 { color:#07549c!important; }
    .action-btn {
      min-height:94px!important; border:1px solid #fff!important;
      box-shadow:0 6px 13px #173a7024,inset 0 1px 2px #ffffff!important;
      background:linear-gradient(145deg,#fff,#f7faff)!important;
    }
    .action-icon {
      width:49px!important; height:49px!important; border-radius:17px!important;
      font-size:29px!important; background:linear-gradient(145deg,#ffffff,#e8f0ff)!important;
      box-shadow:0 4px 9px #163d7028,inset 0 1px 2px #ffffff!important;
    }
    .action-icon.green { background:linear-gradient(145deg,#d8ffe7,#78e9aa)!important; }
    .action-icon.orange { background:linear-gradient(145deg,#fff0d7,#ffad62)!important; }
    .action-icon.blue { background:linear-gradient(145deg,#d9f2ff,#82c7ff)!important; }
    .action-icon.purple { background:linear-gradient(145deg,#f0ddff,#c28cff)!important; }
    .action-icon.teal { background:linear-gradient(145deg,#d7fff8,#78dfd0)!important; }
    .action-icon.pink { background:linear-gradient(145deg,#ffe1f0,#f69acb)!important; }
    .action-icon.yellow { background:linear-gradient(145deg,#fff4c9,#ffd36c)!important; }
    .action-icon.cyan { background:linear-gradient(145deg,#d9f8ff,#79dfff)!important; }
    .action-icon.violet { background:linear-gradient(145deg,#efe4ff,#b99aff)!important; }
    .recent-launch {
      width:100%; display:flex; align-items:center; gap:11px;
      margin:15px 0 10px; padding:12px;
      border:1px solid #fff; border-radius:20px;
      text-align:left; color:#102b5c;
      background:linear-gradient(110deg,#e9f3ff,#c9e2ff 65%,#a9d1ff);
      box-shadow:0 6px 15px #174c8b25,inset 0 1px #ffffff;
    }
    .recent-launch-icon {
      width:54px;height:54px;flex:none;display:grid;place-items:center;
      border-radius:17px;background:linear-gradient(145deg,#fff,#dce8ff);
      font-size:31px;box-shadow:0 4px 10px #174c8b22;
    }
    .recent-launch-copy { flex:1; min-width:0; display:flex; flex-direction:column; gap:3px; }
    .recent-launch-copy strong { font-size:16px; font-weight:900; }
    .recent-launch-copy small { color:#526783; font-size:11px; }
    .recent-launch-arrow {
      width:34px;height:34px;display:grid;place-items:center;border-radius:50%;
      background:linear-gradient(145deg,#2388ff,#0755c7);color:white;font-size:27px;
    }
    .home-recent-list { margin:0 0 12px; }
    .home-info-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:9px; margin:10px 0 5px; }
    .home-info-card {
      min-width:0; display:flex; align-items:center; gap:8px;
      padding:10px 8px; border:1px solid #fff; border-radius:17px;
      background:linear-gradient(145deg,#fff,#eaf3ff);
      box-shadow:0 5px 12px #173a701b; text-align:left; color:#172b4d;
    }
    .home-info-icon { width:39px;height:39px;flex:none;display:grid;place-items:center;border-radius:13px;font-size:23px;background:linear-gradient(145deg,#dff5ff,#a8dcff); }
    .family-icon { background:linear-gradient(145deg,#fff0d9,#ffd49a); }
    .home-info-card span:nth-child(2) { min-width:0; flex:1; display:flex; flex-direction:column; gap:3px; }
    .home-info-card strong { font-size:11px; }
    .home-info-card small { color:#687994; font-size:9px; }
    .home-info-card b { font-size:20px; color:#1769d2; }
    @media(max-width:380px) {
      .welcome-meta { gap:5px; }
      .date-chip { font-size:9px; padding:7px; }
      .premium-summary { gap:5px; }
      .premium-summary .summary-card { padding:9px 6px!important; }
      .premium-summary .summary-card span { font-size:9px; }
      .home-info-grid { gap:6px; }
    }


    /* FINAL HOME LAYOUT: fixed dashboard; only opened inner pages scroll */
    #app {
      position:fixed!important; inset:0!important;
      height:100dvh!important; min-height:0!important;
      display:flex!important; flex-direction:column!important;
      overflow:hidden!important; padding-top:env(safe-area-inset-top,0px)!important;
      padding-bottom:env(safe-area-inset-bottom,0px)!important;
    }
    .topbar { flex:0 0 auto!important; }
    #pageContent.page-scroll {
      flex:1 1 auto!important; min-height:0!important;
      overflow-x:hidden!important; overflow-y:auto!important;
      -webkit-overflow-scrolling:touch; overscroll-behavior:contain;
      padding-bottom:24px!important;
    }
    #pageContent.home-fixed {
      flex:1 1 auto!important; min-height:0!important; height:0!important;
      overflow:hidden!important; display:flex!important; flex-direction:column!important;
      justify-content:space-between!important; gap:clamp(3px,0.75vh,8px)!important;
      padding:clamp(5px,1vh,10px) 12px!important;
    }
    .bottom-nav { flex:0 0 auto!important; position:relative!important; }
    #pageContent.home-fixed .welcome { flex:0 0 auto; min-height:clamp(54px,9vh,82px); margin:0!important; padding:7px 10px!important; }
    #pageContent.home-fixed .welcome h2 { font-size:clamp(14px,3.8vw,20px)!important; }
    #pageContent.home-fixed .welcome p { margin:2px 0 0!important; font-size:clamp(9px,2.5vw,12px)!important; }
    #pageContent.home-fixed .avatar { width:clamp(36px,10vw,52px)!important; height:clamp(36px,10vw,52px)!important; }
    #pageContent.home-fixed .home-search { flex:0 0 auto; margin:0!important; min-height:38px; padding:3px 7px!important; }
    #pageContent.home-fixed .balance-card { flex:0 0 auto; min-height:clamp(82px,13vh,126px)!important; margin:0!important; padding:10px 12px!important; }
    #pageContent.home-fixed .balance-card h1 { font-size:clamp(21px,6vw,34px)!important; margin:3px 0!important; }
    #pageContent.home-fixed .account-grid { display:grid!important; grid-template-columns:repeat(3,minmax(0,1fr))!important; gap:6px!important; }
    #pageContent.home-fixed .account-tile { min-width:0; min-height:clamp(54px,9vh,82px)!important; padding:6px 4px!important; }
    #pageContent.home-fixed .account-tile .tile-icon { font-size:clamp(17px,5vw,27px)!important; }
    #pageContent.home-fixed .account-tile strong, #pageContent.home-fixed .account-tile b { font-size:clamp(9px,2.8vw,13px)!important; }
    #pageContent.home-fixed .section { margin:0!important; }
    #pageContent.home-fixed .section-heading { display:none!important; }
    #pageContent.home-fixed .summary-grid { flex:0 0 auto; gap:6px!important; margin:0!important; }
    #pageContent.home-fixed .summary-card { min-width:0; padding:7px 6px!important; min-height:clamp(52px,8vh,74px)!important; }
    #pageContent.home-fixed .summary-card span { font-size:clamp(8px,2.3vw,11px)!important; }
    #pageContent.home-fixed .summary-card h2 { font-size:clamp(12px,3.4vw,17px)!important; margin:3px 0!important; }
    #pageContent.home-fixed .summary-card small { font-size:9px!important; }
    #pageContent.home-fixed .action-grid { display:grid!important; grid-template-columns:repeat(4,minmax(0,1fr))!important; gap:6px!important; }
    #pageContent.home-fixed .action-btn { min-width:0; min-height:clamp(57px,9vh,84px)!important; padding:5px 2px!important; gap:3px!important; font-size:clamp(9px,2.7vw,13px)!important; }
    #pageContent.home-fixed .action-icon { width:clamp(30px,8vw,46px)!important; height:clamp(30px,8vw,46px)!important; font-size:clamp(19px,5vw,29px)!important; }
    #pageContent.home-fixed .recent-launch { flex:0 0 auto; min-height:clamp(48px,7.5vh,70px)!important; margin:0!important; padding:6px 9px!important; }
    #pageContent.home-fixed .home-recent-list { display:none!important; }
    #pageContent.home-fixed .home-info-grid { flex:0 0 auto; gap:6px!important; }
    #pageContent.home-fixed .home-info-card { min-width:0; min-height:clamp(45px,7vh,65px)!important; padding:5px 7px!important; }
    #pageContent.home-fixed .home-info-card strong { font-size:clamp(9px,2.6vw,12px)!important; }
    #pageContent.home-fixed .home-info-card small { font-size:9px!important; }
    @media (max-height:740px) {
      #pageContent.home-fixed { gap:2px!important; padding-top:3px!important; padding-bottom:3px!important; }
      #pageContent.home-fixed .welcome { min-height:48px!important; }
      #pageContent.home-fixed .balance-card { min-height:70px!important; }
      #pageContent.home-fixed .account-tile, #pageContent.home-fixed .summary-card { min-height:45px!important; }
      #pageContent.home-fixed .action-btn { min-height:48px!important; }
      #pageContent.home-fixed .recent-launch { min-height:42px!important; }
      #pageContent.home-fixed .home-info-card { min-height:40px!important; }
    }


    /* Compact home budget overview — lightweight, readable, no oversized tiles */
    .home-budget-overview {
      margin-top:5px; padding:7px 9px; border:1px solid #dce9fb;
      border-radius:12px; background:linear-gradient(120deg,#fff,#f3f8ff);
      box-shadow:0 2px 7px #173a7010; min-width:0;
    }
    .home-budget-heading {
      width:100%; display:flex; justify-content:space-between; align-items:center;
      border:0; padding:0 0 5px; background:transparent; color:#102b5c;
      font-size:11px; font-weight:900;
    }
    .home-budget-heading b { color:#1769d2; margin-right:4px; font-size:14px; }
    .home-budget-heading span:last-child { color:#1769d2; font-size:9px; }
    .home-budget-totals { display:flex; justify-content:space-between; gap:5px; padding:4px 0 5px; border-bottom:1px solid #e8eff9; }
    .home-budget-totals span { color:#687994; font-size:8px; white-space:nowrap; }
    .home-budget-totals b { color:#102b5c; font-size:9px; }
    .home-budget-row { padding:4px 0 3px; border-bottom:1px solid #edf2f9; }
    .home-budget-row:last-of-type { border-bottom:0; }
    .home-budget-line { display:flex; justify-content:space-between; align-items:center; gap:8px; }
    .home-budget-line strong { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#18365f; font-size:9px; }
    .home-budget-line span { flex:none; color:#536985; font-size:8px; }
    .home-budget-sub { margin-top:1px; }
    .home-budget-sub small { color:#687994; font-size:8px; }
    .home-budget-sub small:last-child { color:#159b65; }
    .home-budget-sub small.over { color:#dc5865; }
    .home-budget-track { height:3px; margin-top:3px; background:#e7edf5; border-radius:5px; overflow:hidden; }
    .home-budget-track i { display:block; height:100%; border-radius:5px; background:#159b65; }
    .home-budget-empty { color:#687994; font-size:9px; }
    .home-budget-empty button,.home-budget-more { border:0; padding:2px 4px; background:transparent; color:#1769d2; font-size:9px; font-weight:800; }
    .home-budget-more { display:block; margin:3px auto 0; }
    @media(max-height:760px) {
      .home-budget-overview { padding:5px 7px; margin-top:2px; }
      .home-budget-row { padding:2px 0; }
    }

        /* Flat override removed: preserve the approved premium 3D appearance. */

    /* FINAL REFERENCE-MATCHED HOME DESIGN — overrides older theme fragments */
    :root {
      --navy:#062b68; --navy2:#0b438e; --blue:#1769d2;
      --ink:#10284d; --muted:#647895; --bg:#edf4ff;
    }
    html,body { width:100%; height:100%; margin:0; overflow:hidden!important; }
    body,#app { background:#edf4ff!important; color:#10284d!important; }
    #app {
      position:fixed!important; inset:0!important; width:100%!important;
      height:100dvh!important; min-height:0!important; overflow:hidden!important;
      display:flex!important; flex-direction:column!important;
      padding-top:env(safe-area-inset-top,0px)!important;
      padding-bottom:env(safe-area-inset-bottom,0px)!important;
    }
    .topbar {
      flex:0 0 auto!important; min-height:62px!important; padding:7px 12px!important;
      gap:9px!important; color:#fff!important;
      background:linear-gradient(115deg,#05265f 0%,#06428f 58%,#0876cf 100%)!important;
      box-shadow:0 4px 14px #082e6c35!important;
    }
    .topbar .icon-btn {
      width:39px!important;height:39px!important;border:0!important;
      background:transparent!important;box-shadow:none!important;color:#fff!important;
      font-size:25px!important;
    }
    .header-family-logo { flex:none; font-size:25px; line-height:1; filter:drop-shadow(0 2px 3px #001b4b66); }
    .topbar .brand { display:flex!important; flex-direction:column!important; gap:0!important; }
    .topbar .brand strong { color:#fff!important; font-size:clamp(14px,4vw,19px)!important; font-weight:900!important; line-height:1.25!important; }
    .topbar .brand small { color:#e5f1ff!important; font-size:clamp(9px,2.8vw,12px)!important; font-weight:700!important; }
    .topbar .brand:before { content:'🏠'; display:none; }
    .topbar .notification { position:relative; flex:none; color:#fff; font-size:24px; }
    .topbar .notification-badge { position:absolute; right:-5px; top:-5px; display:grid; place-items:center; width:17px;height:17px;border-radius:50%;background:#ef3547;color:#fff;font-size:10px;font-weight:900; }

    #pageContent.page-scroll {
      flex:1 1 auto!important; min-height:0!important; overflow-x:hidden!important;
      overflow-y:auto!important; -webkit-overflow-scrolling:touch;
      overscroll-behavior:contain; padding:12px 12px 22px!important;
    }
    #pageContent.home-fixed {
      flex:1 1 auto!important; min-height:0!important; height:0!important;
      overflow:hidden!important; display:flex!important; flex-direction:column!important;
      justify-content:space-between!important; gap:clamp(3px,.55vh,7px)!important;
      padding:clamp(5px,.8vh,9px) 12px!important;
    }
    .bottom-nav {
      position:relative!important; inset:auto!important; flex:0 0 auto!important;
      width:100%!important; min-height:64px!important; display:grid!important;
      grid-template-columns:repeat(5,minmax(0,1fr))!important; gap:3px!important;
      padding:5px 8px calc(5px + env(safe-area-inset-bottom,0px))!important;
      border:1px solid #fff!important; border-radius:24px 24px 0 0!important;
      background:linear-gradient(180deg,#fff 0%,#edf4ff 100%)!important;
      box-shadow:0 -5px 18px #163d7020!important;
    }
    .bottom-nav button {
      min-width:0!important; min-height:48px!important; padding:4px 2px!important;
      display:flex!important; flex-direction:column!important; align-items:center!important;
      justify-content:center!important; gap:3px!important; border:0!important;
      border-radius:18px!important; background:transparent!important;
      color:#102b50!important; font-size:22px!important; font-weight:900!important;
    }
    .bottom-nav button small { color:inherit!important; font-size:clamp(9px,2.7vw,12px)!important; font-weight:900!important; }
    .bottom-nav button.active {
      color:#fff!important; background:linear-gradient(145deg,#1684f3,#0649b3)!important;
      box-shadow:0 5px 12px #0758bd45!important;
    }

    #pageContent.home-fixed .welcome {
      flex:0 0 auto!important; min-height:clamp(48px,7.5vh,72px)!important;
      margin:0!important; padding:5px 9px!important; border-radius:18px!important;
      display:flex!important; align-items:center!important; justify-content:space-between!important;
      gap:6px!important; border:1px solid #d7e8ff!important;
      background:linear-gradient(115deg,#fff 0%,#edf5ff 62%,#dcecff 100%)!important;
      box-shadow:0 4px 12px #22599b18!important;
    }
    .welcome-copy { min-width:0; flex:1; }
    #pageContent.home-fixed .welcome h2 { margin:0!important; color:#102b63!important; font-size:clamp(14px,4vw,20px)!important; font-weight:900!important; line-height:1.2!important; }
    #pageContent.home-fixed .welcome p { margin:2px 0 0!important; color:#263f62!important; font-size:clamp(9px,2.7vw,12px)!important; font-weight:800!important; }
    #pageContent.home-fixed .avatar { width:clamp(37px,10vw,54px)!important;height:clamp(37px,10vw,54px)!important; flex:none!important; border-radius:50%!important; border:2px solid #fff!important; background:linear-gradient(145deg,#e4f2ff,#f7e8ff)!important; box-shadow:0 3px 9px #2457a533!important; font-size:clamp(21px,6vw,30px)!important; }
    .date-chip { flex:none!important; padding:7px 9px!important; border-radius:24px!important; background:#fff!important; border:1px solid #d9e8ff!important; color:#103c86!important; box-shadow:0 3px 8px #2457a522!important; font-size:clamp(9px,2.5vw,12px)!important; font-weight:900!important; }

    #pageContent.home-fixed .home-search {
      flex:0 0 auto!important; min-height:38px!important; margin:0!important;
      padding:3px 8px!important; display:flex!important; align-items:center!important; gap:7px!important;
      border:2px solid #2d7df1!important; border-radius:16px!important; background:#fff!important;
      box-shadow:0 3px 9px #1769d226!important;
    }
    .home-search .search-symbol { color:#1769d2!important; font-size:23px!important; font-weight:900!important; }
    .home-search input { min-width:0!important; flex:1!important; margin:0!important; padding:5px 1px!important; border:0!important; outline:0!important; background:transparent!important; color:#172b4d!important; font-size:clamp(9px,2.7vw,12px)!important; font-weight:650!important; }
    .home-search input::placeholder { color:#445a79!important; opacity:1!important; }
    .home-search button { width:32px!important;height:32px!important;flex:none!important;border:0!important;border-radius:10px!important;background:linear-gradient(145deg,#2879ed,#7441d5)!important;color:#fff!important;font-size:17px!important; }

    #pageContent.home-fixed .balance-card {
      flex:0 0 auto!important; min-height:clamp(75px,11.5vh,112px)!important;
      margin:0!important; padding:9px 12px!important; display:flex!important;
      align-items:center!important; gap:10px!important; overflow:hidden!important;
      border:2px solid #a9e2ff!important; border-radius:21px!important;
      background:linear-gradient(112deg,#06245d 0%,#06469b 62%,#087ed4 100%)!important;
      color:#fff!important; box-shadow:0 6px 15px #0755a63a,inset 0 1px 0 #ffffff55!important;
      position:relative!important;
    }
    #pageContent.home-fixed .balance-card:after {
      content:''!important; display:block!important; position:absolute!important;
      width:150px;height:85px;right:-25px;bottom:-55px;top:auto!important;
      border:18px solid #27baff55!important;border-radius:50%!important;
      box-shadow:0 0 0 12px #4abaff25!important;pointer-events:none!important;
    }
    .balance-visual { flex:0 0 clamp(45px,13vw,72px)!important; width:clamp(45px,13vw,72px)!important;height:clamp(45px,13vw,72px)!important; display:grid!important;place-items:center!important;border-radius:15px!important;background:#ffffff16!important;border:1px solid #ffffff35!important;box-shadow:inset 0 1px 5px #ffffff40!important;font-size:clamp(27px,8vw,42px)!important;z-index:1!important; }
    .balance-content { min-width:0!important; flex:1!important; z-index:1!important; }
    .balance-top { display:flex!important;align-items:center!important;justify-content:space-between!important;gap:5px!important; }
    #pageContent.home-fixed .balance-card span { color:#f2f8ff!important;font-size:clamp(10px,3vw,15px)!important;font-weight:900!important; }
    #pageContent.home-fixed .balance-card h1 { margin:2px 0!important;color:#fff!important;font-size:clamp(21px,6.3vw,34px)!important;font-weight:950!important;line-height:1.08!important;letter-spacing:.1px!important; }
    .balance-eye { flex:none!important;width:34px!important;height:34px!important;border-radius:50%!important;border:1px solid #ffffff55!important;background:#ffffff20!important;color:#fff!important;font-size:18px!important; }
    .balance-footer { display:none!important; }

    #pageContent.home-fixed .account-section { flex:0 0 auto!important; margin:0!important; }
    #pageContent.home-fixed .account-section .section-heading { display:none!important; }
    #pageContent.home-fixed .account-grid { display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px!important; }
    #pageContent.home-fixed .account-tile {
      min-width:0!important; min-height:clamp(52px,8.5vh,78px)!important;
      padding:5px 4px!important; display:flex!important;flex-direction:row!important;
      align-items:center!important;justify-content:center!important;gap:5px!important;
      border:1px solid #fff!important;border-radius:16px!important;
      box-shadow:0 4px 10px #173d7025,inset 0 1px #ffffffcc!important;
    }
    #pageContent.home-fixed .account-tile.cash { background:linear-gradient(145deg,#c9f8df,#83eabd)!important; }
    #pageContent.home-fixed .account-tile.bank { background:linear-gradient(145deg,#f0dfff,#d0a9f3)!important; }
    #pageContent.home-fixed .account-tile.other { background:linear-gradient(145deg,#dff8e9,#a8eac5)!important; }
    #pageContent.home-fixed .account-tile .tile-icon { width:clamp(31px,8vw,48px)!important;height:clamp(31px,8vw,48px)!important;flex:none!important;margin:0!important;padding:0!important;border:0!important;border-radius:9px!important;background:transparent!important;box-shadow:none!important;font-size:0!important; }
    #pageContent.home-fixed .account-tile .tile-icon img { width:100%!important;height:100%!important;object-fit:contain!important;display:block!important; }
    #pageContent.home-fixed .account-tile strong { display:block!important;color:#102b4d!important;font-size:clamp(8px,2.6vw,12px)!important;font-weight:900!important;line-height:1.15!important; }
    #pageContent.home-fixed .account-tile strong {font-size:clamp(11px,3.2vw,15px)!important;line-height:1.15!important;}
    #pageContent.home-fixed .account-tile b { display:block!important;margin:2px 0 0!important;color:#071d49!important;font-size:clamp(12px,3.4vw,17px)!important;font-weight:950!important;line-height:1.1!important; }

    #pageContent.home-fixed .summary-grid { flex:0 0 auto!important;display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px!important;margin:0!important; }
    #pageContent.home-fixed .summary-card { min-width:0!important;min-height:clamp(49px,7.5vh,70px)!important;padding:6px 5px!important;border:1px solid #fff!important;border-radius:16px!important;box-shadow:0 4px 10px #173d7020,inset 0 1px #ffffffcc!important; }
    #pageContent.home-fixed .summary-card.income { background:linear-gradient(145deg,#caffd9,#8feeb0)!important; }
    #pageContent.home-fixed .summary-card.expense { background:linear-gradient(145deg,#ffdadd,#ffc1ca)!important; }
    #pageContent.home-fixed .summary-card.savings { background:linear-gradient(145deg,#d9f1ff,#a4dcff)!important; }
    #pageContent.home-fixed .summary-card span { display:block!important;font-size:clamp(8px,2.4vw,11px)!important;font-weight:900!important;line-height:1.2!important;color:#183451!important; }
    #pageContent.home-fixed .summary-card h2 { margin:3px 0 0!important;font-size:clamp(11px,3.4vw,17px)!important;font-weight:950!important;line-height:1.1!important;white-space:nowrap!important; }
    #pageContent.home-fixed .summary-card.income h2 { color:#075d2b!important; }
    #pageContent.home-fixed .summary-card.expense h2 { color:#a51f2b!important; }
    #pageContent.home-fixed .summary-card.savings h2 { color:#073c78!important; }
    #pageContent.home-fixed .summary-card small { display:none!important; }

    #pageContent.home-fixed .quick-section { flex:0 0 auto!important;margin:0!important; }
    #pageContent.home-fixed .quick-section .section-heading { display:none!important; }
    #pageContent.home-fixed .action-grid { display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:6px!important; }
    #pageContent.home-fixed .action-btn {
      min-width:0!important;min-height:clamp(55px,8.4vh,80px)!important;
      padding:4px 2px!important;gap:2px!important;display:flex!important;
      flex-direction:column!important;align-items:center!important;justify-content:center!important;
      border:1px solid #fff!important;border-radius:16px!important;
      color:#101b2d!important;font-size:clamp(9px,2.7vw,13px)!important;
      font-weight:950!important;line-height:1.12!important;
      box-shadow:0 4px 11px #193d7024,inset 0 1px #ffffffdd!important;
    }
    #pageContent.home-fixed .action-icon { width:clamp(31px,8.7vw,51px)!important;height:clamp(31px,8.7vw,51px)!important;flex:none!important;padding:0!important;border-radius:12px!important;background:transparent!important;box-shadow:none!important; }
    #pageContent.home-fixed .action-icon img { display:block!important;width:100%!important;height:100%!important;object-fit:contain!important; }
    #pageContent.home-fixed .action-btn:nth-child(1) { background:linear-gradient(145deg,#d8ffe2,#b6f5c7)!important; }
    #pageContent.home-fixed .action-btn:nth-child(2) { background:linear-gradient(145deg,#ffe0df,#ffc7c7)!important; }
    #pageContent.home-fixed .action-btn:nth-child(3) { background:linear-gradient(145deg,#e5e4ff,#c9c9ff)!important; }
    #pageContent.home-fixed .action-btn:nth-child(4) { background:linear-gradient(145deg,#f3e2ff,#e0c5ff)!important; }
    #pageContent.home-fixed .action-btn:nth-child(5) { background:linear-gradient(145deg,#fff1c9,#ffe3a1)!important; }
    #pageContent.home-fixed .action-btn:nth-child(6) { background:linear-gradient(145deg,#ffe2f7,#f8c9f0)!important; }
    #pageContent.home-fixed .action-btn:nth-child(7) { background:linear-gradient(145deg,#dcf5ff,#b5e7ff)!important; }
    #pageContent.home-fixed .action-btn:nth-child(8) { background:linear-gradient(145deg,#f0e5ff,#dfd0ff)!important; }

    #pageContent.home-fixed .recent-launch { flex:0 0 auto!important;min-height:clamp(42px,6.6vh,62px)!important;margin:0!important;padding:5px 8px!important;display:flex!important;align-items:center!important;gap:8px!important;border:1px solid #fff!important;border-radius:18px!important;background:linear-gradient(110deg,#e8f2ff,#c8e0ff)!important;box-shadow:0 4px 10px #174c8b22!important;color:#102b5c!important; }
    .recent-launch-icon { width:clamp(34px,9vw,50px)!important;height:clamp(34px,9vw,50px)!important;flex:none!important;display:grid!important;place-items:center!important;border-radius:12px!important;background:#dce9ff!important;font-size:clamp(21px,6vw,30px)!important; }
    .recent-launch-copy { flex:1!important;min-width:0!important;display:flex!important;flex-direction:column!important;gap:2px!important; }
    .recent-launch-copy strong { color:#102b63!important;font-size:clamp(11px,3.5vw,16px)!important;font-weight:950!important; }
    .recent-launch-copy small { color:#344f70!important;font-size:clamp(8px,2.5vw,11px)!important;font-weight:750!important; }
    .recent-launch-arrow { width:29px!important;height:29px!important;flex:none!important;display:grid!important;place-items:center!important;border-radius:50%!important;background:#1769d2!important;color:#fff!important;font-size:22px!important; }
    #pageContent.home-fixed .home-info-grid { flex:0 0 auto!important;display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important;margin:0!important; }
    #pageContent.home-fixed .home-info-card { min-width:0!important;min-height:clamp(40px,6.2vh,58px)!important;padding:4px 6px!important;display:flex!important;align-items:center!important;gap:6px!important;border:1px solid #fff!important;border-radius:15px!important;background:linear-gradient(145deg,#fff,#eaf3ff)!important;box-shadow:0 4px 9px #173a701b!important; }
    .home-info-icon { width:clamp(29px,8vw,43px)!important;height:clamp(29px,8vw,43px)!important;flex:none!important;display:grid!important;place-items:center!important;border-radius:11px!important;background:#d8f2ff!important;font-size:clamp(17px,5vw,25px)!important; }
    .home-info-icon.family-icon { background:#fff0d9!important; }
    .home-info-card span:nth-child(2) { min-width:0!important;flex:1!important;display:flex!important;flex-direction:column!important;gap:2px!important; }
    .home-info-card strong { color:#102b5c!important;font-size:clamp(8px,2.5vw,11px)!important;font-weight:950!important;line-height:1.15!important; }
    .home-info-card small { color:#3e5575!important;font-size:clamp(7px,2.2vw,9px)!important;font-weight:700!important;line-height:1.1!important; }
    .home-info-card b { flex:none!important;color:#159b65!important;font-size:18px!important; }

    @media(max-width:380px) {
      #pageContent.home-fixed { padding-left:8px!important;padding-right:8px!important;gap:2px!important; }
      #pageContent.home-fixed .account-grid,#pageContent.home-fixed .summary-grid,#pageContent.home-fixed .action-grid,#pageContent.home-fixed .home-info-grid { gap:4px!important; }
      #pageContent.home-fixed .action-btn { min-height:clamp(48px,7.4vh,67px)!important; }
      #pageContent.home-fixed .account-tile { gap:3px!important; }
      #pageContent.home-fixed .account-tile strong { font-size:11px!important; }
      #pageContent.home-fixed .account-tile b { font-size:12px!important; }
    }
    @media(max-height:740px) {
      #pageContent.home-fixed { gap:2px!important;padding-top:3px!important;padding-bottom:3px!important; }
      #pageContent.home-fixed .welcome { min-height:43px!important; }
      #pageContent.home-fixed .balance-card { min-height:65px!important; }
      #pageContent.home-fixed .account-tile { min-height:44px!important; }
      #pageContent.home-fixed .summary-card { min-height:42px!important; }
      #pageContent.home-fixed .action-btn { min-height:clamp(43px,6.6vh,58px)!important; }
      #pageContent.home-fixed .recent-launch { min-height:37px!important; }
      #pageContent.home-fixed .home-info-card { min-height:35px!important; }
      .bottom-nav { min-height:58px!important; }
    }

    /* FINAL ICON/TILE MATCH: transparent icon holders, larger artwork, premium tile gradients */
    #pageContent.home-fixed .action-icon,
    #pageContent.home-fixed .account-tile .tile-icon {
      background:transparent!important;
      border:0!important;
      border-radius:0!important;
      box-shadow:none!important;
      padding:0!important;
      overflow:visible!important;
    }
    #pageContent.home-fixed .action-icon {
      width:clamp(43px,11vw,62px)!important;
      height:clamp(43px,11vw,62px)!important;
      flex:none!important;
    }
    #pageContent.home-fixed .account-tile .tile-icon {
      width:clamp(38px,9.5vw,54px)!important;
      height:clamp(38px,9.5vw,54px)!important;
      flex:none!important;
    }
    #pageContent.home-fixed .action-icon img,
    #pageContent.home-fixed .account-tile .tile-icon img {
      display:block!important;
      width:100%!important;
      height:100%!important;
      object-fit:contain!important;
      background:transparent!important;
      mix-blend-mode:multiply;
      filter:drop-shadow(0 3px 3px #102b5c22);
    }
    #pageContent.home-fixed .action-btn:nth-child(1) { background:linear-gradient(145deg,#d8ffe2,#a5efbd)!important; }
    #pageContent.home-fixed .action-btn:nth-child(2) { background:linear-gradient(145deg,#ffe0df,#ffbfc4)!important; }
    #pageContent.home-fixed .action-btn:nth-child(3) { background:linear-gradient(145deg,#e5e4ff,#bfc8ff)!important; }
    #pageContent.home-fixed .action-btn:nth-child(4) { background:linear-gradient(145deg,#f3e2ff,#d9b9ff)!important; }
    #pageContent.home-fixed .action-btn:nth-child(5) { background:linear-gradient(145deg,#fff1c9,#ffdc83)!important; }
    #pageContent.home-fixed .action-btn:nth-child(6) { background:linear-gradient(145deg,#ffe2f7,#f4bce9)!important; }
    #pageContent.home-fixed .action-btn:nth-child(7) { background:linear-gradient(145deg,#dcf5ff,#a8ddff)!important; }
    #pageContent.home-fixed .action-btn:nth-child(8) { background:linear-gradient(145deg,#f0e5ff,#d4c0ff)!important; }


    /* Final refinements: compact home controls, larger account art, premium bottom navigation */
    .home-search-row { display:flex; align-items:stretch; gap:8px; width:100%; flex:0 0 auto; }
    .home-search-row .home-search { flex:1; min-width:0; }
    .home-filter-button { flex:0 0 auto; min-width:86px; border:1px solid #ffffff!important; border-radius:16px!important; padding:0 11px!important; color:#fff!important; font-weight:900!important; background:linear-gradient(145deg,#267df0,#073f9d)!important; box-shadow:0 4px 10px #0758bd38!important; }
    .home-filter-button span { font-size:19px; margin-right:3px; }
    .home-filter-panel { flex:0 0 auto; padding:10px; border:1px solid #c8defb; border-radius:16px; background:linear-gradient(145deg,#fff,#eaf3ff); box-shadow:0 5px 13px #173d7020; }
    .home-filter-panel[hidden] { display:none!important; }
    .home-filter-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
    .home-filter-fields label { display:flex; flex-direction:column; gap:4px; min-width:0; color:#12366b; font-size:11px; font-weight:850; }
    .home-filter-fields select,.home-filter-fields input { width:100%; min-width:0; border:1px solid #c9d9ef; border-radius:9px; padding:8px 6px; background:#fff; color:#10284d; font-size:11px; }
    .home-filter-actions { display:flex; justify-content:flex-end; gap:8px; margin-top:9px; }
    .home-filter-actions button { border:0; border-radius:10px; padding:8px 13px; font-weight:850; color:#17447f; background:#dceaff; }
    .home-filter-actions button:last-child { color:#fff; background:linear-gradient(120deg,#1769d2,#0750b7); }
    #pageContent.home-fixed .account-tile .tile-icon { width:clamp(48px,13vw,78px)!important; height:clamp(48px,13vw,78px)!important; }
    #pageContent.home-fixed .account-tile .tile-icon img { width:100%!important; height:100%!important; object-fit:contain!important; }
    #pageContent.home-fixed .account-tile { gap:7px!important; }
    .bottom-nav { border-radius:26px 26px 0 0!important; border:2px solid #28baff!important; background:linear-gradient(110deg,#05245f 0%,#0750a9 55%,#06286e 100%)!important; }
    .bottom-nav button { min-height:60px!important; border-radius:20px!important; color:#f5f9ff!important; }
    .bottom-nav .nav-symbol { font-size:clamp(27px,7vw,38px)!important; line-height:1!important; }
    .bottom-nav .nav-symbol svg { width:clamp(25px,7vw,34px); height:clamp(25px,7vw,34px); display:block; fill:none; stroke:currentColor; stroke-width:1.9; stroke-linecap:round; stroke-linejoin:round; }
    .bottom-nav button:last-child .nav-symbol svg rect { fill:currentColor; stroke:currentColor; }
    .home-filter-button { display:flex; align-items:center; justify-content:center; gap:6px; }
    .home-filter-button .filter-icon { width:21px; height:21px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; flex:none; }
    .home-filter-button span { font-size:15px!important; margin:0!important; }
    .home-search button { min-width:52px!important; width:auto!important; padding:0 10px!important; font-size:11px!important; font-weight:850!important; }
    .bottom-nav button.active { background:linear-gradient(145deg,#14baff,#0871e8)!important; box-shadow:0 0 0 2px #8cecff,0 0 16px #00cfff88,inset 0 2px 5px #ffffff88!important; }
    @media(max-width:380px) { .home-filter-button { min-width:76px; padding:0 7px!important; font-size:11px!important; } #pageContent.home-fixed .account-tile .tile-icon { width:44px!important;height:44px!important; } }

  `;
  document.head.appendChild(style);

  const referenceStyle = document.createElement('style');
  referenceStyle.id = 'finalMasterReference';
  referenceStyle.textContent = `
    :root {
      --master-blue:#003b98; --master-cyan:#00bfff; --master-ink:#071d55;
    }
    .topbar {
      min-height:clamp(62px,8vh,84px)!important;
      background:linear-gradient(110deg,#06235f 0%,#0648a7 58%,#087fe0 100%)!important;
      border-bottom:2px solid #48caff!important;
      box-shadow:0 5px 18px #063d963d!important;
    }
    .topbar .brand strong {font-size:clamp(15px,4.1vw,22px)!important;letter-spacing:.1px!important;}
    .topbar .brand small {font-size:clamp(9px,2.8vw,13px)!important;}
    .header-family-logo {width:clamp(42px,12vw,64px)!important;height:clamp(42px,12vw,64px)!important;object-fit:contain!important;font-size:0!important;}
    .notification {font-size:27px!important;filter:drop-shadow(0 2px 3px #001b4b66);}
    #pageContent.home-fixed {
      padding:clamp(5px,.8vh,10px) clamp(10px,2.4vw,18px)!important;
      gap:clamp(4px,.7vh,8px)!important;
      justify-content:space-between!important;
    }
    #pageContent.home-fixed .welcome {
      min-height:clamp(60px,8vh,82px)!important;padding:5px 12px!important;
      border:1px solid #d5e8ff!important;border-radius:24px!important;
      background:linear-gradient(110deg,#ffffff 0%,#eaf5ff 64%,#c9e7ff 100%)!important;
      box-shadow:0 5px 16px #1769d225,inset 0 1px 0 #fff!important;
    }
    #pageContent.home-fixed .avatar {width:clamp(48px,13vw,72px)!important;height:clamp(48px,13vw,72px)!important;border:2px solid #8d64ff!important;background:#fff!important;overflow:hidden!important;}
    #pageContent.home-fixed .avatar img {width:100%;height:100%;object-fit:contain;}
    #pageContent.home-fixed .welcome h2 {font-size:clamp(15px,4.4vw,23px)!important;color:#071d55!important;font-weight:950!important;}
    #pageContent.home-fixed .welcome p {font-size:clamp(10px,2.8vw,14px)!important;color:#15356a!important;font-weight:750!important;}
    .date-chip {background:linear-gradient(180deg,#fff,#eaf4ff)!important;border:1px solid #c7e0ff!important;border-radius:30px!important;padding:8px 12px!important;color:#092b68!important;box-shadow:0 4px 10px #164c9225!important;font-weight:850!important;}
    .date-icon {color:#0874e9;font-size:18px;margin-right:5px;}
    #pageContent.home-fixed .home-search {min-height:clamp(40px,5.8vh,54px)!important;border:2px solid #1685ee!important;border-radius:24px!important;background:#fff!important;box-shadow:0 3px 8px #0a58ac2b!important;}
    .home-search input {font-size:clamp(11px,3.1vw,15px)!important;font-weight:700!important;color:#203b67!important;}
    #pageContent.home-fixed .balance-card {
      min-height:clamp(88px,12vh,124px)!important;padding:10px 14px!important;
      border:2px solid #45caff!important;border-radius:28px!important;
      background:linear-gradient(110deg,#052b79 0%,#0753b8 65%,#00a8f2 100%)!important;
      box-shadow:0 7px 16px #06489b45,inset 0 1px 0 #8de6ff!important;
      position:relative!important;overflow:hidden!important;
    }
    .balance-card:after {content:'';position:absolute;right:-8%;bottom:-48%;width:55%;height:95%;border:7px solid #2bc9ff55;border-radius:50%;transform:rotate(-15deg);pointer-events:none;}
    #pageContent.home-fixed .balance-visual {width:clamp(78px,22vw,120px)!important;height:clamp(66px,10vh,100px)!important;background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important;}
    .balance-visual img {width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 4px 4px #001c4d70);}
    .balance-content {position:relative;z-index:1;}
    .balance-top span {font-size:clamp(14px,4vw,21px)!important;font-weight:950!important;color:#fff!important;}
    #pageContent.home-fixed .balance-card h1 {font-size:clamp(27px,7.7vw,43px)!important;font-weight:950!important;color:#fff!important;letter-spacing:.3px!important;}
    .balance-eye {background:#ffffff22!important;border:1px solid #a8eaff!important;color:#fff!important;}
    #pageContent.home-fixed .account-grid {display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:7px!important;}
    #pageContent.home-fixed .account-tile {
      min-height:clamp(66px,9.6vh,92px)!important;display:flex!important;flex-direction:row!important;
      align-items:center!important;justify-content:center!important;gap:5px!important;padding:6px 5px!important;
      border:2px solid #fff!important;border-radius:23px!important;
      box-shadow:0 4px 10px #183e7827,inset 0 1px 0 #fff!important;
    }
    .account-tile.cash {background:linear-gradient(135deg,#a8ffdc,#49dfaa)!important;}
    .account-tile.bank {background:linear-gradient(135deg,#f1d5ff,#c98cf3)!important;}
    #pageContent.home-fixed .account-tile.fund {background:linear-gradient(135deg,#d8efff,#83c8ff)!important;color:#073b78!important;border-color:#ffffff!important;}
    #pageContent.home-fixed .account-tile.fund strong {color:#073b78!important;}
    #pageContent.home-fixed .tile-icon {width:clamp(46px,13vw,76px)!important;height:clamp(46px,13vw,76px)!important;flex:none!important;margin:0!important;}
    .tile-icon img {width:100%!important;height:100%!important;object-fit:contain!important;filter:none;}
    .account-copy {min-width:0!important;display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:3px!important;}
    #pageContent.home-fixed .account-tile strong {font-size:clamp(9px,2.7vw,14px)!important;line-height:1.12!important;font-weight:950!important;}
    #pageContent.home-fixed .account-tile b {font-size:clamp(11px,3.2vw,17px)!important;line-height:1.1!important;font-weight:950!important;white-space:nowrap!important;}
    #pageContent.home-fixed .summary-grid {display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:7px!important;}
    #pageContent.home-fixed .summary-card {
      min-height:clamp(68px,9.4vh,88px)!important;display:flex!important;flex-direction:row!important;
      align-items:center!important;justify-content:flex-start!important;gap:5px!important;padding:6px!important;
      border:2px solid #fff!important;border-radius:22px!important;
      box-shadow:0 4px 10px #163e7a26,inset 0 1px 0 #fff!important;
    }
    .summary-card.income {background:linear-gradient(135deg,#c8ffd1,#71f18e)!important;color:#064c20!important;}
    .summary-card.expense {background:linear-gradient(135deg,#ffd8df,#ff9eb2)!important;color:#8b1229!important;}
    .summary-card.savings {background:linear-gradient(135deg,#c6f2ff,#70d7ff)!important;color:#073a80!important;}
    .summary-icon {width:clamp(42px,12vw,70px);height:clamp(42px,12vw,70px);flex:none;display:grid;place-items:center;}
    .summary-icon img {width:100%;height:100%;object-fit:contain;filter:none;}
    .summary-copy {min-width:0;display:flex;flex-direction:column;gap:2px;}
    #pageContent.home-fixed .summary-copy>span {font-size:clamp(8px,2.4vw,13px)!important;font-weight:950!important;line-height:1.15!important;}
    #pageContent.home-fixed .summary-copy h2 {font-size:clamp(12px,3.8vw,20px)!important;line-height:1.1!important;font-weight:950!important;white-space:nowrap!important;}
    #pageContent.home-fixed .action-grid {display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:7px!important;}
    #pageContent.home-fixed .action-btn {
      min-height:clamp(76px,10.8vh,105px)!important;padding:5px 3px!important;gap:3px!important;
      border:2px solid #fff!important;border-radius:23px!important;
      box-shadow:0 5px 12px #183d7b35,inset 0 1px 0 #fff!important;
      font-size:clamp(10px,3vw,15px)!important;font-weight:950!important;color:#071d55!important;
    }
    #pageContent.home-fixed .action-icon {width:clamp(48px,14vw,78px)!important;height:clamp(48px,14vw,78px)!important;background:transparent!important;border:0!important;box-shadow:none!important;border-radius:0!important;}
    #pageContent.home-fixed .action-icon img {width:100%!important;height:100%!important;object-fit:contain!important;filter:none!important;}
    #pageContent.home-fixed .action-btn:nth-child(1) {background:linear-gradient(145deg,#d7ffdf,#91f5a9)!important;}
    #pageContent.home-fixed .action-btn:nth-child(2) {background:linear-gradient(145deg,#ffe0e4,#ffb0c0)!important;}
    #pageContent.home-fixed .action-btn:nth-child(3) {background:linear-gradient(145deg,#d9f2ff,#9bdcff)!important;}
    #pageContent.home-fixed .action-btn:nth-child(4) {background:linear-gradient(145deg,#f3dfff,#d8b5ff)!important;}
    #pageContent.home-fixed .action-btn:nth-child(5) {background:linear-gradient(145deg,#fff2c8,#ffda76)!important;}
    #pageContent.home-fixed .action-btn:nth-child(6) {background:linear-gradient(145deg,#ffe0f5,#f5b4e7)!important;}
    #pageContent.home-fixed .action-btn:nth-child(7) {background:linear-gradient(145deg,#d7f4ff,#9edfff)!important;}
    #pageContent.home-fixed .action-btn:nth-child(8) {background:linear-gradient(145deg,#f0e2ff,#d4b9ff)!important;}
    #pageContent.home-fixed .recent-launch {
      min-height:clamp(58px,8vh,78px)!important;padding:6px 10px!important;
      border:2px solid #fff!important;border-radius:22px!important;
      background:linear-gradient(105deg,#e5f0ff,#b7d8ff)!important;
      box-shadow:0 4px 11px #16447d2e,inset 0 1px 0 #fff!important;
    }
    .recent-launch-icon {width:clamp(44px,12vw,70px)!important;height:clamp(44px,12vw,70px)!important;background:transparent!important;box-shadow:none!important;}
    .recent-launch-icon img,.home-info-icon img {width:100%;height:100%;object-fit:contain;filter:none;}
    .recent-launch-copy strong {font-size:clamp(13px,3.8vw,20px)!important;color:#061d58!important;font-weight:950!important;}
    .recent-launch-copy small {font-size:clamp(10px,2.8vw,14px)!important;color:#173b71!important;font-weight:750!important;}
    #pageContent.home-fixed .home-info-grid {display:grid!important;grid-template-columns:1fr 1fr!important;gap:7px!important;}
    #pageContent.home-fixed .home-info-card {
      min-height:clamp(54px,7.5vh,74px)!important;padding:5px 8px!important;
      border:1px solid #d5e7ff!important;border-radius:20px!important;
      background:linear-gradient(120deg,#fff,#eaf4ff)!important;
      box-shadow:0 4px 10px #183d7b24!important;
    }
    .home-info-icon {width:clamp(38px,10vw,58px)!important;height:clamp(38px,10vw,58px)!important;background:transparent!important;box-shadow:none!important;flex:none!important;}
    .home-info-card strong {font-size:clamp(10px,2.8vw,14px)!important;color:#071d55!important;font-weight:950!important;}
    .home-info-card small {font-size:clamp(8px,2.3vw,11px)!important;color:#25436c!important;}
    .home-info-card b {color:#0874df!important;font-size:21px!important;}
    .bottom-nav {
      min-height:clamp(70px,10vh,94px)!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;
      padding:6px 8px calc(6px + env(safe-area-inset-bottom,0px))!important;
      border:2px solid #35bfff!important;border-radius:28px 28px 0 0!important;
      background:linear-gradient(105deg,#05246c 0%,#064ca9 55%,#052a7a 100%)!important;
      box-shadow:0 -4px 16px #064a9b38!important;
    }
    .bottom-nav button {color:#fff!important;min-height:58px!important;border-radius:23px!important;gap:1px!important;font-size:22px!important;}
    .bottom-nav button.active {background:linear-gradient(145deg,#05aaff,#0872e8)!important;color:#fff!important;box-shadow:0 0 0 2px #75eaff,0 0 16px #00d9ff99,inset 0 2px 5px #ffffff88!important;}
    .bottom-nav button small {font-size:clamp(10px,2.8vw,14px)!important;color:#fff!important;font-weight:950!important;}
    .nav-symbol {font-size:clamp(23px,6.2vw,34px);line-height:1.05;font-weight:900;filter:none;}
    @media(max-height:760px) {
      #pageContent.home-fixed {gap:3px!important;padding-top:3px!important;padding-bottom:3px!important;}
      #pageContent.home-fixed .welcome {min-height:54px!important;}
      #pageContent.home-fixed .balance-card {min-height:72px!important;}
      #pageContent.home-fixed .account-tile,#pageContent.home-fixed .summary-card {min-height:58px!important;}
      #pageContent.home-fixed .action-btn {min-height:65px!important;}
      #pageContent.home-fixed .recent-launch {min-height:48px!important;}
      #pageContent.home-fixed .home-info-card {min-height:45px!important;}
    }
    @media(max-width:370px) {
      #pageContent.home-fixed .tile-icon {width:40px!important;height:40px!important;}
      #pageContent.home-fixed .summary-icon {width:38px;height:38px;}
      #pageContent.home-fixed .action-icon {width:44px!important;height:44px!important;}
      #pageContent.home-fixed .account-tile strong {font-size:11px!important;}
      #pageContent.home-fixed .account-tile b {font-size:12px!important;}
    }
  `;
  document.head.appendChild(referenceStyle);
}

/* Android Back Button / Edge Back Navigation */
function routeKeyFromTitle(title) {
  const routes = {
    'হোম':'home', 'লেনদেন':'transactions', 'আরও':'more', 'অ্যাকাউন্ট':'accounts', 'নগদ লেনদেন':'cashHistory', 'ব্যাঙ্ক লেনদেন':'bankHistory',
    'ফান্ড ট্রান্সফার':'transfer', 'রিসাইকেল বিন':'recycle', 'অ্যাপ সম্পর্কে':'about',
    'My Family':'family', 'My Profile':'profile', 'Reminder':'reminders',
    'Categories':'categories', 'Calendar':'calendar', 'Schedule Payment':'schedulePayments',
    'Shopping List':'shopping', 'বাজারের দাম':'marketPrices', 'বাজার হিসাব':'shopping', 'বাজার তালিকা':'marketPrices', 'Savings & Goals':'goals', 'Financial Notes':'financialNotes',
    'বাজেট':'budget', 'ধার-দেনা':'debts', 'নতুন ধার সংগ্রহ করুন':'debtAdd', 'বাজেটের ইতিহাস':'budgetHistory', 'বাজেটের খরচ':'budgetHistoryDetail',
    'সঞ্চয়ের লক্ষ্য':'goals', 'সঞ্চয়ের ইতিহাস':'savingsHistory', 'এই মাসের সঞ্চয়':'savingsHistory'
  };
  return routes[title] || `detail:${title}`;
}

function goBackInApp() {
  if (typeof marketBackAction === 'function') { marketBackAction(); return; }
  const drawer = $('hamburgerDrawer');
  if (drawer) { drawer.remove(); return; }
  if (navigationStack.length > 1) {
    navigationStack.pop();
    // Debt detail always returns to the debt list, never to a stale form route.
    if (activeRoute.startsWith('debtDetail:')) {
      while (navigationStack.length > 1 && navigationStack[navigationStack.length - 1] !== 'debts') navigationStack.pop();
      if (navigationStack[navigationStack.length - 1] !== 'debts') navigationStack.push('debts');
    }
    const previous = navigationStack[navigationStack.length - 1] || 'home';
    restoringNavigation = true;
    activeRoute = previous;
    openPage(previous);
    restoringNavigation = false;
    return;
  }
  if (activeRoute !== 'home') {
    navigationStack = ['home'];
    activeRoute = 'home';
    homePage();
    return;
  }
  App.exitApp().catch(() => {});
}

function setupAndroidBackHandler() {
  if (backHandlerReady) return;
  backHandlerReady = true;
  App.addListener('backButton', () => goBackInApp()).catch(error => {
    console.warn('Android back handler unavailable:', error);
  });
  // Browser fallback for testing the app in a normal browser.
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' || event.key === 'Backspace' && !['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)) {
      event.preventDefault();
      goBackInApp();
    }
  });
}

/* সাধারণ পেজ কাঠামো */
function render(title, content, back = false, nav = true, routeOverride = null) {
  marketBackAction = null;
  currentPage = title;
  const nextRoute = routeOverride || routeKeyFromTitle(title);
  if (nextRoute !== activeRoute) {
    if (!restoringNavigation) navigationStack.push(nextRoute);
    activeRoute = nextRoute;
  }
  const app = $('app');
  if (!app) return;

  const navActive = title === 'হোম' ? 'home'
    : title === 'লেনদেন' ? 'transactions'
    : title === 'রিপোর্ট' ? 'reports'
    : title === 'বাজেট' ? 'budget'
    : title === 'আরও' ? 'more' : '';

  app.innerHTML = `
    <header class="topbar">
      <button class="icon-btn" id="headerBack" aria-label="${back?'ফিরে যান':'মেনু'}">${back ? '‹' : '☰'}</button>
      ${title === 'হোম' ? `<img class="header-family-logo" src="${familyLogoIcon}" alt="পরিবারের লোগো">` : title === 'রিপোর্ট' ? `<img class="header-family-logo" src="${reportsChartIcon}" alt="রিপোর্ট">` : ''}
      <div class="brand">
        <strong>${esc(title === 'হোম' ? 'পারিবারিক খরচ ব্যবস্থাপক' : title)}</strong>
        <small>${title === 'হোম' ? 'পরিবারের আয়-ব্যয়ের সম্পূর্ণ হিসাব' : title === 'রিপোর্ট' ? 'Family Expense Manager' : title === 'এই মাসের সঞ্চয়' ? 'আয়-ব্যয়ের ভিত্তিতে স্বয়ংক্রিয় হিসাব' : 'পারিবারিক হিসাব ব্যবস্থাপনা'}</small>
      </div>
      <span class="notification" aria-label="নোটিফিকেশন">🔔<i class="notification-badge">1</i></span>
    </header>

    <main class="container ${title === 'হোম' ? 'home-fixed' : 'page-scroll'} ${title === 'রিপোর্ট' ? 'reports-page' : ''}" id="pageContent">${content}</main>

    ${nav ? `
      <nav class="bottom-nav">
        <button data-nav="home" class="${navActive==='home'?'active':''}"><span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5V21H3z"/><path d="M9 21v-7h6v7"/></svg></span><small>হোম</small></button>
        <button data-nav="transactions" class="${navActive==='transactions'?'active':''}"><span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4"/></svg></span><small>লেনদেন</small></button>
        <button data-nav="reports" class="${navActive==='reports'?'active':''}"><span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 20V11h4v9M10 20V4h4v16M16 20v-7h4v7"/></svg></span><small>রিপোর্ট</small></button>
        <button data-nav="budget" class="${navActive==='budget'?'active':''}"><span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3v9h9A9 9 0 1 1 12 3z"/><path d="M15 3.5A8 8 0 0 1 20.5 9H15z"/></svg></span><small>বাজেট</small></button>
        <button data-nav="more" class="${navActive==='more'?'active':''}"><span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg></span><small>আরও</small></button>
      </nav>` : ''}
  `;

  $('headerBack')?.addEventListener('click', () => back ? goBackInApp() : openHamburgerMenu());

  document.querySelectorAll('[data-nav]').forEach(b =>
    b.addEventListener('click', () => openPage(b.dataset.nav))
  );
}

function emptyState(title, description='') {
  return `
    <div class="empty-state">
      <div>📋</div>
      <strong>${esc(title)}</strong>
      <small>${esc(description)}</small>
    </div>`;
}

function section(title, content, action='') {
  return `
    <section class="section">
      <div class="section-heading">
        <h3>${esc(title)}</h3>
        ${action}
      </div>
      ${content}
    </section>`;
}

/* Uploaded premium PNG icon assets — all 8 uploaded icons are loaded by Vite */
const imageIcons = {
  walletGreen: incomeWalletIcon,
  walletOrange: expenseWalletIcon,
  transfer: transferIcon,
  cart: shoppingBasketIcon,
  handshake: debtHandshakeIcon,
  pie: budgetPieIcon,
  chart: reportsChartIcon,
  calendar: calendarIcon,
  cash: cashIcon,
  bank: bankIcon,
};

function illustratedIcon(name, alt='') {
  // বাজার হিসাবের জন্য প্রজেক্টের bundled 3D PNG ব্যবহার করি; public path-এর পুরোনো icon নয়।
  if (name === 'shoppingTray') {
    return `<img src="${shoppingBasketIcon}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
  }
  const src = imageIcons[name] || incomeWalletIcon;
  return `<img src="${src}" alt="${esc(alt)}" loading="lazy" decoding="async" fetchpriority="low">`;
}

function actionButton(iconName,label,color,action) {
  return `
    <button class="action-btn" data-action="${esc(action)}" type="button">
      <span class="action-icon ${color}" aria-hidden="true">${illustratedIcon(iconName,label)}</span>
      <span>${esc(label)}</span>
    </button>`;
}

/* হোম ড্যাশবোর্ড — সম্পূর্ণ এক স্ক্রিন, কোনো হোম স্ক্রল নয় */
async function homePage() {
  const month = today().slice(0,7);
  // Independent dashboard queries run together to reduce startup and return-to-home delay.
  const [total, income, expense, accounts, homeCategories, familyCount] = await Promise.all([
    first('SELECT COALESCE(SUM(current_balance_paise),0) AS total FROM accounts WHERE is_active=1'),
    first(`SELECT COALESCE(SUM(amount_paise),0) AS total FROM transactions
      WHERE transaction_type='income' AND is_deleted=0 AND substr(transaction_date,1,7)=?`, [month]),
    first(`SELECT COALESCE(SUM(amount_paise),0) AS total FROM transactions
      WHERE transaction_type='expense' AND is_deleted=0 AND substr(transaction_date,1,7)=?`, [month]),
    activeAccounts(),
    rows('SELECT id,name FROM categories WHERE is_active=1 ORDER BY name'),
    first('SELECT COUNT(*) AS total FROM family_members'),
  ]);
  const savings = Number(income?.total || 0) - Number(expense?.total || 0);
  const homeMoney = value => '₹' + (Number(value || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits:0, maximumFractionDigits:2
  });

  // হোমপেজে নগদ ও ব্যাঙ্কের ব্যালান্স; তৃতীয় টাইল ফান্ড ট্রান্সফারের শর্টকাট।
  const cashBalance = accounts
    .filter(a => a.account_type === 'cash')
    .reduce((sum, a) => sum + Number(a.current_balance_paise || 0), 0);
  const bankBalance = accounts
    .filter(a => a.account_type === 'bank')
    .reduce((sum, a) => sum + Number(a.current_balance_paise || 0), 0);
  const tiles = `
    <button class="account-tile cash" data-action="cashHistory" type="button">
      <div class="tile-icon">${illustratedIcon('cash','নগদ')}</div>
      <span class="account-copy"><strong>নগদ</strong><b>${homeMoney(cashBalance)}</b></span>
    </button>
    <button class="account-tile bank" data-action="bankHistory" type="button">
      <div class="tile-icon">${illustratedIcon('bank','ব্যাঙ্ক')}</div>
      <span class="account-copy"><strong>ব্যাঙ্ক</strong><b>${homeMoney(bankBalance)}</b></span>
    </button>
    <button class="account-tile fund" data-action="transfer" type="button"
      style="background:linear-gradient(135deg,#d8efff,#83c8ff)!important;color:#073b78!important;border:2px solid #fff!important;">
      <div class="tile-icon" style="width:38px;height:38px;margin:0 auto 3px">${illustratedIcon('transfer','ফান্ড')}</div>
      <span class="account-copy" style="display:block;white-space:nowrap"><strong style="color:#073b78!important">ফান্ড</strong></span>
    </button>`;


  render('হোম', `
    <section class="welcome premium-welcome">
      <div class="avatar"><img src="${familyAvatarIcon}" alt="পরিবার"></div>
      <div class="welcome-copy">
        <h2>স্বাগতম, দেবাশিষ</h2>
        <p>আপনার পরিবারের হিসাব</p>
      </div>
      <div class="date-chip"><span class="date-icon">▦</span>${todayEnglish()}</div>
    </section>

    <div class="home-search-row">
      <form class="home-search" id="homeSearchForm">
        <span class="search-symbol" aria-hidden="true">⌕</span>
        <input id="homeSearchInput" type="search" placeholder="লেনদেন, ক্যাটাগরি, পরিমাণ খুঁজুন..." aria-label="দ্রুত সার্চ">
        <button type="submit" aria-label="সার্চ করুন">খুঁজুন</button>
      </form>
      <button class="home-filter-button" id="toggleHomeFilter" type="button" aria-expanded="${homeFilterOpen}"><svg class="filter-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18l-7 8v5l-4 2v-7L3 5z"/></svg><span>ফিল্টার</span></button>
    </div>
    <section class="home-filter-panel" id="homeFilterPanel" ${homeFilterOpen?'':'hidden'}>
      <div class="home-filter-fields">
        <label>ধরন<select id="homeFilterType"><option value="all">সব লেনদেন</option><option value="income" ${transactionFilter==='income'?'selected':''}>শুধু আয়</option><option value="expense" ${transactionFilter==='expense'?'selected':''}>শুধু ব্যয়</option></select></label>
        <label>ক্যাটাগরি<select id="homeFilterCategory"><option value="">সব ক্যাটাগরি</option>${homeCategories.map(c=>`<option value="${c.id}" ${String(transactionCategoryId)===String(c.id)?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
        <label>শুরুর তারিখ<input id="homeFilterFrom" type="date" value="${esc(transactionDateFrom)}"></label>
        <label>শেষ তারিখ<input id="homeFilterTo" type="date" value="${esc(transactionDateTo)}"></label>
      </div>
      <div class="home-filter-actions"><button type="button" id="clearHomeFilter">রিসেট</button><button type="button" id="applyHomeFilter">ফিল্টার প্রয়োগ</button></div>
    </section>

    <section class="balance-card premium-balance">
      <div class="balance-visual"><img src="${balanceWalletIcon}" alt="ওয়ালেট ও কয়েন"></div>
      <div class="balance-content">
        <div class="balance-top">
          <span>মোট ব্যালেন্স</span>
          <button class="balance-eye" id="toggleBalance" type="button" aria-label="ব্যালেন্স দেখান বা লুকান">${balanceVisible?'◉':'◎'}</button>
        </div>
        <h1 id="totalBalance">${balanceVisible ? homeMoney(total?.total) : '₹ ••••••••'}</h1>
      </div>
    </section>

    <section class="section account-section">
      <div class="section-heading"><h3>আমার অ্যাকাউন্ট</h3><button class="text-action" data-action="accounts">সব দেখুন ›</button></div>
      <div class="account-grid">${tiles}</div>
    </section>

    <div class="summary-grid premium-summary">
      <button type="button" class="summary-card income" data-action="monthIncome"><span class="summary-icon"><img src="${monthIncomeIcon}" alt=""></span><span class="summary-copy"><span>এই মাসের আয়</span><h2>${homeMoney(income?.total)}</h2></span></button>
      <button type="button" class="summary-card expense" data-action="monthExpense"><span class="summary-icon"><img src="${monthExpenseIcon}" alt=""></span><span class="summary-copy"><span>এই মাসের ব্যয়</span><h2>${homeMoney(expense?.total)}</h2></span></button>
      <button type="button" class="summary-card savings" data-action="savingsHistory"><span class="summary-icon"><img src="${monthSavingsIcon}" alt=""></span><span class="summary-copy"><span>এই মাসের সঞ্চয়</span><h2>${homeMoney(savings)}</h2></span></button>
    </div>

    <section class="section quick-section">
      <div class="section-heading"><h3>দ্রুত কাজ</h3></div>
      <div class="action-grid">
        ${actionButton('walletGreen','আয় যোগ','green','income')}
        ${actionButton('walletOrange','ব্যয় যোগ','orange','expense')}
        ${actionButton('shoppingTray','বাজার হিসাব','cyan','shopping')}
        ${actionButton('cart','বাজার তালিকা','purple','marketPrices')}
        ${actionButton('handshake','ধার-দেনা','yellow','debts')}
        ${actionButton('pie','বাজেট','pink','budgetHistory')}
        ${actionButton('chart','রিপোর্ট','cyan','reports')}
        ${actionButton('calendar','ক্যালেন্ডার','violet','calendar')}
      </div>
    </section>


  `);

  bindActions();
  $('toggleBalance')?.addEventListener('click', () => { balanceVisible = !balanceVisible; homePage(); });
  $('homeSearchForm')?.addEventListener('submit', e => {
    e.preventDefault(); transactionSearchQuery = $('homeSearchInput')?.value?.trim() || ''; transactionsPage();
  });
  $('toggleHomeFilter')?.addEventListener('click', () => {
    homeFilterOpen = !homeFilterOpen;
    const panel = $('homeFilterPanel');
    if (panel) panel.hidden = !homeFilterOpen;
    $('toggleHomeFilter')?.setAttribute('aria-expanded', String(homeFilterOpen));
  });
  $('applyHomeFilter')?.addEventListener('click', () => {
    transactionFilter = $('homeFilterType')?.value || 'all';
    transactionCategoryId = $('homeFilterCategory')?.value || '';
    transactionDateFrom = $('homeFilterFrom')?.value || '';
    transactionDateTo = $('homeFilterTo')?.value || '';
    homeFilterOpen = false;
    transactionsPage();
  });
  $('clearHomeFilter')?.addEventListener('click', () => {
    transactionFilter = 'all'; transactionCategoryId = '';
    transactionDateFrom = ''; transactionDateTo = '';
    homeFilterOpen = false; transactionsPage();
  });
}

/* লেনদেন কার্ড */
function transactionCard(t) {
  const inc = t.transaction_type === 'income';

  return `
    <article class="transaction-card">
      <div class="transaction-card-main">
        <div class="transaction-card-icon ${inc?'income':'expense'}">
          ${inc?'＋':'−'}
        </div>

        <div class="transaction-card-info">
          <strong>${esc(t.title || t.category_name || (inc?'আয়':'ব্যয়'))}</strong>
          <small>${esc(t.category_name || 'অন্যান্য')} · ${dateText(t.transaction_date)}</small>
          <small>${esc(t.account_name || '')}${t.member_name ? ' · '+esc(t.member_name) : ' · যৌথ/সাধারণ'}</small>
        </div>

        <strong class="transaction-amount ${inc?'income':'expense'}">
          ${inc?'+':'−'}${money(t.amount_paise)}
        </strong>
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
    'SELECT * FROM categories WHERE category_type=? AND is_active=1 ORDER BY name',
    [type]
  );
  const familyMembers = type === 'expense'
    ? await rows('SELECT * FROM family_members ORDER BY id')
    : [];

  if (!accounts.length) {
    alert('প্রথমে একটি সক্রিয় অ্যাকাউন্ট তৈরি করুন।');
    return accountsPage();
  }

  render(transaction?'লেনদেন সম্পাদনা':type==='income'?'আয় এন্ট্রি':'ব্যয় এন্ট্রি', `
    <form class="entry-form" id="entryForm">
      <div class="entry-grid">
        <div class="entry-field">
          <label>পরিমাণ (₹)</label>
          <input id="amount" type="number" min="0.01" step="0.01" inputmode="decimal"
            placeholder="যেমন 1250.00" required
            value="${transaction?(Number(transaction.amount_paise)/100).toFixed(2):''}">
        </div>
        <div class="entry-field">
          <label>${type==='income'?'আয়ের ক্যাটাগরি':'ব্যয়ের ক্যাটাগরি'}</label>
          <select id="category">
            <option value="">ক্যাটাগরি নির্বাচন করুন</option>
            ${categories.map(c=>`<option value="${c.id}" ${Number(transaction?.category_id)===Number(c.id)?'selected':''}>${esc(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="entry-field">
          <label>অ্যাকাউন্ট</label>
          <select id="account" required>
            ${accounts.map(a=>`<option value="${a.id}" ${Number(transaction?.account_id)===Number(a.id)?'selected':''}>${esc(a.name)} (${money(a.current_balance_paise)})</option>`).join('')}
          </select>
        </div>
        <div class="entry-field">
          <label>তারিখ</label>
          <input id="date" type="date" value="${transaction?.transaction_date||today()}" required>
        </div>
        ${type==='expense' ? `
          <div class="entry-field full">
            <label>পরিবারের সদস্য</label>
            <select id="member" required>
              <option value="">পরিবারের সদস্য নির্বাচন করুন</option>
              ${familyMembers.map(m=>`<option value="${m.id}" ${Number(transaction?.member_id)===Number(m.id)?'selected':''}>${esc(m.name)}${m.relation?' · '+esc(m.relation):''}</option>`).join('')}
            </select>
          </div>
        ` : ''}
        <div class="entry-field full">
          <label>বিবরণের নাম</label>
          <input id="title" placeholder="যেমন: মাসিক বাজার" value="${esc(transaction?.title||'')}">
        </div>
        <div class="entry-field full">
          <label>নোট (ঐচ্ছিক)</label>
          <textarea id="note" rows="2" placeholder="কোনো অতিরিক্ত তথ্য">${esc(transaction?.note||'')}</textarea>
        </div>
      </div>
      <button class="save-btn" type="submit">সংরক্ষণ করুন</button>
      <button class="text-action" type="button" id="cancelEntry">বাতিল</button>
    </form>
  `,true);


  $('cancelEntry')?.addEventListener('click',homePage);
  $('entryForm')?.addEventListener('submit',saveEntry);
}

async function saveEntry(event) {
  event.preventDefault();

  const amount = toPaise($('amount')?.value);
  const accountId = Number($('account')?.value);
  const categoryId = $('category')?.value ? Number($('category').value) : null;
  const memberId = entryType === 'expense'
    ? ($('member')?.value ? Number($('member').value) : null)
    : null;
  const title = $('title')?.value.trim() || '';
  const note = $('note')?.value.trim() || '';
  const date = $('date')?.value || today();

  if (amount === null || amount <= 0) return alert('সঠিক পরিমাণ লিখুন।');
  if (entryType === 'expense' && !memberId) return alert('পরিবারের সদস্য নির্বাচন করুন।');

  try {
    const account = await first(
      'SELECT * FROM accounts WHERE id=? AND is_active=1',
      [accountId]
    );
    if (!account) return alert('সক্রিয় অ্যাকাউন্ট নির্বাচন করুন।');

    const statements = [];
    let availableBalance = Number(account.current_balance_paise || 0);
    if (editingTransactionId) {
      const previous = await first('SELECT * FROM transactions WHERE id=? AND is_deleted=0',[editingTransactionId]);
      if (!previous) throw new Error('পুরোনো লেনদেন পাওয়া যায়নি।');
      if (Number(previous.account_id) === accountId) {
        availableBalance += previous.transaction_type === 'income'
          ? -Number(previous.amount_paise) : Number(previous.amount_paise);
      } else if(previous.transaction_type==='income') {
        const previousAccount=await first('SELECT current_balance_paise FROM accounts WHERE id=?',[Number(previous.account_id)]);
        if(Number(previousAccount?.current_balance_paise||0)<Number(previous.amount_paise))
          throw new Error('পুরোনো আয়টি সরালে আগের অ্যাকাউন্টের ব্যালান্স ঋণাত্মক হবে। আগে টাকা ফেরত আনুন।');
      }
    }
    if (entryType === 'expense' && availableBalance < amount) {
      return alert(`এই অ্যাকাউন্টে পর্যাপ্ত ব্যালান্স নেই।\nপ্রয়োজন: ${money(amount)}\nব্যবহারযোগ্য ব্যালান্স: ${money(Math.max(0,availableBalance))}`);
    }

    if (editingTransactionId) {
      const old = await first(
        'SELECT * FROM transactions WHERE id=? AND is_deleted=0',
        [editingTransactionId]
      );
      if (!old) throw new Error('পুরোনো লেনদেন পাওয়া যায়নি।');

      const oldEffect = old.transaction_type === 'income'
        ? Number(old.amount_paise) : -Number(old.amount_paise);
      const newEffect = entryType === 'income' ? amount : -amount;

      statements.push(
        {
          statement: 'UPDATE accounts SET current_balance_paise=current_balance_paise-? WHERE id=?',
          values: [oldEffect, Number(old.account_id)]
        },
        {
          statement: 'UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=?',
          values: [newEffect, accountId]
        },
        {
          statement: `UPDATE transactions
            SET transaction_type=?,amount_paise=?,account_id=?,category_id=?,member_id=?,
                title=?,note=?,transaction_date=?,updated_at=CURRENT_TIMESTAMP
            WHERE id=? AND is_deleted=0`,
          values: [entryType, amount, accountId, categoryId, memberId, title, note, date, editingTransactionId]
        }
      );
    } else {
      statements.push(
        {
          statement: `INSERT INTO transactions(
            transaction_type,amount_paise,account_id,category_id,member_id,
            title,note,transaction_date
          ) VALUES(?,?,?,?,?,?,?,?)`,
          values: [entryType, amount, accountId, categoryId, memberId, title, note, date]
        },
        {
          statement: 'UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=?',
          values: [entryType === 'income' ? amount : -amount, accountId]
        }
      );
    }

    // Multi-step changes are committed together; no nested beginTransaction().
    await db.executeSet(statements, true);

    editingTransactionId = null;
    alert('সফলভাবে সংরক্ষণ হয়েছে।');
    await homePage();
  } catch (error) {
    console.error('saveEntry failed:', error);
    alert('সংরক্ষণ করা যায়নি: ' + error.message);
  }
}

async function editTransaction(id) {
  const t = await first(
    'SELECT * FROM transactions WHERE id=? AND is_deleted=0',
    [id]
  );

  if (!t) return alert('লেনদেন পাওয়া যায়নি।');

  await openEntry(t.transaction_type,t);
}

/* সব লেনদেন — compact premium transaction centre */
async function transactionsPage() {
  const todayISO = today();
  if (transactionDatePreset === 'month' && !transactionDateFrom && !transactionDateTo) {
    transactionDateFrom = todayISO.slice(0,7) + '-01';
    transactionDateTo = todayISO;
  }

  const [all, transfers, savingsMovements, accounts, categories, members] = await Promise.all([
    rows(`
      SELECT t.*,a.name AS account_name,c.name AS category_name,fm.name AS member_name
      FROM transactions t
      LEFT JOIN accounts a ON a.id=t.account_id
      LEFT JOIN categories c ON c.id=t.category_id
      LEFT JOIN family_members fm ON fm.id=t.member_id
      WHERE t.is_deleted=0
      ORDER BY t.transaction_date DESC,t.id DESC
    `),
    rows(`
      SELECT f.*,a.name AS from_name,b.name AS to_name
      FROM fund_transfers f
      LEFT JOIN accounts a ON a.id=f.from_account_id
      LEFT JOIN accounts b ON b.id=f.to_account_id
      ORDER BY f.transfer_date DESC,f.id DESC
    `),
    rows(`
      SELECT st.*,g.title AS goal_title,a.name AS account_name
      FROM savings_goal_transactions st
      LEFT JOIN savings_goals g ON g.id=st.goal_id
      LEFT JOIN accounts a ON a.id=st.account_id
      ORDER BY st.movement_date DESC,st.id DESC
    `),
    rows('SELECT id,name FROM accounts ORDER BY name'),
    rows('SELECT id,name,category_type FROM categories ORDER BY name'),
    rows('SELECT id,name FROM family_members ORDER BY name')
  ]);

  const incomeTotal = all.filter(t => t.transaction_type === 'income')
    .reduce((sum,t) => sum + Number(t.amount_paise || 0), 0);
  const expenseTotal = all.filter(t => t.transaction_type === 'expense')
    .reduce((sum,t) => sum + Number(t.amount_paise || 0), 0);
  const transferTotal = transfers.reduce((sum,t) => sum + Number(t.amount_paise || 0), 0) +
    savingsMovements.reduce((sum,t) => sum + Number(t.amount_paise || 0), 0);

  const q = transactionSearchQuery.trim().toLowerCase();
  const minAmount = transactionAmountMin;
  const maxAmount = transactionAmountMax;
  const minPaise = minAmount === '' ? null : toPaise(minAmount);
  const maxPaise = maxAmount === '' ? null : toPaise(maxAmount);

  const transactionItems = all.map(t => ({
    ...t, item_type:t.transaction_type, item_date:String(t.transaction_date || '').slice(0,10),
    item_amount:Number(t.amount_paise || 0),
    item_account_ids:[String(t.account_id || '')],
    item_search:[t.title,t.note,t.category_name,t.account_name,t.member_name,t.amount_paise,dateText(t.transaction_date)].join(' ').toLowerCase()
  }));
  const transferItems = transfers.map(t => ({
    ...t, item_type:'transfer', item_date:String(t.transfer_date || '').slice(0,10),
    item_amount:Number(t.amount_paise || 0),
    item_account_ids:[String(t.from_account_id || ''),String(t.to_account_id || '')],
    item_search:[t.from_name,t.to_name,t.note,t.amount_paise,dateText(t.transfer_date)].join(' ').toLowerCase()
  }));

  const savingsItems = savingsMovements.map(t => {
    const isDeposit = t.movement_type === 'deposit';
    const fromName = isDeposit ? (t.account_name || 'অ্যাকাউন্ট') : (t.goal_title || 'সঞ্চয়');
    const toName = isDeposit ? (t.goal_title || 'সঞ্চয়') : (t.account_name || 'অ্যাকাউন্ট');
    return {
      ...t, id:1000000000 + Number(t.id), savings_movement_id:Number(t.id),
      item_type:'transfer', item_source:'savings',
      from_name:fromName, to_name:toName,
      note:t.note || (isDeposit ? 'সঞ্চয়ে টাকা জমা' : 'সঞ্চয় থেকে টাকা তোলা'),
      from_account_id:isDeposit?t.account_id:null,
      to_account_id:isDeposit?null:t.account_id,
      item_date:String(t.movement_date || '').slice(0,10),
      item_amount:Number(t.amount_paise || 0),
      item_account_ids:[String(t.account_id || '')],
      item_search:[t.goal_title,t.account_name,t.note,t.amount_paise,dateText(t.movement_date),'সঞ্চয়'].join(' ').toLowerCase()
    };
  });

  const matchesOtherFilters = t => {
    const categoryMatch = !transactionCategoryId || String(t.category_id || '') === String(transactionCategoryId);
    const dateMatch = (!transactionDateFrom || t.item_date >= transactionDateFrom) &&
      (!transactionDateTo || t.item_date <= transactionDateTo);
    const accountMatch = !transactionAccountId || t.item_account_ids.includes(String(transactionAccountId));
    const memberMatch = !transactionMemberId || String(t.member_id || '') === String(transactionMemberId);
    const amountMatch = (minPaise === null || t.item_amount >= minPaise) &&
      (maxPaise === null || t.item_amount <= maxPaise);
    return categoryMatch && dateMatch && accountMatch && memberMatch && amountMatch &&
      (!q || t.item_search.includes(q));
  };
  const matchingItems = [...transactionItems,...transferItems,...savingsItems].filter(matchesOtherFilters);
  const counts = {
    all:matchingItems.length,
    income:matchingItems.filter(t=>t.item_type==='income').length,
    expense:matchingItems.filter(t=>t.item_type==='expense').length,
    transfer:matchingItems.filter(t=>t.item_type==='transfer').length
  };
  const filtered = matchingItems.filter(t => transactionFilter === 'all' || t.item_type === transactionFilter)
    .sort((a,b) => b.item_date.localeCompare(a.item_date) || Number(b.id)-Number(a.id));

  const grouped = {};
  filtered.forEach(t => {
    const key = t.item_date || 'তারিখ নেই';
    (grouped[key] ||= []).push(t);
  });

  const renderItem = t => {
    const isIncome = t.item_type === 'income';
    const isTransfer = t.item_type === 'transfer';
    const label = isTransfer ? 'ট্রান্সফার' : isIncome ? 'আয়' : 'ব্যয়';
    const title = isTransfer
      ? `${esc(t.from_name || 'অ্যাকাউন্ট')} → ${esc(t.to_name || 'অ্যাকাউন্ট')}`
      : esc(t.title || t.category_name || label);
    const sub = isTransfer
      ? `${esc(t.note || 'অ্যাকাউন্টের মধ্যে টাকা স্থানান্তর')}`
      : `${esc(t.category_name || 'অন্যান্য')} · ${esc(t.account_name || 'অ্যাকাউন্ট')}${t.member_name ? ' · '+esc(t.member_name) : ''}`;
    const amountClass = isTransfer ? 'transfer' : isIncome ? 'income' : 'expense';
    const sign = isIncome ? '+' : isTransfer ? '⇄' : '−';
    return `
      <article class="tx-item ${amountClass}">
        <button type="button" class="tx-main" data-tx-detail="${t.id}" data-tx-kind="${t.item_type}">
          <span class="tx-icon ${amountClass}">${isIncome?'↙':isTransfer?'⇄':'↗'}</span>
          <span class="tx-copy"><strong>${title}</strong><small>${sub}</small></span>
          <span class="tx-amount ${amountClass}">${sign}${money(t.item_amount)}</span>
          <span class="tx-chevron">›</span>
        </button>
        <div class="tx-detail" id="tx-detail-${t.item_type}-${t.id}" hidden>
          <div><span>ধরন</span><b>${label}</b></div>
          <div><span>তারিখ</span><b>${dateText(t.item_date)}</b></div>
          ${isTransfer ? `
            <div><span>যে অ্যাকাউন্ট থেকে</span><b>${esc(t.from_name || '—')}</b></div>
            <div><span>যে অ্যাকাউন্টে</span><b>${esc(t.to_name || '—')}</b></div>
            <div><span>বিবরণ</span><b>${esc(t.note || 'নেই')}</b></div>
            ${t.item_source==='savings'
              ? `<div><span>সঞ্চয়ের লক্ষ্য</span><b>${esc(t.goal_title || 'সঞ্চয়')}</b></div><div><span>অ্যাকাউন্ট</span><b>${esc(t.account_name || '—')}</b></div><div><span>নোট</span><b>${esc(t.note || 'নেই')}</b></div>`
              : `<div class="tx-actions"><button data-transfer-edit="${t.id}">সম্পাদনা</button><button class="danger-action" data-transfer-delete="${t.id}">মুছুন</button></div>`}
          ` : `
            <div><span>ক্যাটাগরি</span><b>${esc(t.category_name || 'অন্যান্য')}</b></div>
            <div><span>অ্যাকাউন্ট</span><b>${esc(t.account_name || '—')}</b></div>
            <div><span>পরিবারের সদস্য</span><b>${esc(t.member_name || 'যৌথ/সাধারণ')}</b></div>
            <div><span>নোট</span><b>${esc(t.note || 'নেই')}</b></div>
            <div class="tx-actions"><button data-edit="${t.id}">সম্পাদনা</button><button class="danger-action" data-delete="${t.id}">মুছুন</button></div>
          `}
        </div>
      </article>`;
  };

  render('লেনদেন', `
    <style>
      .tx-page{display:flex;flex-direction:column;gap:10px}
      .tx-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
      .tx-stat{min-width:0;padding:8px 7px;border:1px solid #fff;border-radius:13px;box-shadow:0 3px 9px #183c7018;display:grid;grid-template-columns:34px minmax(0,1fr);column-gap:6px;align-items:center}
      .tx-stat img{width:32px;height:32px;object-fit:contain;grid-row:1 / span 2}
      .tx-stat span{align-self:end}
      .tx-stat b{align-self:start}
      .tx-stat span{display:block;font-size:10px;font-weight:850;color:#203b5e}
      .tx-stat b{display:block;margin-top:4px;font-size:clamp(11px,3.1vw,15px);font-weight:950;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .tx-stat.income{background:linear-gradient(145deg,#d8ffe5,#a8f0c1);color:#087542}
      .tx-stat.expense{background:linear-gradient(145deg,#ffe0e2,#ffc3cb);color:#b72e42}
      .tx-stat.transfer{background:linear-gradient(145deg,#e3eaff,#c6d8ff);color:#174b9b}
      .tx-toolbar{display:flex;gap:7px;align-items:center}
      .tx-search{flex:1;min-width:0;position:relative}
      .tx-search input{width:100%;height:42px;margin:0;padding:9px 11px 9px 35px!important;border:1px solid #d9e5f5!important;border-radius:12px!important;background:#fff!important;font-size:12px;font-weight:650}
      .tx-search:before{content:'⌕';position:absolute;left:12px;top:5px;font-size:25px;color:#1769d2}
      .tx-filter-toggle{height:42px;padding:0 12px;border:1px solid #cbdcf5;border-radius:12px;background:#fff;color:#123c78;font-size:12px;font-weight:900;white-space:nowrap}
      .tx-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;padding:4px;background:#e4edfa;border-radius:12px}
      .tx-tabs button{padding:8px 2px;border:0;border-radius:9px;background:transparent;color:#284568;font-size:11px;font-weight:900}
      .tx-tabs button.selected{background:linear-gradient(145deg,#155fc0,#073c91);color:#fff;box-shadow:0 3px 8px #124d9c38}
      .tx-tabs .tx-tab-icon{font-size:13px;margin-right:3px}
      .tx-datebar{display:grid;grid-template-columns:minmax(0,.78fr) minmax(0,1.42fr);align-items:center;gap:7px;padding:8px;border:1px solid #dce8f8;border-radius:12px;background:#fff;box-shadow:0 2px 7px #183c7010}
      .tx-date-preset{height:39px;min-width:0;width:100%;padding:5px 7px;border:1px solid #dce5f2;border-radius:9px;background:#f5f9ff;color:#173b70;font-size:11px;font-weight:900}
      .tx-date-range{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:5px}
      .tx-date-field{min-width:0;display:flex;align-items:center;gap:3px;padding:0 4px;border:1px solid #dce5f2;border-radius:9px;background:#fff;color:#1769d2}
      .tx-date-field span{font-size:10px;flex:none}
      .tx-date-field input{width:100%;min-width:0;height:35px;padding:0;border:0;background:transparent;color:#17365f;font-size:9px;font-weight:800}
      .tx-filter-panel{padding:10px;border:1px solid #dce8f8;border-radius:13px;background:#fff;box-shadow:0 3px 10px #183c7010}
      .tx-filter-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
      .tx-filter-grid label{display:block;min-width:0;color:#274466;font-size:10px;font-weight:850}
      .tx-filter-grid input,.tx-filter-grid select{width:100%;height:37px;margin-top:4px;padding:6px 7px;border:1px solid #dce5f2;border-radius:9px;background:#f8fbff;color:#17365f;font-size:11px;font-weight:700}
      .tx-filter-actions{display:flex;justify-content:flex-end;gap:7px;margin-top:9px}
      .tx-filter-actions button,.tx-add-actions button{border:0;border-radius:9px;padding:8px 11px;font-size:11px;font-weight:900}
      .tx-reset{background:#edf2f8;color:#405875}.tx-apply{background:#0d4da5;color:#fff}
      .tx-day{margin:2px 0 5px;display:flex;align-items:center;justify-content:space-between;color:#173a6c;font-size:12px;font-weight:950}
      .tx-day small{color:#70819a;font-size:10px;font-weight:800}
      .tx-item{margin-bottom:6px;border:1px solid #e4ecf7;border-radius:13px;background:#fff;box-shadow:0 2px 8px #173d700c;overflow:hidden}
      .tx-main{display:flex;align-items:center;gap:8px;width:100%;padding:9px 8px;border:0;background:transparent;text-align:left}
      .tx-icon{width:34px;height:34px;flex:none;display:grid;place-items:center;border-radius:11px;font-size:19px;font-weight:950}
      .tx-icon.income{background:#e0f8e9;color:#0a8b50}.tx-icon.expense{background:#fff0e9;color:#d45b42}.tx-icon.transfer{background:#e8efff;color:#245bb0}
      .tx-copy{flex:1;min-width:0}.tx-copy strong{display:block;color:#122f59;font-size:12px;font-weight:950;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .tx-copy small{display:block;margin-top:3px;color:#6c7f99;font-size:9px;font-weight:750;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .tx-amount{flex:none;font-size:11px;font-weight:950;white-space:nowrap}.tx-amount.income{color:#07834b}.tx-amount.expense{color:#c83d4e}.tx-amount.transfer{color:#2058ad}
      .tx-chevron{flex:none;color:#8293aa;font-size:22px;font-weight:800}
      .tx-detail{padding:8px 10px 9px;border-top:1px solid #edf2f8;background:#f8fbff}
      .tx-detail[hidden]{display:none}
      .tx-detail>div:not(.tx-actions){display:flex;justify-content:space-between;gap:10px;padding:4px 0;font-size:10px}
      .tx-detail span{color:#71829a;font-weight:700}.tx-detail b{color:#1a365e;text-align:right;font-weight:900}
      .tx-actions{display:flex;justify-content:flex-end;gap:7px;margin-top:7px}
      .tx-actions button{border:0;border-radius:8px;padding:6px 10px;background:#e6efff;color:#164b96;font-size:10px;font-weight:900}
      .tx-actions .danger-action{background:#ffeaec;color:#bd3447}
      .tx-empty{padding:22px 10px;text-align:center;border:1px dashed #cbd9ec;border-radius:13px;background:#fff;color:#6b7e98;font-size:12px;font-weight:800}
      @media(max-width:360px){.tx-stat{padding:8px 5px}.tx-stat span{font-size:9px}.tx-copy strong{font-size:11px}.tx-amount{font-size:10px}}
    </style>
    <section class="tx-page">
      <div class="tx-summary">
        <div class="tx-stat income"><img src="${incomeWalletIcon}" alt=""><span>মোট আয়</span><b>${money(incomeTotal)}</b></div>
        <div class="tx-stat expense"><img src="${expenseWalletIcon}" alt=""><span>মোট ব্যয়</span><b>${money(expenseTotal)}</b></div>
        <div class="tx-stat transfer"><img src="${transferIcon}" alt=""><span>ট্রান্সফার</span><b>${money(transferTotal)}</b></div>
      </div>
      <div class="tx-toolbar">
        <div class="tx-search"><input id="transactionSearch" placeholder="লেনদেন খুঁজুন..." value="${esc(transactionSearchQuery)}"></div>
        <button type="button" class="tx-filter-toggle" id="txFilterToggle">☷ ফিল্টার</button>
      </div>
      <div class="tx-tabs">
        <button data-filter="all" class="${transactionFilter==='all'?'selected':''}"><span class="tx-tab-icon">▦</span>সব (${counts.all})</button>
        <button data-filter="income" class="${transactionFilter==='income'?'selected':''}"><span class="tx-tab-icon">↙</span>আয় (${counts.income})</button>
        <button data-filter="expense" class="${transactionFilter==='expense'?'selected':''}"><span class="tx-tab-icon">↗</span>ব্যয় (${counts.expense})</button>
        <button data-filter="transfer" class="${transactionFilter==='transfer'?'selected':''}"><span class="tx-tab-icon">⇄</span>Transfer (${counts.transfer})</button>
      </div>
      <div class="tx-datebar">
        <select id="txDatePreset" class="tx-date-preset">
          <option value="month" ${transactionDatePreset==='month'?'selected':''}>▦ এই মাস</option>
          <option value="lastMonth" ${transactionDatePreset==='lastMonth'?'selected':''}>গত মাস</option>
          <option value="year" ${transactionDatePreset==='year'?'selected':''}>এই বছর</option>
          <option value="all" ${transactionDatePreset==='all'?'selected':''}>সব সময়</option>
          <option value="custom" ${transactionDatePreset==='custom'?'selected':''}>নিজের তারিখ নির্বাচন</option>
        </select>
        <div class="tx-date-range">
          <label class="tx-date-field"><span>▣</span><input id="txDateFrom" type="date" aria-label="শুরুর তারিখ" value="${esc(transactionDateFrom)}"></label>
          <label class="tx-date-field"><span>▣</span><input id="txDateTo" type="date" aria-label="শেষ তারিখ" value="${esc(transactionDateTo)}"></label>
        </div>
      </div>
      <section class="tx-filter-panel" id="txFilterPanel" hidden>
        <div class="tx-filter-grid">
          <label>অ্যাকাউন্ট<select id="txAccount"><option value="">সব অ্যাকাউন্ট</option>${accounts.map(a=>`<option value="${a.id}" ${String(transactionAccountId)===String(a.id)?'selected':''}>${esc(a.name)}</option>`).join('')}</select></label>
          <label>ক্যাটাগরি<select id="txCategory"><option value="">সব ক্যাটাগরি</option>${categories.map(c=>`<option value="${c.id}" ${String(transactionCategoryId)===String(c.id)?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
          <label>পরিবারের সদস্য<select id="txMember"><option value="">সব সদস্য</option>${members.map(m=>`<option value="${m.id}" ${String(transactionMemberId)===String(m.id)?'selected':''}>${esc(m.name)}</option>`).join('')}</select></label>
          <label>সর্বনিম্ন টাকা (₹)<input id="txMinAmount" type="number" min="0" step="0.01" placeholder="0.00" value="${esc(transactionAmountMin)}"></label>
          <label>সর্বোচ্চ টাকা (₹)<input id="txMaxAmount" type="number" min="0" step="0.01" placeholder="যেকোনো" value="${esc(transactionAmountMax)}"></label>
        </div>
        <div class="tx-filter-actions"><button type="button" class="tx-reset" id="txReset">রিসেট</button><button type="button" class="tx-apply" id="txApply">প্রয়োগ করুন</button></div>
      </section>
      <div class="tx-list">
        ${Object.keys(grouped).length ? Object.entries(grouped).map(([date,items])=>`
          <section class="tx-date-group">
            <div class="tx-day"><span>${dateText(date)}</span><small>${items.length} টি লেনদেন</small></div>
            ${items.map(renderItem).join('')}
          </section>
        `).join('') : `<div class="tx-empty">📭<br>কোনো লেনদেন পাওয়া যায়নি</div>`}
      </div>
    </section>
  `);

  $('txFilterToggle')?.addEventListener('click', () => {
    const panel = $('txFilterPanel');
    if (panel) panel.hidden = !panel.hidden;
  });
  document.querySelectorAll('.tx-tabs [data-filter]').forEach(b => b.addEventListener('click', () => {
    transactionFilter = b.dataset.filter;
    transactionsPage();
  }));
  $('txDatePreset')?.addEventListener('change', e => {
    const preset = e.target.value;
    transactionDatePreset = preset;
    const now = new Date();
    const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    if (preset === 'month') {
      transactionDateFrom = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`;
      transactionDateTo = today();
    } else if (preset === 'lastMonth') {
      transactionDateFrom = iso(new Date(now.getFullYear(), now.getMonth()-1, 1));
      transactionDateTo = iso(new Date(now.getFullYear(), now.getMonth(), 0));
    } else if (preset === 'year') {
      transactionDateFrom = `${now.getFullYear()}-01-01`;
      transactionDateTo = today();
    } else if (preset === 'all') {
      transactionDateFrom = '';
      transactionDateTo = '';
    }
    transactionsPage();
  });
  $('txDateFrom')?.addEventListener('change', () => { transactionDatePreset='custom'; transactionsPage(); });
  $('txDateTo')?.addEventListener('change', () => { transactionDatePreset='custom'; transactionsPage(); });
  $('transactionSearch')?.addEventListener('input', e => {
    transactionSearchQuery = e.target.value;
    const value = e.target.value.trim().toLowerCase();
    document.querySelectorAll('.tx-item').forEach(card => {
      card.hidden = value && !card.textContent.toLowerCase().includes(value);
    });
    document.querySelectorAll('.tx-date-group').forEach(group => {
      group.hidden = !group.querySelector('.tx-item:not([hidden])');
    });
  });
  $('txApply')?.addEventListener('click', () => {
    transactionAccountId = $('txAccount')?.value || '';
    transactionCategoryId = $('txCategory')?.value || '';
    transactionMemberId = $('txMember')?.value || '';
    transactionAmountMin = $('txMinAmount')?.value || '';
    transactionAmountMax = $('txMaxAmount')?.value || '';
    transactionsPage();
  });
  $('txReset')?.addEventListener('click', () => {
    transactionAccountId = ''; transactionCategoryId = '';
    transactionMemberId = ''; transactionAmountMin = ''; transactionAmountMax = '';
    transactionsPage();
  });
  document.querySelectorAll('[data-tx-detail]').forEach(b => b.addEventListener('click', () => {
    const id = `tx-detail-${b.dataset.txKind}-${b.dataset.txDetail}`;
    const detail = $(id);
    if (detail) detail.hidden = !detail.hidden;
  }));
  bindActions();
  document.querySelectorAll('[data-transfer-edit]').forEach(b => b.addEventListener('click', () => editTransfer(Number(b.dataset.transferEdit))));
  document.querySelectorAll('[data-transfer-delete]').forEach(b => b.addEventListener('click', () => deleteTransfer(Number(b.dataset.transferDelete))));
}
/* রিসাইকেল বিন */
async function deleteTransaction(id) {
  const t = await first(
    'SELECT * FROM transactions WHERE id=? AND is_deleted=0',
    [id]
  );
  if (!t || !confirm('এই লেনদেন রিসাইকেল বিনে পাঠাবেন?')) return;
  if(t.transaction_type==='income') {
    const account=await first('SELECT current_balance_paise FROM accounts WHERE id=?',[Number(t.account_id)]);
    if(Number(account?.current_balance_paise||0)<Number(t.amount_paise||0))
      return alert('এই আয়টি বাতিল করলে অ্যাকাউন্টের ব্যালান্স ঋণাত্মক হবে। আগে প্রয়োজনীয় টাকা অ্যাকাউন্টে ফেরত আনুন।');
  }

  try {
    const balanceEffect = t.transaction_type === 'income'
      ? -Number(t.amount_paise) : Number(t.amount_paise);

    await db.executeSet([
      {
        statement: "INSERT INTO recycle_bin(original_table,original_id,record_data) VALUES('transactions',?,?)",
        values: [id, JSON.stringify(t)]
      },
      {
        statement: 'UPDATE transactions SET is_deleted=1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND is_deleted=0',
        values: [id]
      },
      {
        statement: 'UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=?',
        values: [balanceEffect, Number(t.account_id)]
      }
    ], true);

    alert('রিসাইকেল বিনে পাঠানো হয়েছে।');
    await transactionsPage();
  } catch (error) {
    console.error('deleteTransaction failed:', error);
    alert('মুছতে সমস্যা: ' + error.message);
  }
}

async function recycleBinPage() {
  const deleted=await rows(
    "SELECT * FROM recycle_bin WHERE original_table IN ('transactions','savings_goals') ORDER BY deleted_at DESC,id DESC"
  );

  render('রিসাইকেল বিন',
    deleted.length
      ? deleted.map(item=>{
          let r={};
          try { r=JSON.parse(item.record_data); } catch {}
          if(item.original_table==='savings_goals'){
            return `
              <article class="transaction-card">
                <div class="transaction-card-main">
                  <div class="transaction-card-icon expense">🎯</div>
                  <div class="transaction-card-info"><strong>${esc(r.title||'সঞ্চয়ের লক্ষ্য')}</strong><small>সঞ্চয়ের লক্ষ্য · ${dateText(item.deleted_at?.slice(0,10))}</small></div>
                  <strong>${money(r.target_amount_paise)}</strong>
                </div>
                <div class="transaction-actions">
                  <button data-restore-goal="${item.id}">ফিরিয়ে আনুন</button>
                  <button class="danger-action" data-permanent-goal="${item.id}">স্থায়ীভাবে মুছুন</button>
                </div>
              </article>`;
          }
          return `
            <article class="transaction-card">
              <div class="transaction-card-main">
                <div class="transaction-card-icon expense">♲</div>
                <div class="transaction-card-info"><strong>${esc(r.title||'লেনদেন')}</strong><small>${dateText(r.transaction_date)}</small></div>
                <strong>${money(r.amount_paise)}</strong>
              </div>
              <div class="transaction-actions">
                <button data-restore="${item.id}">ফিরিয়ে আনুন</button>
                <button class="danger-action" data-permanent="${item.id}">স্থায়ীভাবে মুছুন</button>
              </div>
            </article>`;
        }).join('')
      : emptyState('রিসাইকেল বিন খালি'),
    true
  );

  document.querySelectorAll('[data-restore]').forEach(b=>
    b.addEventListener('click',()=>restoreTransaction(Number(b.dataset.restore)))
  );
  document.querySelectorAll('[data-permanent]').forEach(b=>
    b.addEventListener('click',()=>permanentlyDelete(Number(b.dataset.permanent)))
  );
  document.querySelectorAll('[data-restore-goal]').forEach(b=>
    b.addEventListener('click',()=>restoreSavingsGoal(Number(b.dataset.restoreGoal)))
  );
  document.querySelectorAll('[data-permanent-goal]').forEach(b=>
    b.addEventListener('click',()=>permanentlyDeleteSavingsGoal(Number(b.dataset.permanentGoal)))
  );
}

async function restoreSavingsGoal(id) {
  const item=await first("SELECT * FROM recycle_bin WHERE id=? AND original_table='savings_goals'",[id]);
  if(!item)return;
  try{
    const goal=await first('SELECT id FROM savings_goals WHERE id=?',[item.original_id]);
    if(!goal)throw new Error('লক্ষ্যের মূল রেকর্ড পাওয়া যায়নি; ইতিহাস নিরাপদ রাখতে Restore বন্ধ রাখা হয়েছে।');
    await db.executeSet([
      {statement:'UPDATE savings_goals SET is_active=1,updated_at=CURRENT_TIMESTAMP WHERE id=?',values:[item.original_id]},
      {statement:'DELETE FROM recycle_bin WHERE id=?',values:[id]}
    ],true);
    alert('সঞ্চয়ের লক্ষ্য ও তার ইতিহাস ফিরিয়ে আনা হয়েছে।');
    await recycleBinPage();
  }catch(error){console.error(error);alert('লক্ষ্য ফিরিয়ে আনা যায়নি: '+error.message);}
}

async function permanentlyDeleteSavingsGoal(id) {
  if(!confirm('এই সঞ্চয়ের লক্ষ্য ও তার সম্পূর্ণ জমা-তোলার ইতিহাস স্থায়ীভাবে মুছে ফেলবেন?'))return;
  const item=await first("SELECT * FROM recycle_bin WHERE id=? AND original_table='savings_goals'",[id]);
  if(!item)return;
  try{
    await db.executeSet([
      {statement:'DELETE FROM savings_goal_transactions WHERE goal_id=?',values:[item.original_id]},
      {statement:'DELETE FROM savings_goals WHERE id=? AND is_active=0',values:[item.original_id]},
      {statement:'DELETE FROM recycle_bin WHERE id=?',values:[id]}
    ],true);
    alert('সঞ্চয়ের লক্ষ্য ও তার ইতিহাস স্থায়ীভাবে মুছে ফেলা হয়েছে।');
    await recycleBinPage();
  }catch(error){console.error(error);alert('স্থায়ীভাবে মুছতে সমস্যা হয়েছে: '+error.message);}
}

async function restoreTransaction(id) {
  const item = await first(
    "SELECT * FROM recycle_bin WHERE id=? AND original_table='transactions'",
    [id]
  );
  if (!item) return;

  try {
    const r = JSON.parse(item.record_data);
    if (!r?.account_id || !r?.amount_paise || !['income', 'expense'].includes(r.transaction_type)) {
      throw new Error('Backup record-এর তথ্য সঠিক নয়।');
    }

    const balanceEffect = r.transaction_type === 'income'
      ? Number(r.amount_paise) : -Number(r.amount_paise);
    if(balanceEffect<0) {
      const account=await first('SELECT current_balance_paise FROM accounts WHERE id=?',[Number(r.account_id)]);
      if(Number(account?.current_balance_paise||0)<Number(r.amount_paise))
        throw new Error('এই খরচ ফিরিয়ে আনতে অ্যাকাউন্টে পর্যাপ্ত ব্যালান্স নেই।');
    }

    await db.executeSet([
      {
        statement: 'UPDATE transactions SET is_deleted=0,updated_at=CURRENT_TIMESTAMP WHERE id=? AND is_deleted=1',
        values: [item.original_id]
      },
      {
        statement: 'UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=?',
        values: [balanceEffect, Number(r.account_id)]
      },
      {
        statement: 'DELETE FROM recycle_bin WHERE id=?',
        values: [id]
      }
    ], true);

    alert('লেনদেন ফিরিয়ে আনা হয়েছে।');
    await recycleBinPage();
  } catch (error) {
    console.error('restoreTransaction failed:', error);
    alert('Restore করা যায়নি: ' + error.message);
  }
}

async function permanentlyDelete(id) {
  if (!confirm('এই লেনদেন স্থায়ীভাবে মুছে ফেলবেন?')) return;

  const item = await first(
    "SELECT * FROM recycle_bin WHERE id=? AND original_table='transactions'",
    [id]
  );
  if (!item) return;

  try {
    await db.executeSet([
      {
        statement: 'DELETE FROM transactions WHERE id=? AND is_deleted=1',
        values: [item.original_id]
      },
      {
        statement: 'DELETE FROM recycle_bin WHERE id=?',
        values: [id]
      }
    ], true);

    alert('স্থায়ীভাবে মুছে ফেলা হয়েছে।');
    await recycleBinPage();
  } catch (error) {
    console.error('permanentlyDelete failed:', error);
    alert('স্থায়ীভাবে মুছতে সমস্যা হয়েছে: ' + error.message);
  }
}

/* ফান্ড ট্রান্সফার: একই ডেটাবেস ট্রান্সফ্যাকশনে হিসাব ও রেকর্ড আপডেট */
async function transferPage() {
  const transfers = await rows(`
    SELECT f.*, a.name AS from_name, b.name AS to_name
    FROM fund_transfers f
    JOIN accounts a ON a.id=f.from_account_id
    JOIN accounts b ON b.id=f.to_account_id
    ORDER BY f.transfer_date DESC, f.id DESC
  `);

  const total = transfers.reduce((sum, item) => sum + Number(item.amount_paise || 0), 0);

  render('ফান্ড ট্রান্সফার', `
    <section class="balance-card">
      <span>মোট ট্রান্সফার</span>
      <h1>${money(total)}</h1>
      <div class="balance-footer">
        <span>মোট ${transfers.length} টি ট্রান্সফার</span>
        <span>অ্যাকাউন্টের মধ্যে টাকা স্থানান্তর</span>
      </div>
    </section>

    <section class="section">
      <div class="section-heading">
        <h3>নতুন ফান্ড ট্রান্সফার</h3>
      </div>
      <button class="save-btn" type="button" id="newTransfer">＋ ট্রান্সফার করুন</button>
    </section>

    <section class="section">
      <div class="section-heading"><h3>ট্রান্সফারের ইতিহাস</h3></div>
      <div class="transaction-list">
        ${transfers.map(t => `
          <article class="transaction-card">
            <div class="transaction-card-main">
              <div class="transaction-card-icon income">⇄</div>
              <div class="transaction-card-info">
                <strong>${esc(t.from_name)} → ${esc(t.to_name)}</strong>
                <small>${dateText(t.transfer_date)}${t.note ? ' · ' + esc(t.note) : ''}</small>
              </div>
              <strong class="transaction-amount">${money(t.amount_paise)}</strong>
            </div>
            <div class="transaction-actions">
              <button data-transfer-edit="${t.id}">সম্পাদনা</button>
              <button class="danger-action" data-transfer-delete="${t.id}">মুছুন</button>
            </div>
          </article>
        `).join('') || emptyState('এখনও কোনো ট্রান্সফার হয়নি', 'নতুন ট্রান্সফার করলে এখানে দেখা যাবে।')}
      </div>
    </section>
  `, true);

  $('newTransfer')?.addEventListener('click', () => transferForm());
  document.querySelectorAll('[data-transfer-edit]').forEach(button =>
    button.addEventListener('click', () => editTransfer(Number(button.dataset.transferEdit)))
  );
  document.querySelectorAll('[data-transfer-delete]').forEach(button =>
    button.addEventListener('click', () => deleteTransfer(Number(button.dataset.transferDelete)))
  );
}

async function transferForm(transfer = null) {
  editingTransferId = transfer?.id || null;

  const accounts = await activeAccounts();
  if (accounts.length < 2) {
    editingTransferId = null;
    alert('ফান্ড ট্রান্সফারের জন্য অন্তত ২টি সক্রিয় অ্যাকাউন্ট প্রয়োজন।');
    return accountsPage();
  }

  const options = accounts.map(account => `
    <option value="${account.id}">${esc(account.name)} — ${money(account.current_balance_paise)}</option>
  `).join('');

  render(transfer ? 'ফান্ড ট্রান্সফার সম্পাদনা' : 'নতুন ফান্ড ট্রান্সফার', `
    <form class="entry-form" id="transferForm">
      <label>যে অ্যাকাউন্ট থেকে টাকা যাবে</label>
      <select id="transferFrom" required>${options}</select>

      <label>যে অ্যাকাউন্টে টাকা যাবে</label>
      <select id="transferTo" required>${options}</select>

      <label>পরিমাণ (₹)</label>
      <input id="transferAmount" type="number" min="0.01" step="0.01"
        placeholder="যেমন 100.00" required
        value="${transfer ? (Number(transfer.amount_paise) / 100).toFixed(2) : ''}">

      <label>তারিখ</label>
      <input id="transferDate" type="date" required
        value="${transfer?.transfer_date || today()}">

      <label>বিবরণ (ঐচ্ছিক)</label>
      <textarea id="transferNote" rows="3" placeholder="যেমন: নগদ থেকে ব্যাংকে জমা">${esc(transfer?.note || '')}</textarea>

      <button class="save-btn" type="submit">ট্রান্সফার সংরক্ষণ করুন</button>
      <button class="text-action" type="button" id="cancelTransfer">বাতিল</button>
    </form>
  `, true);

  if (transfer) {
    $('transferFrom').value = String(transfer.from_account_id);
    $('transferTo').value = String(transfer.to_account_id);
  }

  $('cancelTransfer')?.addEventListener('click', transferPage);
  $('transferForm')?.addEventListener('submit', saveTransfer);
}

async function saveTransfer(event) {
  event.preventDefault();

  const fromId = Number($('transferFrom').value);
  const toId = Number($('transferTo').value);
  const amount = toPaise($('transferAmount').value);
  const date = $('transferDate').value || today();
  const note = $('transferNote').value.trim();

  if (!fromId || !toId || fromId === toId) {
    return alert('আলাদা উৎস ও গন্তব্য অ্যাকাউন্ট নির্বাচন করুন।');
  }
  if (amount === null || amount <= 0) {
    return alert('সঠিক ট্রান্সফারের পরিমাণ লিখুন।');
  }

  try {
    const fromAccount = await first(
      'SELECT * FROM accounts WHERE id=? AND is_active=1', [fromId]
    );
    const toAccount = await first(
      'SELECT * FROM accounts WHERE id=? AND is_active=1', [toId]
    );
    if (!fromAccount || !toAccount) {
      return alert('উৎস ও গন্তব্য—দুটি অ্যাকাউন্টই সক্রিয় থাকতে হবে।');
    }

    let old = null;
    if (editingTransferId) {
      old = await first('SELECT * FROM fund_transfers WHERE id=?', [editingTransferId]);
      if (!old) throw new Error('পুরোনো ট্রান্সফার পাওয়া যায়নি।');
    }

    // সম্পাদনার সময় পুরোনো ট্রান্সফার আগে উল্টে দেওয়ার পর উৎস অ্যাকাউন্টে
    // যে ব্যালেন্স থাকবে, সেটিই পর্যাপ্ত কি না যাচাই করুন।
    const available = Number(fromAccount.current_balance_paise || 0) +
      (old && Number(old.from_account_id) === fromId ? Number(old.amount_paise) : 0) -
      (old && Number(old.to_account_id) === fromId ? Number(old.amount_paise) : 0);
    if (available < amount) {
      return alert('এই অ্যাকাউন্টে পর্যাপ্ত ব্যালেন্স নেই।');
    }
    if(old && Number(old.to_account_id)!==fromId) {
      const oldDestination=await first('SELECT current_balance_paise FROM accounts WHERE id=?',[Number(old.to_account_id)]);
      if(Number(oldDestination?.current_balance_paise||0)<Number(old.amount_paise||0))
        return alert('পুরোনো ট্রান্সফার পরিবর্তন করলে আগের গন্তব্য অ্যাকাউন্টের ব্যালান্স ঋণাত্মক হবে। আগে প্রয়োজনীয় টাকা ফেরত আনুন।');
    }

    const statements = [];
    if (old) {
      statements.push(
        { statement: 'UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=?', values: [Number(old.amount_paise), Number(old.from_account_id)] },
        { statement: 'UPDATE accounts SET current_balance_paise=current_balance_paise-? WHERE id=?', values: [Number(old.amount_paise), Number(old.to_account_id)] },
        { statement: 'UPDATE accounts SET current_balance_paise=current_balance_paise-? WHERE id=?', values: [amount, fromId] },
        { statement: 'UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=?', values: [amount, toId] },
        { statement: 'UPDATE fund_transfers SET from_account_id=?,to_account_id=?,amount_paise=?,note=?,transfer_date=? WHERE id=?', values: [fromId, toId, amount, note, date, editingTransferId] }
      );
    } else {
      statements.push(
        { statement: 'UPDATE accounts SET current_balance_paise=current_balance_paise-? WHERE id=?', values: [amount, fromId] },
        { statement: 'UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=?', values: [amount, toId] },
        { statement: 'INSERT INTO fund_transfers(from_account_id,to_account_id,amount_paise,note,transfer_date) VALUES(?,?,?,?,?)', values: [fromId, toId, amount, note, date] }
      );
    }

    await db.executeSet(statements, true);
    editingTransferId = null;
    alert(old ? 'ট্রান্সফার আপডেট হয়েছে।' : 'ফান্ড ট্রান্সফার সফল হয়েছে।');
    await transferPage();
  } catch (error) {
    console.error(error);
    alert('ট্রান্সফার সংরক্ষণ করা যায়নি: ' + error.message);
  }
}

async function editTransfer(id) {
  const transfer = await first('SELECT * FROM fund_transfers WHERE id=?', [id]);
  if (!transfer) return alert('ট্রান্সফার পাওয়া যায়নি।');
  await transferForm(transfer);
}

async function deleteTransfer(id) {
  const transfer = await first('SELECT * FROM fund_transfers WHERE id=?', [id]);
  if (!transfer) return alert('ট্রান্সফার পাওয়া যায়নি।');
  if (!confirm('এই ট্রান্সফার মুছে ফেলবেন? দুই অ্যাকাউন্টের ব্যালেন্স আগের অবস্থায় ফিরবে।')) return;
  const destination = await first('SELECT current_balance_paise FROM accounts WHERE id=?',[Number(transfer.to_account_id)]);
  if(Number(destination?.current_balance_paise||0)<Number(transfer.amount_paise||0)) {
    return alert('এই ট্রান্সফার বাতিল করলে গন্তব্য অ্যাকাউন্টের ব্যালান্স ঋণাত্মক হবে। আগে ওই অ্যাকাউন্টে প্রয়োজনীয় টাকা ফেরত আনুন।');
  }

  try {
    await db.executeSet([
      { statement: 'UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=?', values: [Number(transfer.amount_paise), Number(transfer.from_account_id)] },
      { statement: 'UPDATE accounts SET current_balance_paise=current_balance_paise-? WHERE id=?', values: [Number(transfer.amount_paise), Number(transfer.to_account_id)] },
      { statement: 'DELETE FROM fund_transfers WHERE id=?', values: [id] }
    ], true);
    alert('ট্রান্সফার মুছে ফেলা হয়েছে।');
    await transferPage();
  } catch (error) {
    console.error(error);
    alert('ট্রান্সফার মুছতে সমস্যা হয়েছে: ' + error.message);
  }
}

/* অ্যাকাউন্ট */

/* নগদ ও ব্যাঙ্কের পৃথক অ্যাকাউন্ট ব্যালান্স এবং পূর্ণ লেনদেন ইতিহাস */
async function accountHistoryPage(accountTypeFilter) {
  const type = accountTypeFilter === 'bankHistory' ? 'bank' : 'cash';
  const pageTitle = type === 'cash' ? 'নগদ' : 'ব্যাঙ্ক';
  const [accountList, transactions, transfers, savings] = await Promise.all([
    rows(`SELECT id,name,current_balance_paise,is_active FROM accounts
      WHERE account_type=? AND is_active=1 ORDER BY id`, [type]),
    rows(`SELECT t.*,a.name AS account_name,c.name AS category_name
      FROM transactions t
      JOIN accounts a ON a.id=t.account_id
      LEFT JOIN categories c ON c.id=t.category_id
      WHERE a.account_type=? AND t.is_deleted=0
      ORDER BY t.transaction_date DESC,t.id DESC`, [type]),
    rows(`SELECT f.*,fa.name AS from_name,fa.account_type AS from_type,
                  ta.name AS to_name,ta.account_type AS to_type
      FROM fund_transfers f
      JOIN accounts fa ON fa.id=f.from_account_id
      JOIN accounts ta ON ta.id=f.to_account_id
      WHERE fa.account_type=? OR ta.account_type=?
      ORDER BY f.transfer_date DESC,f.id DESC`, [type,type]),
    rows(`SELECT st.*,g.title AS goal_title,a.name AS account_name
      FROM savings_goal_transactions st
      JOIN accounts a ON a.id=st.account_id
      LEFT JOIN savings_goals g ON g.id=st.goal_id
      WHERE a.account_type=?
      ORDER BY st.movement_date DESC,st.id DESC`, [type])
  ]);

  const totalBalance = accountList.reduce((sum,a) =>
    sum + Number(a.current_balance_paise || 0), 0);

  const items = [];
  transactions.forEach(t => {
    const income = t.transaction_type === 'income';
    items.push({
      date: String(t.transaction_date || '').slice(0,10),
      id: Number(t.id),
      kind: income ? 'জমা' : 'খরচ',
      title: t.title || t.category_name || (income ? 'আয়' : 'খরচ'),
      detail: [t.account_name,t.category_name,t.note].filter(Boolean).join(' · '),
      amount: (income ? 1 : -1) * Number(t.amount_paise || 0)
    });
  });

  transfers.forEach(t => {
    const incoming = t.to_type === type;
    const outgoing = t.from_type === type;
    if (!incoming && !outgoing) return;
    items.push({
      date: String(t.transfer_date || '').slice(0,10),
      id: 2000000000 + Number(t.id),
      kind: 'ট্রান্সফার',
      title: incoming
        ? `${t.from_name} থেকে টাকা এসেছে`
        : `${t.to_name} এ টাকা পাঠানো হয়েছে`,
      detail: t.note || 'ফান্ড ট্রান্সফার',
      amount: (incoming ? 1 : -1) * Number(t.amount_paise || 0)
    });
  });

  savings.forEach(t => {
    const deposit = t.movement_type === 'deposit';
    items.push({
      date: String(t.movement_date || '').slice(0,10),
      id: 3000000000 + Number(t.id),
      kind: 'সঞ্চয়',
      title: deposit ? 'সঞ্চয়ে জমা' : 'সঞ্চয় থেকে উত্তোলন',
      detail: [t.account_name,t.goal_title,t.note].filter(Boolean).join(' · '),
      amount: (deposit ? -1 : 1) * Number(t.amount_paise || 0)
    });
  });

  items.sort((a,b) => b.date.localeCompare(a.date) || b.id-a.id);

  render(`${pageTitle} লেনদেন`, `
    ${type === 'bank' ? `
      <section class="section">
        <div class="section-heading"><h3>আমার ব্যাঙ্ক অ্যাকাউন্ট</h3><button class="text-action" id="addHistoryAccount">＋ ব্যাঙ্ক যোগ</button></div>
        <div class="transaction-list bank-account-list">
          ${accountList.map(a => `
            <article class="transaction-card" style="padding:9px 11px!important;margin-bottom:8px!important;border-radius:14px!important;">
              <div class="transaction-card-main" style="gap:8px;">
                <div class="transaction-card-icon income" style="width:34px;height:34px;border-radius:10px;font-size:17px;">🏦</div>
                <div class="transaction-card-info" style="flex:1;min-width:0;">
                  <strong style="font-size:13px;">${esc(a.name)}</strong>
                  <small>ব্যাঙ্ক অ্যাকাউন্ট</small>
                </div>
                <strong style="font-size:12px;white-space:nowrap;">${money(a.current_balance_paise)}</strong>
                <button type="button" data-account-edit="${a.id}" style="border:0;background:#edf3ff;color:#2459a4;border-radius:8px;padding:6px 8px;font-size:10px;font-weight:700;white-space:nowrap;">সম্পাদনা</button>
              </div>
            </article>
          `).join('') || emptyState('কোনো সক্রিয় ব্যাঙ্ক অ্যাকাউন্ট নেই')}
        </div>
      </section>
    ` : ''}

    <section class="section">
      <div class="section-heading"><h3>${pageTitle} লেনদেনের ইতিহাস</h3></div>
      <div class="transaction-list">
        ${items.map(item => `
          <article class="transaction-card history-compact-card" style="padding:9px 11px!important;margin-bottom:8px!important;border-radius:15px!important;">
            <div class="transaction-card-main" style="gap:9px!important;">
              <div class="transaction-card-icon ${item.amount >= 0 ? 'income' : 'expense'}" style="width:36px!important;height:36px!important;border-radius:11px!important;font-size:18px!important;">
                ${item.kind === 'ট্রান্সফার' ? '⇄' : item.amount >= 0 ? '↓' : '↑'}
              </div>
              <div class="transaction-card-info" style="min-width:0;">
                <strong style="font-size:13px!important;line-height:1.25!important;font-weight:800!important;">${esc(item.title)}</strong>
                <small style="font-size:10.5px!important;font-weight:700!important;color:#64748b!important;margin-top:3px!important;line-height:1.25!important;">${dateText(item.date)} · ${esc(item.kind)}</small>
              </div>
              <strong class="transaction-amount ${item.amount >= 0 ? 'income' : 'expense'}" style="font-size:12px!important;font-weight:850!important;">
                ${item.amount >= 0 ? '+' : '−'} ${money(Math.abs(item.amount))}
              </strong>
            </div>
            ${item.detail ? `<div class="transaction-note history-compact-note" style="margin:4px 0 0 45px!important;font-size:10.5px!important;line-height:1.25!important;font-weight:700!important;color:#64748b!important;">${esc(item.detail)}</div>` : ''}
          </article>
        `).join('') || emptyState('এখনও কোনো লেনদেন নেই', `${pageTitle} অ্যাকাউন্টে জমা, খরচ বা ট্রান্সফার হলে এখানে দেখা যাবে।`)}
      </div>
    </section>
  `, true);
  if (type === 'bank') {
    $('addHistoryAccount')?.addEventListener('click',()=>accountForm(null,'bank'));
    document.querySelectorAll('[data-account-edit]').forEach(b=>b.addEventListener('click',()=>editAccount(Number(b.dataset.accountEdit))));
  }
}

async function accountsPage() {
  const accounts=await rows(
    'SELECT * FROM accounts ORDER BY is_active DESC,id DESC'
  );

  const total=await first(
    'SELECT COALESCE(SUM(current_balance_paise),0) AS total FROM accounts WHERE is_active=1'
  );

  render('অ্যাকাউন্ট',`
    <section class="balance-card">
      <span>সক্রিয় অ্যাকাউন্টের মোট ব্যালেন্স</span>
      <h1>${money(total?.total)}</h1>
      <div class="balance-footer">
        মোট ${accounts.filter(a=>Number(a.is_active)).length} টি সক্রিয় অ্যাকাউন্ট
      </div>
    </section>

    <section class="section">
      <div class="section-heading">
        <h3>আমার অ্যাকাউন্ট</h3>
        <button class="text-action" id="newAccount">＋ নতুন যোগ</button>
      </div>

      <div class="transaction-list">
        ${accounts.map(a=>`
          <article class="transaction-card">
            <div class="transaction-card-main">
              <div class="transaction-card-icon income">🏦</div>

              <div class="transaction-card-info">
                <strong>${esc(a.name)}</strong>
                <small>
                  ${accountType(a.account_type)} ·
                  ${Number(a.is_active)?'সক্রিয়':'নিষ্ক্রিয়'}
                </small>
              </div>

              <strong>${money(a.current_balance_paise)}</strong>
            </div>

            <div class="transaction-actions">
              ${a.account_type === 'bank' ? `<button data-account-edit="${a.id}">সম্পাদনা</button>` : ''}

              <button data-account-toggle="${a.id}"
                data-status="${a.is_active}">
                ${Number(a.is_active)?'নিষ্ক্রিয় করুন':'সক্রিয় করুন'}
              </button>
            </div>
          </article>
        `).join('')||emptyState('কোনো অ্যাকাউন্ট নেই')}
      </div>
    </section>

    <p class="helper-text">
      অ্যাকাউন্ট নিষ্ক্রিয় করলে পুরোনো হিসাব অক্ষত থাকবে।
    </p>
  `,true);

  $('newAccount')?.addEventListener('click',()=>accountForm());

  document.querySelectorAll('[data-account-edit]').forEach(b=>
    b.addEventListener('click',()=>editAccount(Number(b.dataset.accountEdit)))
  );

  document.querySelectorAll('[data-account-toggle]').forEach(b=>
    b.addEventListener('click',()=>toggleAccount(
      Number(b.dataset.accountToggle),
      Number(b.dataset.status)
    ))
  );
}

async function accountForm(account=null, presetType='cash') {
  editingAccountId=account?.id||null;

  render(account?'অ্যাকাউন্ট সম্পাদনা':'নতুন অ্যাকাউন্ট',`
    <form class="entry-form" id="accountForm">

      <label>অ্যাকাউন্টের নাম</label>

      <input id="accountName"
        maxlength="60"
        required
        value="${esc(account?.name||'')}"
        placeholder="যেমন: নগদ, SBI ব্যাংক">

      <label>অ্যাকাউন্টের ধরন${account?' (পরিবর্তন করা যাবে না)':''}</label>

      <select id="accountType" ${account?'disabled':''}>
        <option value="cash" ${(account?.account_type==='cash'||(!account&&presetType==='cash'))?'selected':''}>নগদ</option>
        <option value="bank" ${(account?.account_type==='bank'||(!account&&presetType==='bank'))?'selected':''}>ব্যাঙ্ক</option>
        ${account?.account_type==='upi'?'<option value="upi" selected>পুরোনো UPI (ঐতিহাসিক অ্যাকাউন্ট)</option>':''}
        ${account?.account_type==='other'?'<option value="other" selected>পুরোনো অ্যাকাউন্ট</option>':''}
      </select>

      ${account
        ? `<label>বর্তমান ব্যালেন্স</label>
           <input value="${money(account.current_balance_paise)}" disabled>`
        : `<label>প্রাথমিক ব্যালেন্স (₹)</label>
           <input id="openingBalance" type="number"
             min="0" step="0.01" value="0.00" required>`
      }

      <button class="save-btn" type="submit">সংরক্ষণ</button>
      <button class="text-action" type="button" id="cancelAccount">বাতিল</button>
    </form>
  `,true);

  $('cancelAccount')?.addEventListener('click',accountsPage);
  $('accountForm')?.addEventListener('submit',saveAccount);
}

async function saveAccount(e) {
  e.preventDefault();

  const name=$('accountName').value.trim();
  const type=$('accountType').value;

  if(!name)return alert('অ্যাকাউন্টের নাম লিখুন।');

  const dup=await first(
    'SELECT id FROM accounts WHERE lower(name)=lower(?) AND id<>?',
    [name,editingAccountId||0]
  );

  if(dup)return alert('এই নামে অ্যাকাউন্ট আগে থেকেই আছে।');

  try {
    if(editingAccountId) {
      await run(
        'UPDATE accounts SET name=?,account_type=? WHERE id=?',
        [name,type,editingAccountId]
      );

      alert('অ্যাকাউন্ট আপডেট হয়েছে।');

    } else {
      const opening=toPaise($('openingBalance').value);

      if(opening===null)return alert('সঠিক প্রাথমিক ব্যালেন্স লিখুন।');

      await run(
        `INSERT INTO accounts(
          name,account_type,opening_balance_paise,current_balance_paise,is_active
        ) VALUES(?,?,?,?,1)`,
        [name,type,opening,opening]
      );

      alert('নতুন অ্যাকাউন্ট তৈরি হয়েছে।');
    }

    editingAccountId=null;
    await accountsPage();

  } catch(e) {
    alert('অ্যাকাউন্ট সংরক্ষণ করা যায়নি: '+e.message);
  }
}

async function editAccount(id) {
  const a=await first(
    'SELECT * FROM accounts WHERE id=?',
    [id]
  );

  // নগদ অ্যাকাউন্টের নাম/বিবরণ এডিট করা হবে না; শুধু ব্যাঙ্ক অ্যাকাউন্ট সম্পাদনাযোগ্য।
  if (!a || a.account_type !== 'bank') return;
  await accountForm(a);
}

async function toggleAccount(id,status) {
  const next=Number(status)?0:1;

  if(!next) {
    const c=await first(
      'SELECT COUNT(*) AS total FROM accounts WHERE is_active=1'
    );

    if(Number(c?.total||0)<=1) {
      return alert('অন্তত একটি অ্যাকাউন্ট সক্রিয় রাখতে হবে।');
    }
  }

  if(!confirm(next?'অ্যাকাউন্টটি আবার সক্রিয় করবেন?':'অ্যাকাউন্টটি নিষ্ক্রিয় করবেন?'))return;

  await run(
    'UPDATE accounts SET is_active=? WHERE id=?',
    [next,id]
  );

  await accountsPage();
}

/* আরও — কেবল অ্যাপ টুলস ও সেটিংস */
function morePage() {
  render('আরও', `
    <div class="welcome">
      <div><small>আপনার পরিবারের হিসাব</small><h2>অ্যাপ টুলস ও সেটিংস</h2></div>
      <div class="avatar">⚙️</div>
    </div>
    <div class="more-list">
      <button data-more="backup">💾 <span>ব্যাকআপ ও রিস্টোর</span><b>›</b></button>
      <button data-more="recycle">♻️ <span>রিসাইকেল বিন</span><b>›</b></button>
      <button data-more="security">🔒 <span>অ্যাপ লক ও নিরাপত্তা</span><b>›</b></button>
      <button data-more="language">🌐 <span>ভাষা</span><b>›</b></button>
      <button data-more="theme">🎨 <span>থিম</span><b>›</b></button>
      <button data-more="export">📤 <span>ডেটা Export</span><b>›</b></button>
      <button data-more="about">ⓘ <span>Help / About</span><b>›</b></button>
    </div>
    <section class="entry-form" style="margin-top:14px;text-align:center">
      <strong>Made by Developer</strong>
      <h3 style="margin:7px 0;color:#102b5c">DEBASISH DAS</h3>
      <p style="margin:4px 0">Bamanpuku, Minakhan</p>
      <p style="margin:4px 0">Phone: <span>7001248405</span></p>
      <small>Designed &amp; Developed with ❤️</small>
    </section>
  `);
  document.querySelectorAll('[data-more]').forEach(b => b.addEventListener('click', () => {
    const p=b.dataset.more;
    if(p==='recycle') recycleBinPage();
    else if(p==='backup') backupPage();
    else if(p==='about') aboutPage();
    else if(p==='export') backupPage();
    else if(p==='security') simpleInfoPage('অ্যাপ লক ও নিরাপত্তা','এই সংস্করণে অ্যাপ লক সক্রিয় করার ব্যবস্থা এখনো যুক্ত হয়নি।');
    else if(p==='language') simpleInfoPage('ভাষা','বর্তমানে অ্যাপের প্রধান ভাষা বাংলা।');
    else if(p==='theme') simpleInfoPage('থিম','বর্তমানে Navy + White Premium থিম চালু আছে।');
  }));
}

function openHamburgerMenu() {
  const old = $('hamburgerDrawer');
  if (old) { old.remove(); return; }
  const drawer = document.createElement('div');
  drawer.id = 'hamburgerDrawer';
  drawer.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#061a3b88;display:flex;';
  drawer.innerHTML = `
    <aside style="width:min(86vw,350px);height:100%;overflow:auto;background:#f4f7fd;padding:18px 14px;box-shadow:8px 0 25px #001b4b44">
      <div class="drawer-profile-header">
        <div class="drawer-profile-top">
          <div class="drawer-avatar"><img src="${familyAvatarIcon}" alt="Developer profile"></div>
          <button id="closeHamburger" type="button" aria-label="মেনু বন্ধ করুন">×</button>
        </div>
        <strong>DEBASISH DAS</strong>
        <small>Family Expense Manager</small>
        <span>Bamanpuku, Minakhan</span>
      </div>
      <div style="display:grid;gap:9px">
        <button data-drawer="profile" class="drawer-item">👤 <span>My Profile</span><b>›</b></button>
        <button data-drawer="family" class="drawer-item">👨‍👩‍👧 <span>My Family</span><b>›</b></button>
        <button data-drawer="reminders" class="drawer-item">⏰ <span>Reminder</span><b>›</b></button>
        <button data-drawer="categories" class="drawer-item">🗂️ <span>Categories</span><b>›</b></button>
        <button data-drawer="schedulePayments" class="drawer-item">📅 <span>Schedule Payment</span><b>›</b></button>
        <button data-drawer="marketPrices" class="drawer-item">🏷️ <span>বাজার তালিকা</span><b>›</b></button>
        <button data-drawer="goals" class="drawer-item">🎯 <span>Savings &amp; Goals</span><b>›</b></button>
        <button data-drawer="financialNotes" class="drawer-item">📝 <span>Financial Notes</span><b>›</b></button>
      </div>
      <style>.drawer-profile-header{margin:-18px -14px 16px;padding:22px 18px 18px;background:linear-gradient(130deg,#102754,#1769d2);color:#fff;display:flex;flex-direction:column;gap:5px}.drawer-profile-top{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:8px}.drawer-avatar{width:58px;height:58px;border-radius:18px;background:#ffffff22;border:2px solid #ffffff70;overflow:hidden;display:grid;place-items:center}.drawer-avatar img{width:100%;height:100%;object-fit:cover}.drawer-profile-top button{border:1px solid #ffffff55;border-radius:10px;padding:5px 12px;background:#ffffff20;color:#fff;font-size:23px}.drawer-profile-header strong{font-size:18px;letter-spacing:.3px}.drawer-profile-header small,.drawer-profile-header span{color:#dceaff;font-size:11px}.drawer-item{width:100%;display:flex;align-items:center;gap:11px;text-align:left;padding:14px 12px;border:1px solid #d7e5f7;border-radius:14px;background:#fff;color:#102b5c;font-weight:850;font-size:15px;box-shadow:0 3px 9px #173d7015}.drawer-item span{flex:1}.drawer-item b{font-size:20px}</style>
    </aside>
    <div id="drawerBackdrop" style="flex:1"></div>`;
  document.body.appendChild(drawer);
  $('closeHamburger').onclick=()=>drawer.remove();
  $('drawerBackdrop').onclick=()=>drawer.remove();
  drawer.querySelectorAll('[data-drawer]').forEach(b=>b.addEventListener('click',()=>{
    const page=b.dataset.drawer; drawer.remove(); openPage(page);
  }));
}

function simpleInfoPage(title, message) {
  render(title, `<section class="entry-form"><p>${esc(message)}</p><button class="save-btn" type="button" id="infoBack">ফিরে যান</button></section>`, true);
  $('infoBack')?.addEventListener('click', morePage);
}

function aboutPage() {
  render('অ্যাপ সম্পর্কে', `
    <section class="entry-form">
      <h2>পারিবারিক খরচ ব্যবস্থাপক</h2>
      <p>পরিবারের আয়, ব্যয় ও অ্যাকাউন্টের হিসাব রাখার জন্য তৈরি একটি অফলাইন অ্যাপ।</p>
      <p>দৈনন্দিন হিসাবের জন্য ইন্টারনেট প্রয়োজন নেই।</p><hr>
      <h3>Made by Developer</h3><h3>DEBASISH DAS</h3>
      <p>Bamanpuku, Minakhan</p><p>Phone: <span>7001248405</span></p>
      <p>Designed &amp; Developed with ❤️</p>
    </section>`, true);
}

function pageShell(title, html, backFn) {
  render(title, html, true);
  if (backFn) $('moduleBack')?.addEventListener('click', backFn);
}

/* My Profile — Premium Navy + White, preserving Build #173 app flow */
async function profilePage() {
  const p = await first('SELECT * FROM user_profile WHERE id=1');
  const name = (p?.name || '').trim();
  const phone = (p?.phone || '').trim();
  const email = (p?.email || '').trim();
  const address = (p?.address || '').trim();
  const safeName = name || 'আপনার নাম যোগ করুন';
  const safePhone = phone || 'যোগ করা হয়নি';
  const safeEmail = email || 'যোগ করা হয়নি';
  const safeAddress = address || 'যোগ করা হয়নি';
  render('প্রোফাইল', `
    <style>
      #pageContent.profile-page{padding:12px 12px 105px!important;gap:12px!important}
      .profile-hero{position:relative;overflow:hidden;border-radius:22px;padding:17px 14px;background:linear-gradient(125deg,#07336f,#0757ad 68%,#0875c9);color:#fff;box-shadow:0 8px 20px #123d7025;display:flex;align-items:center;gap:13px;min-height:124px}
      .profile-hero:after{content:"";position:absolute;width:170px;height:170px;border:25px solid #ffffff12;border-radius:50%;right:-65px;bottom:-115px}
      .profile-avatar{position:relative;width:76px;height:76px;flex:0 0 76px;border-radius:50%;background:linear-gradient(145deg,#fff,#dcecff);border:4px solid #fff;display:grid;place-items:center;box-shadow:0 4px 12px #001b4b35;overflow:hidden}
      .profile-avatar img{width:100%;height:100%;border-radius:50%;object-fit:contain;object-position:center;background:#f7fbff;padding:3px}
      .profile-hero-copy{min-width:0;flex:1;position:relative;z-index:1}.profile-hero-copy strong{display:block;font-size:clamp(16px,4.5vw,21px);font-weight:900;line-height:1.25;overflow-wrap:anywhere}.profile-hero-copy small{display:block;color:#d9eaff;font-size:11px;font-weight:700;margin-top:4px}.profile-account-tag{display:inline-flex;align-items:center;gap:5px;margin-top:8px;padding:5px 9px;border-radius:20px;background:#087c42;border:1px solid #4ee18a;color:#fff;font-size:10px;font-weight:850}
      .profile-inline-edit{margin-left:auto;flex:none;border:1px solid #1769b8;border-radius:18px;background:#edf5ff;color:#0757a5;padding:5px 10px;font-size:11px;font-weight:900;display:inline-flex;align-items:center;gap:5px}.profile-inline-edit svg{width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
      .profile-section{background:linear-gradient(145deg,#fff,#f8fbff);border:1px solid #cbdcf2;border-radius:18px;padding:10px;box-shadow:0 4px 11px #173d7012}
      .profile-section-title{display:flex;align-items:center;gap:8px;color:#102b5c;font-size:15px;font-weight:900;margin:1px 3px 8px}.profile-section-title svg{width:22px;height:22px;stroke:#123e7b;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
      .profile-list{border:1px solid #d4e0ef;border-radius:14px;padding:0 9px;background:#fff}
      .profile-row{display:flex;align-items:center;gap:9px;min-height:44px;padding:4px 2px;color:#102b5c;text-decoration:none}.profile-row+.profile-row{border-top:1px solid #e0e8f2}
      .profile-row-icon{width:31px;height:31px;flex:0 0 31px;border-radius:10px;display:grid;place-items:center;box-shadow:inset 0 0 0 1px #ffffffa8}.profile-row-icon svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
      .profile-row-copy{min-width:0;flex:1}.profile-row-copy strong{display:block;font-size:12px;font-weight:900;line-height:1.2}.profile-row-copy small{display:block;font-size:10px;color:#58677e;font-weight:750;overflow-wrap:anywhere;margin-top:1px}
      .profile-edit-form{display:none;margin-top:11px}.profile-edit-form.open{display:block}.profile-edit-form .entry-form{margin:0;padding:12px}.profile-edit-form label{font-size:12px}.profile-edit-form input,.profile-edit-form textarea{font-size:14px}.profile-edit-actions{display:flex;gap:8px}.profile-edit-actions button{flex:1}
    </style>
    <section class="profile-hero">
      <div class="profile-avatar"><img src="${familyAvatarIcon}" alt="পরিবারের ছবি"></div>
      <div class="profile-hero-copy"><strong>${esc(name || 'My Profile')}</strong><small>Family Expense Manager</small><span class="profile-account-tag">✓ ব্যক্তিগত প্রোফাইল</span></div>
    </section>
    <div class="profile-edit-form" id="profileEditPanel">
      <form class="entry-form" id="profileForm">
        <label>নাম</label><input id="profileName" maxlength="80" value="${esc(name)}" placeholder="আপনার নাম">
        <label>মোবাইল নম্বর</label><input id="profilePhone" type="tel" maxlength="20" value="${esc(phone)}" placeholder="মোবাইল নম্বর">
        <label>ইমেইল</label><input id="profileEmail" type="email" maxlength="120" value="${esc(email)}" placeholder="ইমেইল ঠিকানা">
        <label>ঠিকানা</label><textarea id="profileAddress" rows="2" maxlength="200" placeholder="ঠিকানা">${esc(address)}</textarea>
        <div class="profile-edit-actions"><button class="save-btn" type="submit">প্রোফাইল সংরক্ষণ</button><button class="save-btn" type="button" id="profileEditCancel" style="background:#e8eef7;color:#17365f">বাতিল</button></div>
      </form>
    </div>
    <section class="profile-section">
      <div class="profile-section-title"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg><span>ব্যক্তিগত তথ্য</span><button type="button" class="profile-inline-edit" id="profileEditToggle"><svg viewBox="0 0 24 24"><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16z"/></svg>সম্পাদনা</button></div>
      <div class="profile-list">
        <div class="profile-row"><span class="profile-row-icon" style="background:#dceeff;color:#1264b5"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.5-4 3-6 7-6s6.5 2 7 6"/></svg></span><div class="profile-row-copy"><strong>নাম</strong><small>${esc(safeName)}</small></div></div>
        <div class="profile-row"><span class="profile-row-icon" style="background:#d9f8e5;color:#078b4b"><svg viewBox="0 0 24 24"><path d="M7 3h3l2 5-2 2a15 15 0 0 0 4 4l2-2 5 2v3c0 1.1-.9 2-2 2C10 19 5 14 5 5c0-1.1.9-2 2-2z"/></svg></span><div class="profile-row-copy"><strong>মোবাইল নম্বর</strong><small>${esc(safePhone)}</small></div></div>
        <div class="profile-row"><span class="profile-row-icon" style="background:#eee3ff;color:#7542c6"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg></span><div class="profile-row-copy"><strong>ইমেইল</strong><small>${esc(safeEmail)}</small></div></div>
        <div class="profile-row"><span class="profile-row-icon" style="background:#fff0d7;color:#c17a08"><svg viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg></span><div class="profile-row-copy"><strong>ঠিকানা</strong><small>${esc(safeAddress)}</small></div></div>
      </div>
    </section>
    <section class="profile-section">
      <div class="profile-section-title"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg>অ্যাপ সম্পর্কে</div>
      <div class="profile-list"><button type="button" class="profile-row" id="profileAbout" style="width:100%;border:0;background:transparent;text-align:left"><span class="profile-row-icon" style="background:#dceeff;color:#1264b5"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg></span><span class="profile-row-copy"><strong>অ্যাপের তথ্য</strong><small>Family Expense Manager · অফলাইন হিসাব ব্যবস্থাপনা</small></span></button></div>
    </section>
  `, true);
  $('pageContent')?.classList.add('profile-page');
  $('profileEditToggle')?.addEventListener('click',()=> $('profileEditPanel')?.classList.toggle('open'));
  $('profileEditCancel')?.addEventListener('click',()=> $('profileEditPanel')?.classList.remove('open'));
  $('profileAbout')?.addEventListener('click',aboutPage);
  $('profileForm')?.addEventListener('submit', async e=>{
    e.preventDefault();
    await run(`INSERT INTO user_profile(id,name,phone,email,address) VALUES(1,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name,phone=excluded.phone,email=excluded.email,address=excluded.address,updated_at=CURRENT_TIMESTAMP`,
      [$('profileName').value.trim(),$('profilePhone').value.trim(),$('profileEmail').value.trim(),$('profileAddress').value.trim()]);
    alert('প্রোফাইল সংরক্ষণ হয়েছে।'); profilePage();
  });
}

/* My Family — সদস্য শুধু লেনদেনের attribution; আলাদা অ্যাকাউন্ট নয় */
async function familyPage() {
  const members = await rows('SELECT * FROM family_members ORDER BY id');
  const svg = (paths, extra='') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  const groupIcon = `<svg viewBox="0 0 48 40" aria-hidden="true" fill="currentColor"><circle cx="24" cy="9" r="7"/><circle cx="9" cy="13" r="6"/><circle cx="39" cy="13" r="6"/><path d="M11 36c0-8 5-13 13-13s13 5 13 13v2H11z"/><path d="M0 36c0-7 3-12 10-13 3 0 5 1 7 3-3 3-5 6-5 10H0z"/><path d="M48 36c0-7-3-12-10-13-3 0-5 1-7 3 3 3 5 6 5 10h12z"/></svg>`;
  const personIcon = svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>');
  const addIcon = svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>');
  const editIcon = svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/>');
  const deleteIcon = svg('<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/>');
  const memberAddIcon = svg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6m-3-3h6"/>');
  render('My Family', `
    <style>
      #pageContent .family-page{display:grid;gap:16px}
      #pageContent .family-form,#pageContent .family-list-wrap{padding:16px!important;margin:0!important;border-radius:22px!important;background:#fff}
      #pageContent .family-form-title{display:flex;align-items:center;gap:14px;color:#102b5c;font-size:20px;font-weight:900;margin:0 0 14px}
      #pageContent .family-title-icon{width:42px;height:42px;display:grid;place-items:center;color:#ed861e;flex:none}
      #pageContent .family-title-icon svg{width:42px;height:38px}
      #pageContent .family-field-row{display:grid;grid-template-columns:34% minmax(0,1fr);align-items:center;gap:8px;margin:8px 0 12px;padding:0;border:1px solid #cbd5e1;border-radius:15px;background:#f5f8fd;overflow:hidden}
      #pageContent .family-form label{display:flex;align-items:center;justify-content:center;gap:8px;margin:0;padding:9px 7px;font-size:15px;font-weight:900;color:#102b5c;min-width:0;white-space:nowrap}
      #pageContent .family-form label svg{width:25px;height:25px;color:#ed861e;flex:none}
      #pageContent .family-form input{height:48px;padding:9px 13px!important;margin:0!important;font-size:15px;font-weight:650;border:0!important;border-left:1px solid #cbd5e1!important;border-radius:0!important;background:#fff!important;min-width:0}
      #pageContent .family-form .save-btn{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:13px;padding:9px!important;min-height:46px;font-size:17px;font-weight:900;border-radius:13px!important;background:linear-gradient(105deg,#f59b2b,#e96b12)!important;color:#fff!important}
      #pageContent .family-form .save-btn svg{width:28px;height:28px;stroke-width:2.2}
      #pageContent .family-list-title{display:flex;align-items:center;gap:12px;margin:0 0 14px;color:#102b5c;font-size:19px;font-weight:900}
      #pageContent .family-list-title svg{width:37px;height:32px;color:#ed861e}
      #pageContent .family-list{display:grid;gap:10px}
      #pageContent .family-member{display:flex;align-items:center;gap:13px;padding:9px 12px;background:#fff;border:1px solid #d7e0eb;border-radius:17px;box-shadow:0 2px 7px #153a700c;min-width:0}
      #pageContent .family-avatar{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;flex:none;background:#d9ecff;border:1px solid #b9dafa;color:#102b5c;font-size:25px;font-weight:800}#pageContent .family-member:nth-child(even) .family-avatar{background:#eadcff;border-color:#d6c0fa}
      #pageContent .family-member-name{display:block;font-size:18px;font-weight:900;color:#142d55;overflow-wrap:anywhere;min-width:0;flex:1}
      #pageContent .family-member-actions{display:flex;align-items:center;gap:9px;flex:none}
      #pageContent .family-member-actions button{display:flex;align-items:center;justify-content:center;gap:8px;border-radius:12px;padding:7px 10px;font-size:14px;font-weight:900;min-height:40px;white-space:nowrap}
      #pageContent .family-member-actions button svg{width:21px;height:21px;stroke-width:2.4}
      #pageContent .family-edit{background:#fff3e5;color:#b95b0b;border:1px solid #f6bd7d}
      #pageContent .family-delete{background:#fff0e9;color:#c44c20;border:1px solid #f2ad91}
      #pageContent .family-help{display:flex;align-items:center;gap:14px;margin:0;padding:12px 16px 12px 58px;position:relative;color:#102b5c;font-size:14px;line-height:1.65;background:#eaf4ff;border:1px solid #c7def6;border-radius:15px}#pageContent .family-help:before{content:"ⓘ";position:absolute;left:17px;top:50%;transform:translateY(-50%);font-size:34px;line-height:1;color:#1769b5;font-weight:700}
      @media(max-width:430px){#pageContent .family-page{gap:11px}#pageContent .family-form,#pageContent .family-list-wrap{padding:13px!important;border-radius:19px!important}#pageContent .family-form-title{font-size:17px;gap:10px;margin-bottom:13px}#pageContent .family-title-icon{width:34px;height:34px}#pageContent .family-title-icon svg{width:33px;height:33px}#pageContent .family-field-row{grid-template-columns:40% minmax(0,1fr);gap:0;margin:7px 0 10px}#pageContent .family-form label{font-size:13px;gap:5px;padding:8px 4px;white-space:nowrap}#pageContent .family-form label svg{width:21px;height:21px;flex:none}#pageContent .family-form input{height:42px;font-size:14px;padding:8px 10px!important}#pageContent .family-form .save-btn{min-height:43px;font-size:15px;margin-top:10px}#pageContent .family-list-title{font-size:16px;gap:9px;margin-bottom:11px}#pageContent .family-list-title svg{width:29px;height:29px}#pageContent .family-list{gap:8px}#pageContent .family-member{gap:9px;padding:7px 9px;border-radius:14px}#pageContent .family-avatar{width:43px;height:43px;font-size:21px}#pageContent .family-member-name{font-size:14px}#pageContent .family-member-actions{gap:5px}#pageContent .family-member-actions button{padding:6px 7px;min-height:35px;font-size:11px;gap:4px;border-radius:9px}#pageContent .family-member-actions button svg{width:16px;height:16px}#pageContent .family-help{font-size:12px;padding:9px 10px 9px 42px}#pageContent .family-help:before{left:11px;font-size:27px}}
      @media(max-width:360px){#pageContent .family-field-row{grid-template-columns:43% minmax(0,1fr)}#pageContent .family-form label{font-size:12px;gap:4px}#pageContent .family-member{gap:6px;padding:7px}#pageContent .family-avatar{width:36px;height:36px;font-size:18px}#pageContent .family-member-name{font-size:12px}#pageContent .family-member-actions button{font-size:10px;padding:5px;gap:3px}}
    </style>
    <div class="family-page">
      <form class="entry-form family-form" id="memberForm">
        <h3 class="family-form-title"><span class="family-title-icon">${groupIcon}</span>নতুন সদস্য যোগ করুন</h3>
        <div class="family-field-row"><label for="memberName">${personIcon} সদস্যের নাম <span style="color:#dc2626">*</span></label><input id="memberName" maxlength="60" required placeholder="যেমন: বাবা"></div>
        <button class="save-btn" type="submit">${memberAddIcon} সদস্য যোগ করুন</button>
      </form>
      <section class="entry-form family-list-wrap" aria-label="পরিবারের সদস্য">
        <h3 class="family-list-title">${groupIcon} পরিবারের সদস্য (${members.length})</h3>
        <div class="family-list">
        ${members.map(m=>`<article class="family-member">
          <span class="family-avatar">${esc((m.name||'?').trim().charAt(0).toUpperCase())}</span>
          <strong class="family-member-name">${esc(m.name)}</strong>
          <div class="family-member-actions">
            <button type="button" class="family-edit" data-member-edit="${m.id}">${editIcon} সম্পাদনা</button>
            <button type="button" class="family-delete" data-member-delete="${m.id}">${deleteIcon} মুছুন</button>
          </div>
        </article>`).join('')||emptyState('কোনো সদস্য যোগ করা হয়নি')}
        </div>
      </section>
      <p class="family-help">পরিবারের সদস্য নির্বাচন করে ব্যয়ের হিসাব সংরক্ষণ করুন। প্রতিটি লেনদেন একবারই মোট হিসাবে গণনা হবে।</p>
    </div>`, true);
  $('memberForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const n=$('memberName').value.trim();
    if(!n)return;
    // Keep the legacy relation column for database compatibility; the UI no longer asks for it.
    await run('INSERT INTO family_members(name,relation) VALUES(?,?)',[n,'']);
    familyPage();
  });
  document.querySelectorAll('[data-member-edit]').forEach(b=>b.addEventListener('click',async()=>{
    const id=Number(b.dataset.memberEdit);
    const member=await first('SELECT * FROM family_members WHERE id=?',[id]);
    if(!member)return;
    const next=prompt('সদস্যের নাম পরিবর্তন করুন',member.name||'');
    if(next===null)return;
    const name=next.trim();
    if(!name)return alert('সদস্যের নাম লিখুন।');
    await run('UPDATE family_members SET name=? WHERE id=?',[name,id]);
    familyPage();
  }));
  document.querySelectorAll('[data-member-delete]').forEach(b=>b.addEventListener('click',async()=>{
    const id=Number(b.dataset.memberDelete);
    const used=await first('SELECT COUNT(*) AS total FROM transactions WHERE member_id=?',[id]);
    if(Number(used?.total||0)>0)return alert('এই সদস্যের নামে লেনদেন আছে। আগে লেনদেনের সদস্য পরিবর্তন করুন।');
    if(confirm('সদস্যটি মুছবেন?')){await run('DELETE FROM family_members WHERE id=?',[id]);familyPage();}
  }));
}

/* Category management */
async function categoriesPage() {
  const cats = await rows(
    'SELECT * FROM categories ORDER BY category_type, is_active DESC, name'
  );

  render('Categories', `
    <style>
      .category-manager-form { padding:13px!important; margin-bottom:13px; }
      .category-manager-form label {
        display:block; margin:9px 0 5px; color:#102b5c;
        font-size:12px; font-weight:800;
      }
      .category-manager-form input,
      .category-manager-form select {
        width:100%; min-height:42px; padding:9px 11px!important;
        margin:0 0 5px!important; border:1px solid #dce5f2!important;
        border-radius:11px!important; background:#f9fbff!important;
        color:#172b4d; font-size:14px;
      }
      .category-manager-hint {
        display:block; margin:3px 1px 8px; color:#77849a; font-size:10px;
      }
      .category-manager-form .save-btn {
        min-height:42px; margin-top:7px; padding:10px!important;
      }
      .category-manager-tabs {
        display:grid; grid-template-columns:1fr 1fr; gap:8px; margin:4px 0 11px;
      }
      .category-manager-tab {
        min-height:42px; border:1px solid #dce5f2; border-radius:11px;
        background:#f5f8fd; color:#315078; font-size:12px; font-weight:850;
      }
      .category-manager-tab.selected {
        color:#fff; border-color:#1769d2;
        background:linear-gradient(135deg,#102b5c,#1769d2);
        box-shadow:0 4px 10px #1769d230;
      }
      .category-manager-list { display:grid; gap:7px; }
      .category-manager-tile {
        display:flex; align-items:center; gap:10px; min-width:0;
        padding:9px 10px; margin:0!important; border:1px solid #e5edf8!important;
        border-radius:13px!important; background:#fff!important;
        box-shadow:0 3px 9px #142b5908;
      }
      .category-manager-copy { flex:1; min-width:0; }
      .category-manager-name {
        display:block; color:#102b5c; font-size:13px; font-weight:850;
        overflow-wrap:anywhere;
      }
      .category-manager-meta {
        display:flex; align-items:center; flex-wrap:wrap; gap:5px; margin-top:4px;
      }
      .category-manager-status {
        display:inline-flex; align-items:center; border-radius:20px;
        padding:3px 7px; font-size:9px; font-weight:800; line-height:1.2;
      }
      .category-manager-status.active { color:#087a4e; background:#e5f8ee; }
      .category-manager-status.inactive { color:#9a5a18; background:#fff2df; }
      .category-manager-toggle {
        flex:none; min-width:64px; border:0; border-radius:9px; padding:7px 9px;
        color:#2459a4; background:#edf3ff; font-size:10px; font-weight:800;
      }
      .category-manager-empty {
        padding:17px 12px; border:1px dashed #d5e0ef; border-radius:12px;
        color:#77849a; text-align:center; font-size:12px; background:#f9fbff;
      }
      @media(max-width:360px) {
        .category-manager-tile { gap:7px; padding:8px; }
        .category-manager-name { font-size:12px; }
        .category-manager-toggle { min-width:57px; padding:7px 6px; }
      }
    </style>

    <form class="entry-form category-manager-form" id="categoryForm">
      <label for="catName">নাম</label>
      <input id="catName" required maxlength="60"
        placeholder="যেমন: 💊 ওষুধ" autocomplete="off">
      <small class="category-manager-hint">নামের শুরুতে Emoji দিতে চাইলে মোবাইলের Emoji keyboard ব্যবহার করুন।</small>

      <label for="catType">ক্যাটাগরির ধরন</label>
      <select id="catType">
        <option value="expense">ব্যয়</option>
        <option value="income">আয়</option>
      </select>

      <button class="save-btn" type="submit">নতুন ক্যাটাগরি যোগ করুন</button>
    </form>

    <div class="category-manager-tabs">
      <button type="button" class="category-manager-tab selected" data-cat-filter="expense">ব্যয়ের ক্যাটাগরি</button>
      <button type="button" class="category-manager-tab" data-cat-filter="income">আয়ের ক্যাটাগরি</button>
    </div>
    <div class="category-manager-list" id="categoryManagerList"></div>
  `, true);

  const list = $('categoryManagerList');
  const renderCategoryList = type => {
    const filtered = cats.filter(c => c.category_type === type);
    list.innerHTML = filtered.length ? filtered.map(c => `
      <article class="category-manager-tile">
        <div class="category-manager-copy">
          <strong class="category-manager-name">${esc(c.name)}</strong>
          <div class="category-manager-meta">
            <span class="category-manager-status ${Number(c.is_active) ? 'active' : 'inactive'}">
              ${Number(c.is_active) ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
            </span>
          </div>
        </div>
        <button type="button" class="category-manager-toggle"
          data-cat-toggle="${Number(c.id)}" data-status="${Number(c.is_active)}">
          ${Number(c.is_active) ? 'নিষ্ক্রিয়' : 'সক্রিয় করুন'}
        </button>
      </article>
    `).join('') : `<div class="category-manager-empty">এখনও কোনো ${type === 'income' ? 'আয়ের' : 'ব্যয়ের'} ক্যাটাগরি যোগ করা হয়নি।</div>`;

    document.querySelectorAll('[data-cat-toggle]').forEach(button => {
      button.addEventListener('click', async () => {
        const nextStatus = Number(button.dataset.status) ? 0 : 1;
        await run(
          'UPDATE categories SET is_active=? WHERE id=?',
          [nextStatus, Number(button.dataset.catToggle)]
        );
        await categoriesPage();
      });
    });
  };

  document.querySelectorAll('[data-cat-filter]').forEach(button => {
    button.addEventListener('click', () => {
      document.querySelectorAll('[data-cat-filter]').forEach(tab =>
        tab.classList.toggle('selected', tab === button)
      );
      renderCategoryList(button.dataset.catFilter);
    });
  });

  renderCategoryList('expense');

  $('categoryForm').onsubmit = async e => {
    e.preventDefault();
    const name = $('catName').value.trim();
    if (!name) return;

    // পুরোনো icon কলাম ও রেকর্ড অক্ষত রেখে নতুন ক্যাটাগরি সংরক্ষণ।
    await run(
      'INSERT INTO categories(name,category_type,is_active) VALUES(?,?,1)',
      [name, $('catType').value]
    );
    await categoriesPage();
  };
}

/* Reminder */
async function remindersPage() {
  const list=await rows('SELECT * FROM reminders ORDER BY is_completed,reminder_date,reminder_time,id');
  const repeatOptions=[['none','একবার'],['daily','প্রতিদিন'],['weekly','প্রতি সপ্তাহে'],['monthly','প্রতি মাসে'],['yearly','প্রতি বছর']];
  const repeatLabel=Object.fromEntries(repeatOptions);
  const active=list.filter(x=>!Number(x.is_completed));
  const completed=list.filter(x=>Number(x.is_completed));
  const reminderCss=`
    .rem-page{display:grid;gap:7px;padding:5px 2px 12px;color:#102b5c}.rem-subtitle{margin:0 3px 2px;padding:7px 10px;border-radius:10px;background:#ffffffa8;color:#52647d;font-size:12px;font-weight:850}
    .rem-form,.rem-list-wrap{background:linear-gradient(145deg,#fff,#f7faff);border:1px solid #dce7f7;border-radius:17px;padding:9px;box-shadow:0 5px 13px #102b5c10}
    .rem-form-title{display:flex;align-items:center;gap:8px;margin:0 0 8px;font-size:15px;font-weight:950;color:#102b5c}
    .rem-plus{display:none}
    .rem-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 9px}.rem-field{display:grid;gap:3px;min-width:0}.rem-field.wide{grid-column:1/-1}
    .rem-field label{font-size:11px;font-weight:900;color:#102b5c}.rem-field input,.rem-field textarea{width:100%;min-width:0;height:35px;padding:6px 9px;border:1px solid #aeb9c9;border-radius:10px;background:#fff;color:#172b4d;font-size:12px;font-weight:750;box-sizing:border-box}.rem-field textarea{height:37px;resize:vertical}
    .rem-repeat{margin-top:7px}.rem-repeat-title{font-size:12px;font-weight:900;margin-bottom:5px}.rem-repeat-options{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}.rem-repeat-option{position:relative;min-width:0}.rem-repeat-option input{position:absolute;opacity:0}.rem-repeat-option span{min-height:31px;padding:4px 2px;display:flex;align-items:center;justify-content:center;gap:5px;border:1px solid #b8c2d1;border-radius:9px;background:#fff;color:#172b4d;font-size:10px;font-weight:800;text-align:center;white-space:nowrap}.rem-repeat-option span:before{content:'';width:10px;height:10px;flex:0 0 10px;border:1.5px solid currentColor;border-radius:50%;box-sizing:border-box}.rem-repeat-option input:checked+span:before{background:currentColor;box-shadow:inset 0 0 0 2px #ff8a18}.rem-repeat-option input:checked+span{background:linear-gradient(135deg,#ff9b28,#ed5a00);border-color:#ed6a17;color:#fff}
    .rem-save{width:100%;height:38px;margin-top:8px;border:0;border-radius:12px;background:linear-gradient(100deg,#ff9b28,#ef5b00);color:#fff;font-size:15px;font-weight:950;box-shadow:0 4px 10px #ed6a1730}
    .rem-list-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}.rem-list-head strong{font-size:15px;font-weight:950}.rem-list-head select{height:34px;border:1px solid #b8c7dc;border-radius:10px;padding:4px 8px;background:#fff;color:#102b5c;font-weight:800;font-size:11px}
    .rem-card{display:grid;grid-template-columns:34px minmax(0,1fr) 106px;align-items:center;gap:6px;padding:6px;margin:6px 0;border:1px solid #dce7f7;border-left:4px solid var(--rem-accent);border-radius:14px;background:#fff;box-shadow:0 3px 9px #102b5c12}
    .rem-card-icon{width:32px;height:32px;border-radius:9px;display:grid;place-items:center;background:var(--rem-bg);font-size:18px}.rem-card-copy{min-width:0}.rem-card-copy strong{display:block;font-size:12px;font-weight:950;color:#102b5c;overflow-wrap:anywhere}.rem-card-copy small{display:block;margin-top:2px;font-size:9px;color:#52647d;font-weight:850;line-height:1.4}.rem-repeat-dot{font-size:9px;color:#64748b}.rem-actions{display:flex;flex-direction:row;align-items:center;justify-content:flex-end;gap:4px}.rem-actions button{height:27px;min-width:0;flex:1;padding:3px 4px;border-radius:9px;font-size:9px;font-weight:950;white-space:nowrap}.rem-done{border:1px solid #159b45;background:#e9f8ee;color:#087c37}.rem-delete{border:1px solid #df5964;background:#fff0f0;color:#c83240}
    @media(max-width:370px){.rem-repeat-options{gap:3px}.rem-repeat-option span{font-size:9px;padding:4px 1px}.rem-card{grid-template-columns:36px minmax(0,1fr) 104px;gap:5px;padding:7px}.rem-card-icon{width:34px;height:34px;font-size:19px}.rem-actions button{font-size:8px;padding:3px 2px}}
  `;
  render('Reminder', `<style>${reminderCss}</style><section class="rem-page">
    
    <p class="rem-subtitle">গুরুত্বপূর্ণ কাজ ও ব্যক্তিগত বিষয় মনে রাখুন</p><form class="rem-form" id="reminderForm"><h3 class="rem-form-title">নতুন রিমাইন্ডার যোগ করুন</h3>
      <div class="rem-grid">
        <div class="rem-field wide"><label for="remTitle">শিরোনাম <b style="color:#dc3545">*</b></label><input id="remTitle" required maxlength="100" placeholder="রিমাইন্ডারের নাম লিখুন"></div>
        <div class="rem-field wide"><label for="remDesc">বিবরণ</label><textarea id="remDesc" rows="1" placeholder="বিস্তারিত লিখুন (ঐচ্ছিক)"></textarea></div>
        <div class="rem-field"><label for="remDate">তারিখ নির্বাচন করুন <b style="color:#dc3545">*</b></label><input id="remDate" lang="en-GB" type="date" required value="${today()}"></div>
        <div class="rem-field"><label for="remTime">সময় <b style="color:#dc3545">*</b></label><input id="remTime" type="time" required></div>
      </div>
      <div class="rem-repeat"><div class="rem-repeat-title">⟳ পুনরাবৃত্তি (Repeat)</div><div class="rem-repeat-options">${repeatOptions.map(([v,l],i)=>`<label class="rem-repeat-option"><input type="radio" name="remRepeat" value="${v}" ${i===0?'checked':''}><span>${l}</span></label>`).join('')}</div></div>
      <button class="rem-save" type="submit"><svg viewBox="0 0 24 24" aria-hidden="true" style="width:18px;height:18px;vertical-align:-4px;margin-right:7px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/><path d="M12 2v2"/></svg>রিমাইন্ডার সংরক্ষণ করুন</button>
    </form>
    <section class="rem-list-wrap"><div class="rem-list-head"><strong>🔔 সক্রিয় রিমাইন্ডার (${active.length})</strong><select id="remFilter"><option value="active">সক্রিয়</option><option value="all">সবগুলো</option><option value="done">সম্পন্ন</option></select></div>
      <div id="reminderCards">${active.map((x,i)=>{const palette=[['#9254de','#f0e8ff','🩺'],['#36a4ed','#e5f4ff','👨‍👩‍👧'],['#f59a43','#fff0e2','🎂']][i%3];return `<article class="rem-card" style="--rem-accent:${palette[0]};--rem-bg:${palette[1]}"><div class="rem-card-icon">${palette[2]}</div><div class="rem-card-copy"><strong>${esc(x.title)}</strong><small>▦ ${dateText(x.reminder_date)}　◷ ${esc(x.reminder_time||'সময় নেই')}<br><span class="rem-repeat-dot" aria-hidden="true">◉</span> ${repeatLabel[x.repeat_type]||'একবার'}${x.description?`<br>${esc(x.description)}`:''}</small></div><div class="rem-actions"><button class="rem-done" data-rem-done="${x.id}">✓ সম্পন্ন</button><button class="rem-delete" data-rem-del="${x.id}">▤ মুছুন</button></div></article>`}).join('')||emptyState('কোনো সক্রিয় Reminder নেই')}</div>
    </section></section>`,true);
  $('reminderForm').onsubmit=async e=>{e.preventDefault();const title=$('remTitle').value.trim(),date=$('remDate').value,time=$('remTime').value,repeat=document.querySelector('input[name="remRepeat"]:checked')?.value||'none';if(!title||!date||!time)return alert('শিরোনাম, তারিখ ও সময় পূরণ করুন।');try{await run('INSERT INTO reminders(title,description,reminder_date,reminder_time,repeat_type) VALUES(?,?,?,?,?)',[title,$('remDesc').value.trim(),date,time,repeat]);await remindersPage();}catch(error){console.error(error);alert(`রিমাইন্ডার সংরক্ষণ করা যায়নি। ${error?.message||''}`)}};
  document.querySelectorAll('[data-rem-done]').forEach(b=>b.onclick=async()=>{await run('UPDATE reminders SET is_completed=1,updated_at=CURRENT_TIMESTAMP WHERE id=?',[Number(b.dataset.remDone)]);remindersPage();});
  document.querySelectorAll('[data-rem-del]').forEach(b=>b.onclick=async()=>{if(confirm('রিমাইন্ডার মুছবেন?')){await run('DELETE FROM reminders WHERE id=?',[Number(b.dataset.remDel)]);remindersPage();}});
  $('remFilter')?.addEventListener('change',()=>{const mode=$('remFilter').value;const data=mode==='all'?list:mode==='done'?completed:active;const wrap=$('reminderCards');wrap.innerHTML=data.map((x,i)=>{const palette=[['#9254de','#f0e8ff','🩺'],['#36a4ed','#e5f4ff','👨‍👩‍👧'],['#f59a43','#fff0e2','🎂']][i%3];return `<article class="rem-card" style="--rem-accent:${palette[0]};--rem-bg:${palette[1]}"><div class="rem-card-icon">${palette[2]}</div><div class="rem-card-copy"><strong>${esc(x.title)}</strong><small>▦ ${dateText(x.reminder_date)}　◷ ${esc(x.reminder_time||'সময় নেই')}<br><span class="rem-repeat-dot" aria-hidden="true">◉</span> ${repeatLabel[x.repeat_type]||'একবার'}${x.description?`<br>${esc(x.description)}`:''}</small></div><div class="rem-actions">${Number(x.is_completed)?'<button class="rem-done" disabled>✓ সম্পন্ন</button>':`<button class="rem-done" data-rem-done="${x.id}">✓ সম্পন্ন</button>`}<button class="rem-delete" data-rem-del="${x.id}">▤ মুছুন</button></div></article>`}).join('')||emptyState('কোনো Reminder নেই');bindReminderCardActions();});
  function bindReminderCardActions(){document.querySelectorAll('[data-rem-done]').forEach(b=>b.onclick=async()=>{await run('UPDATE reminders SET is_completed=1,updated_at=CURRENT_TIMESTAMP WHERE id=?',[Number(b.dataset.remDone)]);remindersPage();});document.querySelectorAll('[data-rem-del]').forEach(b=>b.onclick=async()=>{if(confirm('রিমাইন্ডার মুছবেন?')){await run('DELETE FROM reminders WHERE id=?',[Number(b.dataset.remDel)]);remindersPage();}});}
}

/* Calendar & Scheduled Payments */
function nextScheduledDueDate(value, repeatType) {
  const parts = String(value || '').slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => !Number.isFinite(n)) || !parts[0] || !parts[1] || !parts[2]) return '';
  const [year, month, day] = parts;
  if (repeatType === 'weekly') {
    const date = new Date(year, month - 1, day + 7);
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  }
  if (repeatType === 'monthly') {
    const targetMonth = month; // zero-based month after adding one month
    const targetYear = year + Math.floor(targetMonth / 12);
    const normalizedMonth = targetMonth % 12;
    const lastDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
    const date = new Date(targetYear, normalizedMonth, Math.min(day, lastDay));
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  }
  if (repeatType === 'yearly') {
    const targetYear = year + 1;
    const lastDay = new Date(targetYear, month, 0).getDate();
    const date = new Date(targetYear, month - 1, Math.min(day, lastDay));
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  }
  return '';
}

async function markScheduledPaymentPaid(id) {
  const payment = await first('SELECT * FROM scheduled_payments WHERE id=? AND is_active=1', [id]);
  if (!payment) return alert('নির্ধারিত পেমেন্টটি পাওয়া যায়নি।');
  if (Number(payment.is_paid)) return alert('এই পেমেন্টটি আগেই পরিশোধিত হয়েছে।');

  const accounts = await activeAccounts();
  if (!accounts.length) return alert('প্রথমে একটি সক্রিয় অ্যাকাউন্ট তৈরি করুন।');

  let accountId = Number(payment.account_id || 0);
  let account = accounts.find(item => Number(item.id) === accountId);
  if (!account) {
    const choices = accounts.map(item => `${item.id} = ${item.name} (${money(item.current_balance_paise)})`).join('\n');
    const answer = prompt(`কোন অ্যাকাউন্ট থেকে পেমেন্ট হবে? অ্যাকাউন্টের ID লিখুন:\n${choices}`);
    if (answer === null) return;
    accountId = Number(String(answer).trim());
    account = accounts.find(item => Number(item.id) === accountId);
    if (!account) return alert('সঠিক অ্যাকাউন্ট নির্বাচন করুন।');
  }

  const amount = Number(payment.amount_paise || 0);
  if (!Number.isSafeInteger(amount) || amount <= 0) return alert('পেমেন্টের পরিমাণ সঠিক নয়।');
  if (Number(account.current_balance_paise || 0) < amount) {
    return alert(`এই অ্যাকাউন্টে পর্যাপ্ত ব্যালেন্স নেই।\nপ্রয়োজন: ${money(amount)}\nবর্তমান ব্যালেন্স: ${money(account.current_balance_paise)}`);
  }

  const paymentDate = today();
  const nextDate = nextScheduledDueDate(payment.due_date, payment.repeat_type);
  const statements = [
    {
      statement: `INSERT INTO transactions
        (transaction_type,amount_paise,account_id,category_id,member_id,title,note,transaction_date)
        VALUES('expense',?,?,?,NULL,?,?,?)`,
      values: [amount, accountId, payment.category_id || null,
        `নির্ধারিত পেমেন্ট — ${payment.title}`,
        [payment.note || '', `Scheduled Payment ID: ${id}`].filter(Boolean).join(' · '),
        paymentDate]
    },
    {
      statement: `UPDATE accounts SET current_balance_paise=current_balance_paise-? WHERE id=? AND is_active=1 AND current_balance_paise>=?`,
      values: [amount, accountId, amount]
    },
    {
      statement: `UPDATE scheduled_payments
        SET is_paid=1,account_id=?,paid_transaction_id=last_insert_rowid(),updated_at=CURRENT_TIMESTAMP
        WHERE id=? AND is_paid=0 AND is_active=1`,
      values: [accountId, id]
    }
  ];

  if (nextDate) {
    statements.push({
      statement: `INSERT INTO scheduled_payments
        (title,amount_paise,category_id,account_id,due_date,repeat_type,note)
        VALUES(?,?,?,?,?,?,?)`,
      values: [payment.title, amount, payment.category_id || null, accountId, nextDate, payment.repeat_type, payment.note || null]
    });
  }

  try {
    await db.executeSet(statements, true);
    alert(nextDate
      ? `পেমেন্ট পরিশোধিত হয়েছে।\nলেনদেন ও অ্যাকাউন্টের ব্যালেন্স আপডেট হয়েছে।\nপরবর্তী তারিখ: ${dateText(nextDate)}`
      : 'পেমেন্ট পরিশোধিত হয়েছে। লেনদেন ও অ্যাকাউন্টের ব্যালেন্স আপডেট হয়েছে।');
    await schedulePaymentsPage();
  } catch (error) {
    console.error('Scheduled payment settlement error:', error);
    alert(`পেমেন্ট সম্পন্ন করা যায়নি। ${error?.message || 'আবার চেষ্টা করুন।'}`);
  }
}

async function calendarPage() {
  const monthKey = /^\d{4}-\d{2}$/.test(calendarViewMonth) ? calendarViewMonth : today().slice(0,7);
  const [year, month] = monthKey.split('-').map(Number);
  const monthStart = `${monthKey}-01`;
  const monthEndDate = new Date(year, month, 0);
  const monthEnd = `${monthKey}-${String(monthEndDate.getDate()).padStart(2,'0')}`;
  if (!calendarSelectedDate || calendarSelectedDate.slice(0,7) !== monthKey) {
    calendarSelectedDate = monthKey === today().slice(0,7) ? today() : monthStart;
  }
  const selected = calendarSelectedDate;
  const [transactions, transfers] = await Promise.all([
    rows(`SELECT t.*,a.name AS account_name,c.name AS category_name
      FROM transactions t LEFT JOIN accounts a ON a.id=t.account_id
      LEFT JOIN categories c ON c.id=t.category_id
      WHERE t.is_deleted=0 AND t.transaction_date BETWEEN ? AND ?
      ORDER BY t.transaction_date,t.id`, [monthStart, monthEnd]),
    rows(`SELECT f.*,a.name AS from_name,b.name AS to_name
      FROM fund_transfers f LEFT JOIN accounts a ON a.id=f.from_account_id
      LEFT JOIN accounts b ON b.id=f.to_account_id
      WHERE f.transfer_date BETWEEN ? AND ? ORDER BY f.transfer_date,f.id`, [monthStart, monthEnd])
  ]);

  const dailyTx = transactions.filter(t => String(t.transaction_date).slice(0,10) === selected);
  const dailyTransfers = transfers.filter(t => String(t.transfer_date).slice(0,10) === selected);
  const sumType = (items, type) => items.filter(x => x.transaction_type === type).reduce((n,x) => n + Number(x.amount_paise||0),0);
  const dailyIncome = sumType(dailyTx,'income');
  const dailyExpense = sumType(dailyTx,'expense');
  const uptoTx = transactions.filter(t => String(t.transaction_date).slice(0,10) <= selected);
  const monthIncome = sumType(uptoTx,'income');
  const monthExpense = sumType(uptoTx,'expense');
  const monthFund = transfers.filter(t => String(t.transfer_date).slice(0,10) <= selected).reduce((n,x)=>n+Number(x.amount_paise||0),0);
  const firstWeekday = new Date(year, month-1, 1).getDay();
  const daysInMonth = monthEndDate.getDate();
  const monthNames = ['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'];
  const weekNames = ['রবি','সোম','মঙ্গল','বুধ','বৃহঃ','শুক্র','শনি'];
  const cells = [];
  const prevDays = new Date(year,month-1,0).getDate();
  for(let i=0;i<firstWeekday;i++) cells.push({day:prevDays-firstWeekday+i+1,other:true});
  for(let d=1;d<=daysInMonth;d++) cells.push({day:d,other:false});
  while(cells.length%7) cells.push({day:cells.length-(firstWeekday+daysInMonth)+1,other:true});
  const dayMarkup = cells.map(cell=>{
    if(cell.other) return `<button type="button" class="cal-day muted" disabled>${cell.day}</button>`;
    const date=`${monthKey}-${String(cell.day).padStart(2,'0')}`;
    const hasIncome=transactions.some(t=>String(t.transaction_date).slice(0,10)===date && t.transaction_type==='income');
    const hasExpense=transactions.some(t=>String(t.transaction_date).slice(0,10)===date && t.transaction_type==='expense');
    const hasFund=transfers.some(t=>String(t.transfer_date).slice(0,10)===date);
    return `<button type="button" class="cal-day ${date===selected?'selected':''} ${date===today()?'is-today':''}" data-cal-date="${date}" aria-label="${date}"><span>${cell.day}</span><i class="cal-dots">${hasIncome?'<b class="income-dot"></b>':''}${hasExpense?'<b class="expense-dot"></b>':''}${hasFund?'<b class="fund-dot"></b>':''}</i></button>`;
  }).join('');
  const dailyRows = [
    ...dailyTx.map(t=>({type:t.transaction_type,title:t.title||t.category_name||'লেনদেন',meta:[t.account_name||'অ্যাকাউন্ট নেই',t.category_name].filter(Boolean).join(' · '),amount:Number(t.amount_paise||0),id:t.id})),
    ...dailyTransfers.map(t=>({type:'fund',title:'Fund',meta:`${t.from_name||'অ্যাকাউন্ট'} → ${t.to_name||'অ্যাকাউন্ট'}`,amount:Number(t.amount_paise||0),id:t.id}))
  ].sort((a,b)=>Number(a.id)-Number(b.id));
  const dailyMarkup=dailyRows.map(x=>{
    const income=x.type==='income', fund=x.type==='fund';
    return `<article class="cal-transaction"><div class="cal-tx-icon ${income?'income':fund?'fund':'expense'}">${income?'<svg viewBox="0 0 24 24"><path d="M12 3 3.8 11.2h5.1V21h6.2v-9.8h5.1L12 3Z" fill="currentColor"/></svg>':fund?'<svg viewBox="0 0 24 24"><path d="M4 7h15l-3-3 1.5-1.5L23 8l-5.5 5.5L16 12l3-3H4V7Zm16 10H5l3 3-1.5 1.5L1 16l5.5-5.5L8 12l-3 3h15v2Z" fill="currentColor"/></svg>':'<svg viewBox="0 0 24 24"><path d="M12 21 20.2 12.8h-5.1V3H8.9v9.8H3.8L12 21Z" fill="currentColor"/></svg>'}</div><div class="cal-tx-info"><strong>${esc(x.title)}</strong><small>${esc(x.meta)}</small></div><b class="cal-amount ${income?'income':fund?'fund':'expense'}">${income?'+':fund?'':'−'}${money(x.amount)}</b></article>`;
  }).join('');
  const net=dailyIncome-dailyExpense;
  const monthNet=monthIncome-monthExpense;

  render('Calendar', `<style>
    #pageContent.calendar-premium-page{padding:7px 10px calc(112px + env(safe-area-inset-bottom))!important;overflow-y:auto!important;overscroll-behavior:contain}
    .cal-wrap{display:grid;gap:10px;color:#102b5c}
    .calendar-panel{background:linear-gradient(155deg,#ffffff 0%,#f7faff 100%);border:1px solid #d7e5f7;border-radius:22px;padding:11px;box-shadow:0 7px 20px rgba(16,43,92,.085),inset 0 1px 0 #fff;min-width:0}
    .cal-monthbar{display:grid;grid-template-columns:minmax(0,1fr) 62px;align-items:center;gap:8px;margin-bottom:8px}
    .cal-month-switch{height:42px;display:grid;grid-template-columns:34px 20px minmax(0,1fr) 34px;align-items:center;gap:4px;padding:0 5px;border:1px solid #cbdcf2;background:linear-gradient(180deg,#f4f8ff,#e8f0fc);border-radius:24px;box-shadow:0 3px 8px rgba(16,43,92,.07),inset 0 1px 0 #fff}
    .cal-month-switch button{height:31px;width:31px;border:0;background:linear-gradient(145deg,#0b3978,#075ab7);color:#fff;border-radius:50%;display:grid;place-items:center;padding:0;line-height:1;box-shadow:0 2px 5px #073d8340}.cal-month-switch button svg{width:17px;height:17px;display:block}.cal-month-switch .cal-month-icon{width:19px;height:19px;object-fit:contain;display:block;margin:auto}.cal-month-switch .cal-month-label{width:auto;min-width:0;height:31px;background:transparent;color:#102b5c;border-radius:0;box-shadow:none;display:flex;align-items:center;justify-content:center;gap:7px}.cal-month-switch .cal-month-label strong{font-size:clamp(13px,3.6vw,15px);white-space:nowrap}
    .cal-month-switch .cal-month-icon{font-size:18px;text-align:center;color:#0758b8;font-weight:1000}
    .cal-month-switch strong{font-size:clamp(14px,4vw,17px);text-align:center;color:#102b5c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cal-monthbar .cal-today{height:42px;border:1.5px solid #1769b8;background:linear-gradient(180deg,#fff,#f1f6ff);color:#102b5c;border-radius:22px;font-size:12px;font-weight:1000;display:flex;align-items:center;justify-content:center;gap:5px;padding:0 5px;box-shadow:0 2px 6px #102b5c12}.cal-monthbar .cal-today img{width:16px;height:16px;object-fit:contain}
    .cal-week,.cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
    .cal-week{margin-bottom:5px;text-align:center;color:#526987;font-size:10px;font-weight:900}
    .cal-week span{padding:5px 0;background:linear-gradient(180deg,#eaf1fc,#e3ecf9);border-radius:9px}
    .cal-week span:first-child,.cal-week span:last-child{color:#bd3544}
    .cal-day{min-width:0;height:34px;border:1px solid #dce6f3;border-radius:11px;background:linear-gradient(180deg,#fff,#f8fbff);color:#102b5c;font-size:13px;font-weight:1000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;box-shadow:0 2px 5px rgba(16,43,92,.055),inset 0 1px 0 #fff;padding:1px}
    .cal-day.muted{color:#c1cad7;background:#f7f9fc;border-color:#edf1f7}
    .cal-day.selected{background:linear-gradient(145deg,#062f69,#075fbd);color:#fff;border:1.5px solid #1685e8;box-shadow:0 4px 10px #0758b84a,inset 0 1px 0 #ffffff30}
    .cal-day.is-today:not(.selected){border:2px solid #2787e9}
    .cal-dots{height:6px;min-height:6px;display:flex;gap:3px;align-items:center;justify-content:center}
    .cal-dots b{width:6px;height:6px;border-radius:50%;display:block;box-shadow:0 1px 2px #102b5c20}
    .income-dot{background:#159b45}.expense-dot{background:#e34853}.fund-dot{background:#2787e9}
    .cal-day.selected .cal-dots b{box-shadow:0 0 0 1px #fff}
    .cal-footer{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin:9px 2px 0}
    .cal-legend{display:flex;flex-wrap:wrap;gap:11px;font-size:10px;font-weight:850;color:#526987}
    .cal-legend span{display:flex;align-items:center;gap:4px}.cal-legend i{width:8px;height:8px;border-radius:50%;flex:none}
    .cal-month-link{border:0;background:#edf4ff;color:#0758b8;border-radius:10px;padding:6px 8px;font-size:10px;font-weight:900;white-space:nowrap}
    .cal-date-head{display:flex;align-items:center;justify-content:space-between;gap:7px;margin:0 0 9px}
    .cal-date-title{font-size:15px;color:#102b5c;font-weight:950;margin:0;min-width:0;display:flex;align-items:center;gap:7px}.cal-date-title img{width:21px;height:21px;object-fit:contain;flex:none}
    .cal-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
    .cal-summary>div{padding:8px 7px;border-radius:15px;min-width:0;border:1px solid #ffffffa8;display:flex;align-items:center;gap:7px}
    .cal-summary .cal-metric-icon{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;flex:none;background:linear-gradient(145deg,#ffffffd9,#ffffff85);box-shadow:0 2px 5px #102b5c10}.cal-summary .cal-metric-icon svg{width:22px;height:22px;display:block}
    .cal-summary .cal-metric-copy{min-width:0;flex:1}
    .cal-summary small{display:block;font-size:10px;font-weight:950;color:#526987;margin-bottom:3px}
    .cal-summary b{font-size:clamp(10px,2.9vw,14px);font-weight:1000;white-space:nowrap;display:block;overflow:visible;text-overflow:clip;letter-spacing:-.25px}
    .cal-summary .income{background:#e8f8ef;color:#12833d}.cal-summary .expense{background:#fff0f0;color:#d93643}.cal-summary .net{background:#eaf2ff;color:#1455ad}
    .cal-month-total{background:linear-gradient(135deg,#f1f6ff,#f8faff);border:1px solid #dce8fa;border-radius:14px;padding:9px;margin-top:8px;color:#102b5c;font-size:11px;line-height:1.75}
    .cal-month-total-head{font-size:11px;font-weight:950;margin-bottom:5px}
    .cal-month-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
    .cal-month-metrics>div{min-width:0;border-right:1px solid #d8e3f3;padding-right:4px;display:flex;align-items:center;gap:4px}
    .cal-month-metrics>div:last-child{border:0}
    .cal-month-metrics .cal-mini-icon{width:25px;height:25px;border-radius:50%;display:grid;place-items:center;flex:none;background:#ffffffb8;box-shadow:0 1px 4px #102b5c12}.cal-month-metrics .cal-mini-icon svg{width:17px;height:17px;display:block}
    .cal-month-metrics .cal-mini-copy{min-width:0}
    .cal-month-metrics small{display:block;color:#63748c;font-size:9px;font-weight:900;white-space:nowrap}
    .cal-month-metrics b{display:block;font-size:clamp(9px,2.45vw,11px);font-weight:1000;white-space:nowrap;overflow:visible;text-overflow:clip;letter-spacing:-.25px}
    .cal-month-total .income{color:#12833d}.cal-month-total .expense{color:#d93643}.cal-month-total .net{color:#1455ad}.cal-month-total .fund{color:#1769d2}
    .cal-transaction{display:flex;align-items:center;gap:9px;padding:9px 1px;border-bottom:1px solid #e7edf6;min-width:0}
    .cal-transaction:last-child{border-bottom:0}
    .cal-tx-icon{width:39px;height:39px;border-radius:13px;display:grid;place-items:center;flex:none;box-shadow:inset 0 1px 0 #ffffffa8,0 2px 5px #102b5c0d}.cal-tx-icon svg{width:24px;height:24px;display:block}
    .cal-tx-icon.income{background:#e9f8ef;color:#159b45}.cal-tx-icon.expense{background:#fff0f0;color:#e34853}.cal-tx-icon.fund{background:#eaf2ff;color:#1769d2}
    .cal-tx-info{min-width:0;flex:1}.cal-tx-info strong{display:block;color:#172b4d;font-size:12px;overflow-wrap:anywhere}.cal-tx-info small{display:block;color:#718098;font-size:10px;margin-top:2px;overflow-wrap:anywhere}
    .cal-amount{font-size:12px;white-space:nowrap;flex:none}.cal-amount.income{color:#12833d}.cal-amount.expense{color:#d93643}.cal-amount.fund{color:#1769d2}
    .cal-empty{padding:15px 8px;text-align:center;color:#8491a5;font-size:12px}
    .scheduled-payment-card{padding:12px!important;margin-bottom:9px!important}.scheduled-payment-head{display:flex;justify-content:space-between;align-items:center;gap:8px}.scheduled-payment-head strong{color:#102b5c;font-size:13px;min-width:0;overflow-wrap:anywhere}.scheduled-payment-status{font-size:9px;font-weight:800;padding:4px 8px;border-radius:20px;white-space:nowrap}.scheduled-payment-status.paid{background:#e8f7ef;color:#138451}.scheduled-payment-status.pending{background:#edf4ff;color:#1769d2}.scheduled-payment-status.overdue{background:#fff0f0;color:#c83f4e}.scheduled-payment-card>small{display:block;color:#718098;font-size:10px;margin-top:5px}.scheduled-payment-done-note{color:#138451!important;font-weight:700}.scheduled-payment-card .transaction-actions{margin-top:9px}.scheduled-payment-card button:disabled{opacity:.65}
    @media(max-width:370px){.calendar-panel{padding:8px}.cal-monthbar{grid-template-columns:minmax(0,1fr) 54px;gap:5px}.cal-month-switch{grid-template-columns:27px 17px minmax(0,1fr) 27px;height:36px;gap:2px;padding:0 3px}.cal-month-switch button{width:26px;height:28px}.cal-monthbar .cal-today{height:36px;font-size:11px}.cal-day{height:32px;font-size:12px}.cal-week{font-size:9px}.cal-month-metrics{gap:3px}.cal-month-metrics .cal-mini-icon{font-size:12px}.cal-month-metrics small{font-size:8px}.cal-month-metrics b{font-size:10px}.cal-summary .cal-metric-icon{width:25px;height:25px;font-size:16px}}
  </style>
  <div class="cal-wrap">
    <section class="calendar-panel">
      <div class="cal-monthbar"><div class="cal-month-switch"><button type="button" data-cal-prev aria-label="আগের মাস"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H6m7-7-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><img class="cal-month-icon" src="${calendarIcon}" alt="ক্যালেন্ডার"><div class="cal-month-label"><strong>${monthNames[month-1]} ${year}</strong></div><button type="button" data-cal-next aria-label="পরের মাস"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M12 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div><button type="button" class="cal-today" data-cal-today>আজ</button></div>
      <div class="cal-week">${weekNames.map(x=>`<span>${x}</span>`).join('')}</div>
      <div class="cal-grid">${dayMarkup}</div>
      <div class="cal-footer"><div class="cal-legend"><span><i style="background:#159b45"></i>আয়</span><span><i style="background:#e34853"></i>ব্যয়</span><span><i style="background:#2787e9"></i>Fund</span></div><button type="button" class="cal-month-link" data-cal-month-summary>▥ মাসের সারাংশ</button></div>
    </section>
    <section class="calendar-panel" id="calDailySummary">
      <div class="cal-date-head"><h3 class="cal-date-title"><img src="${calendarIcon}" alt="">${dateText(selected)} — দিনের হিসাব</h3><button type="button" class="cal-month-link" data-cal-month-summary>বিস্তারিত দেখুন ›</button></div>
      <div class="cal-summary"><div class="income"><span class="cal-metric-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V4M5 11l7-7 7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="cal-metric-copy"><small>আয়</small><b>+${money(dailyIncome)}</b></span></div><div class="expense"><span class="cal-metric-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v17M5 13l7 7 7-7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="cal-metric-copy"><small>ব্যয়</small><b>−${money(dailyExpense)}</b></span></div><div class="net"><span class="cal-metric-icon">=</span><span class="cal-metric-copy"><small>অবশিষ্ট</small><b>${money(net)}</b></span></div></div>
      <div class="cal-month-total" id="calMonthSummary"><div class="cal-month-total-head">মাসের শুরু থেকে (${dateText(monthStart)} – ${dateText(selected)})</div><div class="cal-month-metrics"><div><span class="cal-mini-icon income"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V4M5 11l7-7 7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="cal-mini-copy"><small>মোট আয়</small><b class="income">${money(monthIncome)}</b></span></div><div><span class="cal-mini-icon expense"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v17M5 13l7 7 7-7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="cal-mini-copy"><small>মোট ব্যয়</small><b class="expense">${money(monthExpense)}</b></span></div><div><span class="cal-mini-icon net">▰</span><span class="cal-mini-copy"><small>অবশিষ্ট</small><b class="net">${money(monthNet)}</b></span></div><div><span class="cal-mini-icon fund">⇄</span><span class="cal-mini-copy"><small>Fund</small><b class="fund">${money(monthFund)}</b></span></div></div></div>
    </section>
    <section class="calendar-panel"><h3 class="cal-date-title">নির্বাচিত দিনের লেনদেন (${dailyRows.length})</h3>${dailyMarkup||'<div class="cal-empty">এই দিনে কোনো লেনদেন নেই</div>'}</section>
  </div>`,true);
  $('pageContent')?.classList.add('calendar-premium-page');

  const page = $('pageContent');
  page?.querySelectorAll('[data-cal-date]').forEach(b=>{b.onclick=()=>{calendarSelectedDate=b.dataset.calDate;void calendarPage();};});
  const moveCalendarMonth = (delta) => {
    const base = new Date(year, month - 1 + delta, 1);
    calendarViewMonth = `${base.getFullYear()}-${String(base.getMonth()+1).padStart(2,'0')}`;
    calendarSelectedDate = `${calendarViewMonth}-01`;
    void calendarPage();
  };
  const prevButton = page?.querySelector('[data-cal-prev]');
  const nextButton = page?.querySelector('[data-cal-next]');
  const todayButton = page?.querySelector('[data-cal-today]');
  if (prevButton) prevButton.onclick = (event) => { event.preventDefault(); event.stopPropagation(); moveCalendarMonth(-1); };
  if (nextButton) nextButton.onclick = (event) => { event.preventDefault(); event.stopPropagation(); moveCalendarMonth(1); };
  if (todayButton) todayButton.onclick = (event) => { event.preventDefault(); calendarViewMonth=today().slice(0,7);calendarSelectedDate=today();void calendarPage(); };
  page?.querySelectorAll('[data-cal-month-summary]').forEach(button=>{button.onclick=()=>page.querySelector('#calMonthSummary')?.scrollIntoView({behavior:'smooth',block:'center'});});
}


/* Schedule Payment — independent from Calendar */
let schedulePaymentFilter = 'upcoming';
async function schedulePaymentsPage() {
  const [list,cats,accounts]=await Promise.all([
    rows(`SELECT s.*,c.name AS category_name,a.name AS account_name FROM scheduled_payments s LEFT JOIN categories c ON c.id=s.category_id LEFT JOIN accounts a ON a.id=s.account_id WHERE s.is_active=1 ORDER BY s.due_date,s.id`),
    rows("SELECT * FROM categories WHERE category_type='expense' AND is_active=1 ORDER BY name"),
    activeAccounts()
  ]);
  const repeatLabels={none:'একবার',weekly:'প্রতি সপ্তাহে',monthly:'প্রতি মাসে',yearly:'প্রতি বছর'};
  const filtered=list.filter(x=>schedulePaymentFilter==='all'?true:schedulePaymentFilter==='paid'?Number(x.is_paid)===1:!Number(x.is_paid));
  const accountOptions=accounts.map(a=>`<option value="${a.id}">${esc(a.name)} (${money(a.current_balance_paise)})</option>`).join('');
  const catOptions=cats.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');
  const css=`.sp-page{display:grid;gap:8px;padding:3px 2px 12px;color:#102b5c}.sp-form{background:#fff;border:1px solid #dce7f7;border-radius:19px;padding:0 9px 9px;box-shadow:0 6px 16px #102b5c12;overflow:hidden}.sp-form-title{margin:0 -9px 8px;padding:9px 12px;background:linear-gradient(100deg,#0645a6,#0798df);color:#fff;font-size:16px;font-weight:900;display:flex;align-items:center;gap:10px}.sp-plus{display:inline-grid;place-items:center;width:21px;height:21px;flex:0 0 21px;border:2px solid currentColor;border-radius:50%;font-family:Arial,sans-serif;font-size:17px;line-height:1;font-weight:800;box-sizing:border-box}.sp-save{display:flex;align-items:center;justify-content:center;gap:10px}.sp-save .sp-plus{width:21px;height:21px;flex-basis:21px;font-size:17px}.sp-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 9px}.sp-field{display:grid;gap:3px;min-width:0}.sp-field label{font-size:11px;font-weight:950;color:#102b5c}.sp-field input,.sp-field select{width:100%;min-width:0;height:34px;padding:5px 8px;border:1px solid #aeb9c9;border-radius:9px;background:#fff;color:#172b4d;font-size:11px;font-weight:800;box-sizing:border-box}.sp-field.wide{grid-column:1/-1}.sp-save{width:100%;height:39px;margin-top:8px;border:0;border-radius:12px;background:linear-gradient(100deg,#0645b5,#073a9b);color:#fff;font-size:15px;font-weight:950}.sp-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}.sp-tab{height:39px;border:1px solid #dce7f7;border-radius:11px;background:#fff;color:#344965;font-size:10px;font-weight:950;box-shadow:0 3px 8px #102b5c10}.sp-tab.active{background:linear-gradient(100deg,#0645b5,#078fe0);color:#fff}.sp-card{display:block;padding:8px 9px;margin:0 0 7px;background:#fff;border:1px solid #dce7f7;border-radius:14px;box-shadow:0 2px 7px #102b5c10}.sp-card-main{min-width:0}.sp-card-top{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,1fr) minmax(72px,.76fr);gap:8px;align-items:start}.sp-card-top>div{min-width:0}.sp-card-meta{font-size:10px;color:#52647d;font-weight:800;line-height:1.4;margin-top:3px}.sp-card-meta .sp-meta-line{display:flex;align-items:center;gap:4px;white-space:normal;overflow-wrap:anywhere}.sp-card-meta .sp-meta-symbol{width:15px;height:15px;flex:0 0 15px;display:inline-flex;align-items:center;justify-content:center;color:#526987}.sp-card-meta .sp-meta-symbol svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}.sp-card-date{padding-left:7px;border-left:1px solid #e1e8f2}.sp-card-amount-wrap{padding-left:7px;border-left:1px solid #e1e8f2}.sp-card-amount-wrap .sp-card-meta{margin-top:0}.sp-card-amount{font-size:13px;font-weight:950;color:#13833d;white-space:nowrap;margin-top:4px;letter-spacing:-.2px}.sp-card-title{font-size:13px;font-weight:900;color:#102b5c;line-height:1.3;overflow-wrap:anywhere}.sp-card-meta{font-size:10px;color:#52647d;font-weight:800;line-height:1.35;margin-top:3px}.sp-card-date{font-size:10px;color:#52647d;font-weight:800;line-height:1.3}.sp-card-date strong{display:block;color:#102b5c;font-size:11px;font-weight:900;margin-top:3px;white-space:nowrap}.sp-card-amount{font-size:13px;font-weight:950;color:#13833d;white-space:nowrap;margin-top:3px}.sp-remind{display:inline-flex;margin-top:5px;padding:2px 6px;border-radius:20px;background:#edf5ff;border:1px solid #c5dcff;color:#164a8d;font-size:9px;font-weight:850}.sp-actions{display:flex;justify-content:flex-end;align-items:center;gap:6px;margin-top:7px;padding-top:6px;border-top:1px solid #edf1f7}.sp-actions button{height:28px;min-width:0;padding:2px 10px;border-radius:9px;font-size:10px;font-weight:900;line-height:1.15;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center}.sp-paid{min-width:118px}.sp-del{min-width:68px}.sp-paid{border:1px solid #159b45;background:#e9f8ee;color:#087c37}.sp-del{border:1px solid #df5964;background:#fff0f0;color:#c83240}.sp-status{font-size:9px;font-weight:900;color:#087c37}.sp-amount-status{display:inline-flex;align-items:center;gap:3px;margin-top:4px;color:#087c37;font-size:9px;font-weight:900;white-space:nowrap}.sp-compact-actions{display:flex;align-items:center;gap:5px;margin-top:5px}.sp-state-tile,.sp-delete-tile{width:27px;height:25px;min-width:27px;padding:0;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box}.sp-state-tile.paid{border:1px solid #159b45;background:#e8f7ef;color:#087c37}.sp-state-tile.pending{border:1px solid #df5964;background:#fff0f0;color:#c83240}.sp-delete-tile{border:1px solid #df5964;background:#fff;color:#c83240}.sp-state-tile svg,.sp-delete-tile svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}@media(max-width:360px){.sp-grid{gap:6px}.sp-field input,.sp-field select{font-size:10px}.sp-card{padding:7px}.sp-card-top{grid-template-columns:minmax(0,1.05fr) minmax(0,1fr) minmax(64px,.72fr);gap:5px}.sp-card-date,.sp-card-amount-wrap{padding-left:5px}.sp-actions button{font-size:9px;padding:2px 6px}.sp-paid{min-width:108px}.sp-del{min-width:62px}}`;
  const iconFor=x=>/বিদ্যুৎ/.test(x.title)?['⚡','#fff2ce']: /ইন্টারনেট|wifi/i.test(x.title)?['📶','#eee4ff']:/ভাড়া|বাড়ি/.test(x.title)?['🏠','#e1f3ff']:['🧾','#eaf2ff'];
  const cards=filtered.map(x=>{const paid=Number(x.is_paid)===1;const remind=(String(x.note||'').match(/রিমাইন্ডার:\s*(.+)/)?.[1]||'১ দিন আগে');const userEmoji=(String(x.title||'').match(/^\p{Extended_Pictographic}/u)||[])[0]||'';const cleanTitle=userEmoji?String(x.title).slice(userEmoji.length).trim():x.title;return `<article class="sp-card"><div class="sp-card-main"><div class="sp-card-top"><div><div class="sp-card-title">${userEmoji?`${userEmoji} `:''}${esc(cleanTitle)}</div><div class="sp-card-meta"><div class="sp-meta-line"><span class="sp-meta-symbol sp-repeat-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 1M4 17l2 1a7 7 0 0 0 12.4-3"/></svg></span><span>${repeatLabels[x.repeat_type]||'একবার'}</span></div><div class="sp-meta-line"><span class="sp-meta-symbol sp-wallet-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h14a2 2 0 0 1 2 2V19H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h13M3 9h14.5a2.5 2.5 0 0 1 0 5H17"/><path d="M17 11.5h.1"/></svg></span><span>${esc(x.account_name||'অ্যাকাউন্ট পরে নির্বাচন হবে')}</span></div></div></div><div class="sp-card-date"><div class="sp-card-meta">পরিশোধের তারিখ</div><strong>${dateText(x.due_date)}</strong><span class="sp-remind">🔔 ${esc(remind)}</span></div><div class="sp-card-amount-wrap"><div class="sp-card-meta">পরিমাণ</div><div class="sp-card-amount">${money(x.amount_paise)}</div>${schedulePaymentFilter==='paid'?'<div class="sp-amount-status">✓ পরিশোধিত</div>':schedulePaymentFilter==='all'?`<div class="sp-compact-actions"><span class="sp-state-tile ${paid?'paid':'pending'}" role="img" aria-label="${paid?'পরিশোধিত':'অপরিশোধিত'}">${paid?'<svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg>':'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'}</span><button type="button" class="sp-delete-tile" data-sch-del="${x.id}" aria-label="মুছে দিন" title="মুছে দিন"><svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></svg></button></div>`:''}</div></div>${schedulePaymentFilter==='upcoming'?`<div class="sp-actions"><button class="sp-paid" data-sch-paid="${x.id}">✓ পরিশোধ নিশ্চিত</button><button class="sp-del" data-sch-del="${x.id}">মুছে দিন</button></div>`:''}</div></article>`}).join('');
  render('Schedule Payment',`<style>${css}</style><section class="sp-page">
    <form class="sp-form" id="scheduledForm"><h3 class="sp-form-title"><span>নতুন নির্ধারিত পেমেন্ট যোগ করুন</span></h3><div class="sp-grid">
      <div class="sp-field"><label>বিল / পেমেন্টের নাম *</label><input id="schTitle" required maxlength="100" placeholder="যেমন: বিদ্যুৎ বিল"></div>
      <div class="sp-field"><label>পরিমাণ (₹) *</label><input id="schAmount" type="number" min="0.01" step="0.01" required placeholder="0.00"></div>
      <div class="sp-field"><label>পরিশোধের তারিখ *</label><input id="schDate" type="date" required value="${today()}"></div>
      <div class="sp-field"><label>পুনরাবৃত্তি *</label><select id="schRepeat"><option value="none">একবার</option><option value="weekly">প্রতি সপ্তাহে</option><option value="monthly" selected>প্রতি মাসে</option><option value="yearly">প্রতি বছর</option></select></div>
      <div class="sp-field"><label>অ্যাকাউন্ট *</label><select id="schAccount" required><option value="">নির্বাচন করুন</option>${accountOptions}</select></div>
      <div class="sp-field"><label>রিমাইন্ডার</label><select id="schReminder"><option value="1">১ দিন আগে</option><option value="3">৩ দিন আগে</option><option value="0">তারিখের দিন</option></select></div>
      <div class="sp-field wide"><label>ক্যাটাগরি</label><select id="schCategory"><option value="">নির্বাচন করুন</option>${catOptions}</select></div>
    </div><button class="sp-save" type="submit"><span class="sp-plus">＋</span><span>সংরক্ষণ করুন</span></button></form>
    <div class="sp-tabs"><button class="sp-tab ${schedulePaymentFilter==='upcoming'?'active':''}" data-sp-filter="upcoming">▦ আসন্ন পেমেন্ট (${list.filter(x=>!Number(x.is_paid)).length})</button><button class="sp-tab ${schedulePaymentFilter==='paid'?'active':''}" data-sp-filter="paid">✓ পরিশোধিত (${list.filter(x=>Number(x.is_paid)).length})</button><button class="sp-tab ${schedulePaymentFilter==='all'?'active':''}" data-sp-filter="all">◷ সকল (${list.length})</button></div>
    <div>${cards||emptyState('কোনো নির্ধারিত পেমেন্ট নেই')}</div></section>`,true);
  $('scheduledForm').onsubmit=async e=>{e.preventDefault();const amount=toPaise($('schAmount').value);const title=$('schTitle').value.trim();const dueDate=$('schDate').value;const accountId=Number($('schAccount').value);if(!title||!amount||amount<=0||!accountId)return alert('প্রয়োজনীয় তথ্য সঠিকভাবে পূরণ করুন।');try{await run('INSERT INTO scheduled_payments(title,amount_paise,category_id,account_id,due_date,repeat_type,note) VALUES(?,?,?,?,?,?,?)',[title,amount,$('schCategory').value||null,accountId,dueDate,$('schRepeat').value,`রিমাইন্ডার: ${$('schReminder').value} দিন আগে`]);schedulePaymentFilter='upcoming';await schedulePaymentsPage();}catch(error){console.error(error);alert(`পেমেন্ট নির্ধারণ করা যায়নি। ${error?.message||''}`)}};
  document.querySelectorAll('[data-sp-filter]').forEach(b=>b.onclick=()=>{schedulePaymentFilter=b.dataset.spFilter;schedulePaymentsPage();});
  document.querySelectorAll('[data-sch-paid]').forEach(b=>b.onclick=async()=>{b.disabled=true;await markScheduledPaymentPaid(Number(b.dataset.schPaid));await schedulePaymentsPage();});
  document.querySelectorAll('[data-sch-del]').forEach(b=>b.onclick=async()=>{if(!confirm('এই নির্ধারিত পেমেন্টটি তালিকা থেকে সরাবেন? ইতিমধ্যে তৈরি Expense ও ব্যালেন্স অপরিবর্তিত থাকবে।'))return;await run('UPDATE scheduled_payments SET is_active=0,updated_at=CURRENT_TIMESTAMP WHERE id=?',[Number(b.dataset.schDel)]);schedulePaymentsPage();});
}

/* Savings & Goals */
async function goalsPage() {
  const [goals, accounts, history] = await Promise.all([
    rows('SELECT * FROM savings_goals WHERE is_active=1 ORDER BY target_date,id'),
    activeAccounts(),
    rows(`
      SELECT st.*,g.title AS goal_title,a.name AS account_name
      FROM savings_goal_transactions st
      LEFT JOIN savings_goals g ON g.id=st.goal_id
      LEFT JOIN accounts a ON a.id=st.account_id
      ORDER BY st.movement_date DESC,st.id DESC
    `)
  ]);

  const accountOptions = accounts.map(a =>
    `<option value="${a.id}">${esc(a.name)} · ${money(a.current_balance_paise)}</option>`
  ).join('');

  render('সঞ্চয়ের লক্ষ্য', `
    <style>
      .savings-page{display:grid;gap:10px;padding-bottom:12px}
      .savings-create,.savings-card,.savings-history{background:#fff;border:1px solid #e1e9f4;border-radius:13px;padding:11px;box-shadow:0 3px 10px #183c700c}
      .savings-create h3,.savings-history h4{margin:0 0 8px;color:#102b5c;font-size:14px;font-weight:950}
      .savings-create-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px}
      .savings-page label{display:grid;gap:4px;color:#53647c;font-size:11px;font-weight:950}
      .savings-page input,.savings-page select,.savings-page textarea{width:100%;min-width:0;height:39px;padding:7px 9px;border:1px solid #dce5f0;border-radius:8px;background:#fff;color:#172b4d;font-size:12px;font-weight:750}
      .savings-page textarea{height:54px;resize:vertical}
      .savings-page .wide{grid-column:1/-1}
      .savings-primary,.savings-action{border:0;border-radius:8px;padding:8px 9px;background:#102b5c;color:#fff;font-size:11px;font-weight:950}
      .savings-action{background:#eaf1ff;color:#174b9b;min-width:0;min-height:30px;height:30px;padding:4px 3px;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:4px;line-height:1.15;white-space:nowrap}
      .savings-action .savings-action-icon{font-size:14px;font-weight:950;line-height:1;flex:0 0 auto}
      .savings-action.withdraw{background:#e9f7ef;color:#087542}
      .savings-action.delete{background:#fdecef;color:#c43d4b}
      .savings-card-head{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}
      .savings-card-head strong{font-size:14px;color:#142f58;font-weight:950}
      .savings-card-head small{font-size:11px;color:#66758a;font-weight:850;text-align:right}
      .savings-amount{margin-top:7px;font-size:13px;font-weight:950;color:#102b5c}
      .savings-progress{height:7px;background:#e8eef7;border-radius:8px;overflow:hidden;margin:7px 0}
      .savings-progress span{display:block;height:100%;background:#159b65;border-radius:8px}
      .savings-actions{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin-top:8px}
      .savings-edit-form{display:none;margin-top:9px;padding-top:9px;border-top:1px solid #edf1f6}
      .savings-edit-form.open{display:grid;gap:7px}
      .savings-move-form{display:none;margin-top:9px;padding-top:9px;border-top:1px solid #edf1f6}
      .savings-move-form.open{display:grid;gap:7px}
      .savings-move-actions{display:flex;justify-content:flex-end;gap:6px}
      .savings-history-row{display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid #edf1f6;font-size:12px}
      .savings-history-row:last-child{border-bottom:0}
      .savings-history-row strong{display:block;color:#1a365e;font-weight:950}
      .savings-history-row small{display:block;margin-top:3px;color:#64748b;font-weight:850}
      .savings-deposit{color:#087542;font-weight:950;white-space:nowrap}
      .savings-withdraw{color:#bd4350;font-weight:950;white-space:nowrap}
      .savings-empty{padding:15px;text-align:center;color:#66758a;font-size:12px;font-weight:850}
      .savings-detail-card{background:#fff;border:1px solid #e1e9f4;border-radius:13px;padding:13px;box-shadow:0 3px 10px #183c700c}
      .savings-detail-title{font-size:17px;font-weight:950;color:#102b5c}
      .savings-detail-meta{font-size:12px;font-weight:850;color:#52647d;margin-top:5px}
      .savings-detail-total{font-size:16px;font-weight:950;color:#102b5c;margin-top:12px}
      @media(max-width:360px){.savings-action{font-size:9px;padding:6px 2px}.savings-action .savings-action-icon{font-size:14px}}
    </style>
    <section class="savings-page">
      <form class="savings-create" id="goalForm">
        <h3>＋ নতুন সঞ্চয়ের লক্ষ্য</h3>
        <div class="savings-create-grid">
          <label class="wide">লক্ষ্যের নাম<input id="goalTitle" required maxlength="100" placeholder="যেমন: নতুন ফোন কেনা"></label>
          <label>লক্ষ্যমাত্রা (₹)<input id="goalTarget" type="number" min="0.01" step="0.01" inputmode="decimal" required placeholder="50000"></label>
          <label>লক্ষ্যের তারিখ<input id="goalDate" type="date"></label>
        </div>
        <button class="savings-primary" type="submit" style="margin-top:9px">লক্ষ্য তৈরি করুন</button>
      </form>

      <div class="savings-goal-list">
        ${goals.map(g=>{
          const saved=Number(g.saved_amount_paise||0), target=Number(g.target_amount_paise||0);
          const pct=Math.min(100,Math.round(saved*100/Math.max(1,target)));
          const goalHistory=history.filter(h=>Number(h.goal_id)===Number(g.id));
          return `
            <article class="savings-card">
              <div class="savings-card-head"><strong>${esc(g.title)}</strong><small>${g.target_date?`লক্ষ্যের তারিখ: ${dateText(g.target_date)}`:'তারিখ নির্ধারিত নয়'}</small></div>
              <div class="savings-amount">${money(saved)} <span style="color:#718096;font-weight:900">/ ${money(target)}</span> · ${pct}%</div>
              <div class="savings-progress"><span style="width:${pct}%"></span></div>
              <div class="savings-actions">
                <button type="button" class="savings-action" data-savings-open="${g.id}" data-movement="deposit"><span class="savings-action-icon">＋</span>জমা</button>
                <button type="button" class="savings-action withdraw" data-savings-open="${g.id}" data-movement="withdrawal"><span class="savings-action-icon">−</span>তোলা</button>
                <button type="button" class="savings-action" data-goal-edit="${g.id}"><span class="savings-action-icon">✎</span>এডিট</button>
                <button type="button" class="savings-action delete" data-goal-del="${g.id}"><span class="savings-action-icon">🗑</span>ডিলিট</button>
                <button type="button" class="savings-action" data-savings-history="${g.id}" aria-label="ইতিহাস দেখুন"><span class="savings-action-icon">➜</span>ইতিহাস</button>
              </div>
              <form class="savings-edit-form" id="savingsEdit-${g.id}" data-goal-id="${g.id}">
                <strong style="font-size:12px;color:#173a6c;font-weight:950">লক্ষ্য পরিবর্তন</strong>
                <label>লক্ষ্যের নাম<input class="edit-title" maxlength="100" required value="${esc(g.title)}"></label>
                <label>লক্ষ্যমাত্রা (₹)<input class="edit-target" type="number" min="0.01" step="0.01" inputmode="decimal" required value="${(target/100).toFixed(2)}"></label>
                <label>লক্ষ্যের তারিখ<input class="edit-date" type="date" value="${esc(g.target_date||'')}"></label>
                <div class="savings-move-actions"><button type="button" class="savings-action" data-goal-edit-cancel="${g.id}">বাতিল</button><button type="submit" class="savings-primary">সংরক্ষণ</button></div>
              </form>
              <form class="savings-move-form" id="savingsMove-${g.id}" data-goal-id="${g.id}">
                <strong class="move-heading" style="font-size:12px;color:#173a6c;font-weight:950">সঞ্চয়ে টাকা জমা</strong>
                <label>অ্যাকাউন্ট<select class="move-account" required><option value="">অ্যাকাউন্ট নির্বাচন করুন</option>${accountOptions}</select></label>
                <label>পরিমাণ (₹)<input class="move-amount" type="number" min="0.01" step="0.01" inputmode="decimal" required placeholder="1000"></label>
                <label>তারিখ<input class="move-date" type="date" value="${today()}" required></label>
                <label>নোট<input class="move-note" maxlength="200" placeholder="ঐচ্ছিক"></label>
                <div class="savings-move-actions"><button type="button" class="savings-action" data-savings-cancel="${g.id}">বাতিল</button><button type="submit" class="savings-primary">সংরক্ষণ</button></div>
              </form>
            </article>`;
        }).join('')||'<div class="savings-empty">এখনও কোনো সঞ্চয়ের লক্ষ্য তৈরি করা হয়নি।</div>'}
      </div>
    </section>
  `,true,true,'goals');

  $('goalForm')?.addEventListener('submit',async e=>{
    e.preventDefault();
    const title=$('goalTitle').value.trim(), target=toPaise($('goalTarget').value);
    if(!title||target===null||target<=0)return alert('লক্ষ্যের নাম ও সঠিক লক্ষ্যমাত্রা দিন।');
    try{
      await run('INSERT INTO savings_goals(title,target_amount_paise,saved_amount_paise,target_date) VALUES(?,?,?,?)',
        [title,target,0,$('goalDate').value||null]);
      await goalsPage();
    }catch(error){console.error(error);alert('লক্ষ্য তৈরি করা যায়নি: '+error.message);}
  });

  document.querySelectorAll('[data-savings-open]').forEach(b=>b.addEventListener('click',()=>{
    const id=Number(b.dataset.savingsOpen), form=$(`savingsMove-${id}`);
    document.querySelectorAll('.savings-move-form.open,.savings-edit-form.open').forEach(f=>f.classList.remove('open'));
    const type=b.dataset.movement;
    form.classList.add('open');
    form.dataset.movement=type;
    form.querySelector('.move-heading').textContent=type==='deposit'?'সঞ্চয়ে টাকা জমা':'সঞ্চয় থেকে টাকা তোলা';
    form.querySelector('.move-amount').value='';
    form.querySelector('.move-account').value='';
    form.querySelector('.move-amount').focus();
  }));

  document.querySelectorAll('[data-savings-cancel]').forEach(b=>b.addEventListener('click',()=>{
    $(`savingsMove-${Number(b.dataset.savingsCancel)}`)?.classList.remove('open');
  }));

  document.querySelectorAll('[data-savings-history]').forEach(b=>b.addEventListener('click',()=>{
    savingsGoalHistoryPage(Number(b.dataset.savingsHistory));
  }));

  document.querySelectorAll('[data-goal-edit]').forEach(b=>b.addEventListener('click',()=>{
    const id=Number(b.dataset.goalEdit), form=$(`savingsEdit-${id}`);
    document.querySelectorAll('.savings-edit-form.open,.savings-move-form.open').forEach(f=>f.classList.remove('open'));
    form?.classList.add('open');
  }));

  document.querySelectorAll('[data-goal-edit-cancel]').forEach(b=>b.addEventListener('click',()=>{
    $(`savingsEdit-${Number(b.dataset.goalEditCancel)}`)?.classList.remove('open');
  }));

  document.querySelectorAll('.savings-edit-form').forEach(form=>form.addEventListener('submit',async e=>{
    e.preventDefault();
    const id=Number(form.dataset.goalId), title=form.querySelector('.edit-title').value.trim();
    const target=toPaise(form.querySelector('.edit-target').value), targetDate=form.querySelector('.edit-date').value||null;
    try{
      const goal=await first('SELECT * FROM savings_goals WHERE id=? AND is_active=1',[id]);
      if(!goal)throw new Error('লক্ষ্যটি পাওয়া যায়নি।');
      if(!title||target===null||target<=0)throw new Error('সঠিক নাম ও লক্ষ্যমাত্রা দিন।');
      if(target<Number(goal.saved_amount_paise||0))throw new Error('লক্ষ্যমাত্রা বর্তমান জমা টাকার চেয়ে কম হতে পারবে না।');
      await run('UPDATE savings_goals SET title=?,target_amount_paise=?,target_date=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',[title,target,targetDate,id]);
      await goalsPage();
    }catch(error){console.error(error);alert('লক্ষ্য পরিবর্তন করা যায়নি: '+error.message);}
  }));

  document.querySelectorAll('.savings-move-form').forEach(form=>form.addEventListener('submit',async e=>{
    e.preventDefault();
    const goalId=Number(form.dataset.goalId), type=form.dataset.movement;
    const accountId=Number(form.querySelector('.move-account').value);
    const amount=toPaise(form.querySelector('.move-amount').value);
    const movementDate=form.querySelector('.move-date').value||today();
    const note=form.querySelector('.move-note').value.trim();
    if(!accountId||amount===null||amount<=0)return alert('অ্যাকাউন্ট ও সঠিক পরিমাণ নির্বাচন করুন।');
    try{
      const [goal,account]=await Promise.all([
        first('SELECT * FROM savings_goals WHERE id=? AND is_active=1',[goalId]),
        first('SELECT * FROM accounts WHERE id=? AND is_active=1',[accountId])
      ]);
      if(!goal||!account)throw new Error('সক্রিয় লক্ষ্য ও অ্যাকাউন্ট পাওয়া যায়নি।');
      const saved=Number(goal.saved_amount_paise||0), balance=Number(account.current_balance_paise||0);
      if(type==='deposit'&&balance<amount)throw new Error('এই অ্যাকাউন্টে পর্যাপ্ত ব্যালেন্স নেই।');
      if(type==='withdrawal'&&saved<amount)throw new Error('লক্ষ্যে এত টাকা জমা নেই।');
      const delta=type==='deposit'?-amount:amount;
      const goalDelta=type==='deposit'?amount:-amount;
      await db.executeSet([
        {statement:'UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=?',values:[delta,accountId]},
        {statement:'UPDATE savings_goals SET saved_amount_paise=saved_amount_paise+?,updated_at=CURRENT_TIMESTAMP WHERE id=?',values:[goalDelta,goalId]},
        {statement:'INSERT INTO savings_goal_transactions(goal_id,account_id,movement_type,amount_paise,movement_date,note) VALUES(?,?,?,?,?,?)',values:[goalId,accountId,type,amount,movementDate,note]}
      ],true);
      alert(type==='deposit'?'সঞ্চয়ে টাকা জমা হয়েছে।':'সঞ্চয় থেকে টাকা অ্যাকাউন্টে ফেরত এসেছে।');
      await goalsPage();
    }catch(error){console.error(error);alert('সঞ্চয়ের হিসাব আপডেট হয়নি: '+error.message);}
  }));

  document.querySelectorAll('[data-goal-del]').forEach(b=>b.addEventListener('click',async()=>{
    const id=Number(b.dataset.goalDel);
    if(!confirm('লক্ষ্যটি Recycle Bin-এ পাঠাবেন? জমা-তোলার ইতিহাস অক্ষত থাকবে।'))return;
    try{
      const goal=await first('SELECT * FROM savings_goals WHERE id=? AND is_active=1',[id]);
      if(!goal)return;
      await db.executeSet([
        {statement:"INSERT INTO recycle_bin(original_table,original_id,record_data) VALUES('savings_goals',?,?)",values:[id,JSON.stringify(goal)]},
        {statement:'UPDATE savings_goals SET is_active=0,updated_at=CURRENT_TIMESTAMP WHERE id=?',values:[id]}
      ],true);
      await goalsPage();
    }catch(error){console.error(error);alert('লক্ষ্য Recycle Bin-এ পাঠানো যায়নি: '+error.message);}
  }));
}

async function savingsGoalHistoryPage(goalId) {
  const goal=await first('SELECT * FROM savings_goals WHERE id=?',[goalId]);
  if(!goal){alert('সঞ্চয়ের লক্ষ্যটি পাওয়া যায়নি।');return goalsPage();}
  const history=await rows(`
    SELECT st.*,a.name AS account_name
    FROM savings_goal_transactions st
    LEFT JOIN accounts a ON a.id=st.account_id
    WHERE st.goal_id=?
    ORDER BY st.movement_date DESC,st.id DESC
  `,[goalId]);
  const saved=Number(goal.saved_amount_paise||0),target=Number(goal.target_amount_paise||0);
  const pct=Math.min(100,Math.round(saved*100/Math.max(1,target)));
  render('সঞ্চয়ের ইতিহাস',`
    <style>
      .savings-history-page{display:grid;gap:10px;padding-bottom:12px}
      .savings-history-page .savings-detail-card,.savings-history-page .savings-history{background:#fff;border:1px solid #e1e9f4;border-radius:13px;padding:13px;box-shadow:0 3px 10px #183c700c}
      .savings-detail-title{font-size:17px;font-weight:950;color:#102b5c}
      .savings-detail-meta{font-size:12px;font-weight:900;color:#53647c;margin-top:6px}
      .savings-detail-total{font-size:15px;font-weight:950;color:#102b5c;margin-top:12px}
      .savings-detail-progress{height:8px;background:#e8eef7;border-radius:8px;overflow:hidden;margin-top:8px}
      .savings-detail-progress span{display:block;height:100%;background:#159b65}
      .savings-history-row{display:flex;justify-content:space-between;gap:8px;padding:9px 0;border-bottom:1px solid #edf1f6;font-size:12px}
      .savings-history-row:last-child{border-bottom:0}
      .savings-history-row strong{display:block;color:#1a365e;font-weight:950}
      .savings-history-row small{display:block;margin-top:3px;color:#64748b;font-weight:850}
      .savings-deposit{color:#087542;font-weight:950;white-space:nowrap}
      .savings-withdraw{color:#bd4350;font-weight:950;white-space:nowrap}
    </style>
    <section class="savings-history-page">
      <article class="savings-detail-card">
        <div class="savings-detail-title">${esc(goal.title)}</div>
        <div class="savings-detail-meta">লক্ষ্যের তারিখ: ${goal.target_date?dateText(goal.target_date):'নির্ধারিত নয়'}</div>
        <div class="savings-detail-meta">লক্ষ্যমাত্রা: ${money(target)}</div>
        <div class="savings-detail-total">${money(saved)} / ${money(target)} · ${pct}%</div>
        <div class="savings-detail-progress"><span style="width:${pct}%"></span></div>
      </article>
      <article class="savings-history">
        <h3 style="margin:0 0 8px;color:#102b5c;font-size:14px;font-weight:950">লেনদেনের ইতিহাস (${history.length})</h3>
        ${history.map(h=>`
          <div class="savings-history-row">
            <div><strong>${h.movement_type==='deposit'?'টাকা জমা':'টাকা তোলা'}</strong><small>${dateText(h.movement_date)} · ${esc(h.account_name||'অ্যাকাউন্ট')}${h.note?' · '+esc(h.note):''}</small></div>
            <span class="${h.movement_type==='deposit'?'savings-deposit':'savings-withdraw'}">${h.movement_type==='deposit'?'+':'−'}${money(h.amount_paise)}</span>
          </div>`).join('')||'<div class="savings-empty">এখনও কোনো জমা বা তোলার ইতিহাস নেই।</div>'}
      </article>
    </section>
  `,true,true,`goalHistory:${goalId}`);
}

/* Financial Notes */
async function financialNotesPage() {
  const notes=await rows('SELECT * FROM financial_notes ORDER BY COALESCE(note_date,created_at) DESC,id DESC');
  render('Financial Notes', `<form class="entry-form" id="noteForm"><label>শিরোনাম</label><input id="finTitle" required maxlength="120"><label>তারিখ</label><input id="finDate" type="date" value="${today()}"><label>নোট</label><textarea id="finNote" rows="4" required></textarea><button class="save-btn">নোট সংরক্ষণ</button></form>
  <div class="transaction-list">${notes.map(n=>`<article class="transaction-card"><strong>${esc(n.title)}</strong><small>${dateText(n.note_date)}</small><p style="white-space:pre-wrap">${esc(n.note)}</p><div class="transaction-actions"><button data-note-del="${n.id}" class="danger-action">মুছুন</button></div></article>`).join('')||emptyState('কোনো নোট নেই')}</div>`,true);
  $('noteForm').onsubmit=async e=>{e.preventDefault();await run('INSERT INTO financial_notes(title,note,note_date) VALUES(?,?,?)',[$('finTitle').value.trim(),$('finNote').value.trim(),$('finDate').value||null]);financialNotesPage();};
  document.querySelectorAll('[data-note-del]').forEach(b=>b.onclick=async()=>{if(confirm('নোটটি মুছবেন?')){await run('DELETE FROM financial_notes WHERE id=?',[Number(b.dataset.noteDel)]);financialNotesPage();}});
}

/* বাজার তালিকা — দোকান > বাজারের তারিখ/সেশন > পণ্যের বিস্তারিত */
const marketPriceUnitNames = {kg:'কেজি',g:'গ্রাম',piece:'পিস',liter:'লিটার',ml:'মিলি'};

async function marketPriceListPage() {
  const items = await rows('SELECT * FROM market_price_items ORDER BY item_name COLLATE NOCASE');
  const unitOptions = Object.entries(marketPriceUnitNames)
    .map(([value,label]) => `<option value="${value}">${label}</option>`).join('');
  render('বাজার তালিকা', `
    <section class="market-price-page">
      <div class="market-price-tools">
        <label class="market-price-search"><span aria-hidden="true">⌕</span><input id="marketPriceSearch" type="search" placeholder="পণ্যের নাম খুঁজুন..." autocomplete="off"></label>
        <button type="button" class="market-price-add-toggle" id="marketPriceAddToggle">＋ নতুন পণ্য</button>
      </div>
      <form id="marketPriceForm" class="market-price-form" hidden>
        <input type="hidden" id="marketPriceId">
        <label>পণ্যের নাম<input id="marketPriceName" maxlength="80" required placeholder="যেমন: চাল"></label>
        <div class="market-price-form-row">
          <label>দাম (₹)<input id="marketPriceValue" type="number" min="0" step="0.01" inputmode="decimal" required placeholder="110"></label>
          <label>একক<select id="marketPriceUnit">${unitOptions}</select></label>
        </div>
        <div class="market-price-form-actions"><button type="button" id="marketPriceCancel">বাতিল</button><button type="submit" id="marketPriceSave">সংরক্ষণ</button></div>
      </form>
      <div class="market-price-list" id="marketPriceList">
        ${items.map(item => marketPriceRow(item)).join('') || '<div class="market-price-empty">এখনও কোনো পণ্য যোগ করা হয়নি।</div>'}
      </div>
    </section>
    <style>
      .market-price-page{display:flex;flex-direction:column;gap:9px;padding-bottom:14px}
      .market-price-tools{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:stretch}
      .market-price-search{height:42px;min-width:0;display:flex;align-items:center;gap:8px;padding:0 10px;background:#fff;border:1px solid #dbe5f2;border-radius:11px;box-shadow:0 2px 7px #102b5c0a}
      .market-price-search span{font-size:23px;color:#77849a;line-height:1}
      .market-price-search input{width:100%;min-width:0;border:0!important;outline:0!important;background:transparent!important;padding:0!important;font-size:13px;font-weight:700}
      .market-price-add-toggle{min-width:112px;border:0;border-radius:9px;padding:8px 10px;background:#102b5c;color:#fff;font-weight:850;font-size:12px;white-space:nowrap}
      .market-price-form{padding:11px;background:#fff;border:1px solid #dbe5f2;border-radius:11px;display:grid;gap:8px}
      .market-price-form[hidden]{display:none}
      .market-price-form label{display:grid;gap:4px;font-size:11px;color:#53647c;font-weight:850}
      .market-price-form input,.market-price-form select{width:100%;min-width:0;height:37px;border:1px solid #dce5f0;border-radius:8px;padding:0 9px;background:#fff;color:#172b4d;font-size:13px}
      .market-price-form-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
      .market-price-form-actions{display:flex;justify-content:flex-end;gap:7px}
      .market-price-form-actions button{border:0;border-radius:8px;padding:8px 13px;background:#edf2f9;color:#18345e;font-weight:800;font-size:12px}
      .market-price-form-actions button[type=submit]{background:#1769d2;color:#fff}
      .market-price-list{background:#fff;border:1px solid #e0e8f2;border-radius:11px;overflow:hidden}
      .market-price-row{min-height:43px;padding:6px 9px;display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:9px;border-bottom:1px solid #edf1f6}
      .market-price-row:last-child{border-bottom:0}
      .market-price-name{font-size:13px;font-weight:750;color:#172b4d;overflow-wrap:anywhere}
      .market-price-amount{font-size:13px;font-weight:850;color:#102b5c;white-space:nowrap;font-variant-numeric:tabular-nums}
      .market-price-amount small{font-size:10px;color:#596b83;font-weight:850;margin-left:3px}
      .market-price-actions{display:flex;gap:4px}
      .market-price-actions button{border:0;background:#f0f4fa;color:#365477;border-radius:6px;padding:5px 7px;font-size:10px;font-weight:900}
      .market-price-actions .delete{color:#bd4350}
      .market-price-date{grid-column:1/-1;margin-top:-4px;font-size:10px;color:#718096;font-weight:800}
      .market-price-empty{padding:22px 12px;text-align:center;color:#8995a7;font-size:12px}
    </style>
  `, true, true, 'marketPrices');

  const form = $('marketPriceForm');
  const showForm = (item=null) => {
    form.hidden = false;
    $('marketPriceId').value = item?.id || '';
    $('marketPriceName').value = item?.item_name || '';
    $('marketPriceValue').value = item ? (Number(item.price_paise||0)/100).toFixed(2).replace(/\.00$/,'') : '';
    $('marketPriceUnit').value = item?.price_unit || 'kg';
    $('marketPriceSave').textContent = item ? 'আপডেট করুন' : 'সংরক্ষণ';
    $('marketPriceName').focus();
  };
  $('marketPriceAddToggle').onclick = () => showForm();
  $('marketPriceCancel').onclick = () => { form.reset(); form.hidden = true; $('marketPriceId').value=''; };
  form.onsubmit = async event => {
    event.preventDefault();
    const id = Number($('marketPriceId').value || 0);
    const name = $('marketPriceName').value.trim();
    const price = toPaise($('marketPriceValue').value);
    const unit = $('marketPriceUnit').value;
    if (!name || price === null) return alert('পণ্যের নাম ও সঠিক দাম লিখুন।');
    try {
      if (id) {
        await run('UPDATE market_price_items SET item_name=?,price_paise=?,price_unit=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',[name,price,unit,id]);
      } else {
        await run('INSERT INTO market_price_items(item_name,price_paise,price_unit) VALUES(?,?,?)',[name,price,unit]);
      }
      await marketPriceListPage();
    } catch (error) {
      alert(/unique|constraint/i.test(error.message||'') ? 'এই পণ্যটি তালিকায় আগে থেকেই আছে।' : `সংরক্ষণ করা যায়নি: ${error.message}`);
    }
  };
  $('marketPriceSearch').addEventListener('input', event => {
    const query = event.target.value.trim().toLocaleLowerCase();
    document.querySelectorAll('.market-price-row').forEach(row => {
      row.hidden = !row.dataset.name.includes(query);
    });
  });
  document.querySelectorAll('[data-price-edit]').forEach(button => button.onclick = async () => {
    const item = await first('SELECT * FROM market_price_items WHERE id=?',[Number(button.dataset.priceEdit)]);
    if (item) showForm(item);
  });
  document.querySelectorAll('[data-price-delete]').forEach(button => button.onclick = async () => {
    if (!confirm('এই পণ্যটি বাজারদরের তালিকা থেকে মুছে ফেলবেন?')) return;
    await run('DELETE FROM market_price_items WHERE id=?',[Number(button.dataset.priceDelete)]);
    await marketPriceListPage();
  });
}

function marketPriceRow(item) {
  const updated = String(item.updated_at || '').slice(0,10);
  return `<div class="market-price-row" data-name="${esc(item.item_name.toLocaleLowerCase())}">
    <span class="market-price-name">${esc(item.item_name)}</span>
    <span class="market-price-amount">${money(item.price_paise)}<small>/ ${marketPriceUnitNames[item.price_unit] || esc(item.price_unit)}</small></span>
    <span class="market-price-actions"><button type="button" data-price-edit="${item.id}">Edit</button><button type="button" class="delete" data-price-delete="${item.id}">×</button></span>
    <small class="market-price-date">দাম পরিবর্তন: ${updated ? dateText(updated) : '—'}</small>
  </div>`;
}

const marketUnitNames = {kg:'কেজি',g:'গ্রাম',piece:'পিস',liter:'লিটার',ml:'মিলিলিটার'};
function marketUnitFactor(unit) { return ({kg:1,g:0.001,liter:1,ml:0.001,piece:1})[unit] || 1; }
function marketNumber(n, digits=2) { return Number(n||0).toLocaleString('en-IN',{useGrouping:false,maximumFractionDigits:digits}); }
function marketPrice(rate, rateUnit, qty, qtyUnit) {
  const compatible = (['kg','g'].includes(rateUnit)&&['kg','g'].includes(qtyUnit)) || (['liter','ml'].includes(rateUnit)&&['liter','ml'].includes(qtyUnit)) || (rateUnit==='piece'&&qtyUnit==='piece');
  if (!compatible) return null;
  return Math.round(Number(rate||0)*100*Number(qty||0)*marketUnitFactor(qtyUnit)/marketUnitFactor(rateUnit));
}

function marketDigits(value) {
  return String(value ?? '').replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d));
}
function marketBindEnglishInputs(root=document) {
  root.querySelectorAll('.market-v2 input:not([type="date"])').forEach(input => {
    input.setAttribute('lang','en-US');
    input.addEventListener('input', () => {
      const next=marketDigits(input.value);
      if(next!==input.value){const pos=input.selectionStart;input.value=next;try{input.setSelectionRange(pos,pos);}catch{}}
    });
  });
}
function marketBack(action) { marketBackAction=action; }
async function shoppingPage() {
  const stores=await rows('SELECT * FROM market_stores WHERE is_active=1 ORDER BY name COLLATE NOCASE');
  render('বাজার হিসাব', `<section class="market-v2">
    <form id="marketStoreForm" class="market-add-store"><input id="marketStoreName" maxlength="80" required placeholder="নতুন দোকানের নাম লিখুন"><button type="submit">＋ দোকান যোগ</button></form>
    <div class="market-store-list">${stores.map(st=>`<div class="market-store-manage"><button type="button" class="market-store-row" data-market-store="${st.id}"><span>${esc(st.name)}</span><b>›</b></button><button type="button" class="market-mini-action" data-store-edit="${st.id}">সম্পাদনা</button><button type="button" class="market-mini-action danger" data-store-archive="${st.id}">আর্কাইভ</button></div>`).join('')||'<div class="market-empty-v2">এখনও কোনো দোকান যোগ করা হয়নি।</div>'}</div>
  </section>`,true,true,'shopping');
  $('marketStoreForm').onsubmit=async e=>{e.preventDefault();const name=$('marketStoreName').value.trim();if(!name)return;try{await run('INSERT INTO market_stores(name) VALUES(?)',[name]);shoppingPage();}catch(err){alert('এই দোকানের নাম আগে থেকেই আছে।');}};
  document.querySelectorAll('[data-market-store]').forEach(b=>b.onclick=()=>marketStorePage(Number(b.dataset.marketStore)));
  document.querySelectorAll('[data-store-edit]').forEach(b=>b.onclick=async()=>{const st=await first('SELECT * FROM market_stores WHERE id=?',[Number(b.dataset.storeEdit)]);if(!st)return;const name=prompt('দোকানের নতুন নাম লিখুন',st.name);if(name?.trim()){try{await run('UPDATE market_stores SET name=? WHERE id=?',[name.trim(),st.id]);shoppingPage();}catch{alert('এই নামে অন্য দোকান আছে।');}}});
  document.querySelectorAll('[data-store-archive]').forEach(b=>b.onclick=async()=>{const id=Number(b.dataset.storeArchive);if(confirm('দোকানটি আর্কাইভ করবেন? পুরোনো বাজারের ইতিহাস থাকবে।')){await run('UPDATE market_stores SET is_active=0 WHERE id=?',[id]);shoppingPage();}});
}
async function marketStorePage(storeId) {
  const store=await first('SELECT * FROM market_stores WHERE id=?',[storeId]);if(!store)return shoppingPage();
  const sessions=await rows(`SELECT s.*,COUNT(i.id) item_count FROM market_sessions s LEFT JOIN market_items i ON i.session_id=s.id WHERE s.store_id=? GROUP BY s.id ORDER BY s.market_date DESC,s.id DESC`,[storeId]);
  const cards=sessions.map(s=>`<div class="market-session-manage"><button type="button" class="market-session-row" data-market-session="${s.id}"><span><strong>${dateText(s.market_date)}</strong><small>${marketNumber(s.item_count,0)}টি পণ্য · ${s.status==='done'?'সম্পন্ন':'চলমান'}</small></span><b>${money(s.total_paise)}　›</b></button><button type="button" class="market-mini-action" data-session-edit="${s.id}">তারিখ</button><button type="button" class="market-mini-action danger" data-session-delete="${s.id}">মুছুন</button></div>`).join('');
  render(store.name,`<section class="market-v2"><button type="button" class="market-back-link" id="marketStoresBack">‹ দোকানের তালিকা</button><div class="market-section-head"><strong>বাজারের ইতিহাস</strong><button type="button" id="marketNewSession">＋ নতুন বাজার</button></div><form id="marketNewSessionForm" class="market-new-session-form" hidden><label>বাজারের তারিখ<input id="marketNewDate" type="date" lang="en-US" value="${today()}" required></label><button type="submit">বাজার শুরু করুন</button></form><div class="market-session-list">${cards||'<div class="market-empty-v2">এই দোকানে এখনও কোনো বাজারের হিসাব নেই।</div>'}</div></section>`,true,true,'shopping');
  marketBindEnglishInputs();
  $('marketStoresBack').onclick=shoppingPage;
  $('marketNewSession').onclick=()=>{$('marketNewSessionForm').hidden=!$('marketNewSessionForm').hidden;};
  $('marketNewSessionForm').onsubmit=async e=>{e.preventDefault();await run('INSERT INTO market_sessions(store_id,market_date) VALUES(?,?)',[storeId,$('marketNewDate').value]);const r=await first('SELECT last_insert_rowid() id');marketSessionPage(Number(r.id));};
  document.querySelectorAll('[data-market-session]').forEach(b=>b.onclick=()=>marketSessionPage(Number(b.dataset.marketSession)));
  document.querySelectorAll('[data-session-edit]').forEach(b=>b.onclick=async()=>{const id=Number(b.dataset.sessionEdit),row=await first('SELECT * FROM market_sessions WHERE id=?',[id]);if(!row)return;const date=prompt('নতুন তারিখ লিখুন (YYYY-MM-DD)',row.market_date);if(date&&/^\d{4}-\d{2}-\d{2}$/.test(date)){await run('UPDATE market_sessions SET market_date=? WHERE id=?',[date,id]);marketStorePage(storeId);}else if(date)alert('তারিখ YYYY-MM-DD ফরম্যাটে লিখুন।');});
  document.querySelectorAll('[data-session-delete]').forEach(b=>b.onclick=async()=>{const id=Number(b.dataset.sessionDelete),row=await first('SELECT * FROM market_sessions WHERE id=?',[id]);if(!row)return;if(confirm(row.status==='done'?'এই সম্পন্ন বাজার মুছলে সংশ্লিষ্ট খরচের লেনদেন বাতিল হবে এবং অ্যাকাউন্টের টাকা ফেরত যোগ হবে। চালিয়ে যাবেন?':'এই বাজার ও তার পণ্যগুলো মুছবেন?')){let started=false;try{const active=await db.isTransactionActive();if(active?.result)await db.rollbackTransaction();await db.beginTransaction();started=true;if(row.transaction_id){const tx=await first('SELECT * FROM transactions WHERE id=? AND is_deleted=0',[row.transaction_id]);if(tx){await marketRunInTransaction('UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=?',[Number(tx.amount_paise||0),tx.account_id]);await marketRunInTransaction('UPDATE transactions SET is_deleted=1,updated_at=CURRENT_TIMESTAMP WHERE id=?',[tx.id]);}}await marketRunInTransaction('DELETE FROM market_items WHERE session_id=?',[id]);await marketRunInTransaction('DELETE FROM market_sessions WHERE id=?',[id]);await db.commitTransaction();started=false;marketStorePage(storeId);}catch(err){if(started){try{const active=await db.isTransactionActive();if(active?.result)await db.rollbackTransaction();}catch{}}alert('বাজার মুছতে সমস্যা হয়েছে: '+err.message);}}});
  marketBack(shoppingPage);
}
async function marketSessionPage(sessionId) {
  const session=await first('SELECT s.*,st.name store_name FROM market_sessions s JOIN market_stores st ON st.id=s.store_id WHERE s.id=?',[sessionId]);if(!session)return shoppingPage();
  const items=await rows('SELECT * FROM market_items WHERE session_id=? ORDER BY id',[sessionId]);
  const total=items.reduce((sum,i)=>sum+Number(i.total_paise||0),0), done=session.status==='done';
  const cats=await rows("SELECT * FROM categories WHERE category_type='expense' AND is_active=1 ORDER BY name");
  const accounts=await activeAccounts();
  const productRows=items.map(i=>`<div class="market-product-line"><span class="market-product-name">${esc(i.item_name)}</span><span>${money(i.rate_paise)}<small>/${marketUnitNames[i.rate_unit]}</small></span><span>${marketUnitNames[i.quantity_unit]}</span><span>${marketNumber(i.quantity)}</span><strong>${money(i.total_paise)}</strong>${!done?`<button type="button" class="market-item-delete" data-market-item-del="${i.id}" aria-label="পণ্য মুছুন">×</button>`:''}</div>`).join('');
  render(session.store_name,`<section class="market-v2 market-detail-v2"><button type="button" class="market-back-link" id="marketHistoryBack">‹ ${esc(session.store_name)}-এর বাজার</button><div class="market-session-date">${dateText(session.market_date)} <span>${done?'সম্পন্ন':'চলমান'}</span></div>
    ${!done?`<form id="marketProductForm" class="market-product-form"><div class="market-name-search-row"><input id="marketProductName" maxlength="80" required placeholder="পণ্যের নাম" aria-label="পণ্যের নাম"><input id="marketProductSearch" type="search" placeholder="পণ্য খুঁজুন" aria-label="পণ্য খুঁজুন"></div><div class="market-five-fields"><label>দর<input id="marketRate" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="110" required></label><label>দরের একক<select id="marketRateUnit"><option value="kg">কেজি</option><option value="g">গ্রাম</option><option value="piece">পিস</option><option value="liter">লিটার</option><option value="ml">মিলি</option></select></label><label>পরিমাণ<input id="marketQty" type="number" min="0.001" step="0.001" inputmode="decimal" value="1" required></label><label>একক<select id="marketQtyUnit"><option value="kg">কেজি</option><option value="g">গ্রাম</option><option value="piece">পিস</option><option value="liter">লিটার</option><option value="ml">মিলি</option></select></label><label>মোট<output id="marketLiveTotal">₹0.00</output></label></div><button class="market-add-product" type="submit">＋ পণ্য যোগ করুন</button></form>`:`<div class="market-search-box"><input id="marketProductSearch" type="search" placeholder="পণ্য খুঁজুন"></div>`}
    <div class="market-product-head"><span>পণ্য</span><span>দর</span><span>একক</span><span>পরিমাণ</span><span>মোট</span></div><div class="market-product-list" id="marketProductList">${productRows||'<div class="market-empty-v2">এখনও পণ্য যোগ করা হয়নি।</div>'}</div>
    <div class="market-grand-total"><span>সর্বমোট</span><strong>${money(total)}</strong></div>
    ${!done?`<button type="button" class="market-complete-v2" id="marketComplete" ${!items.length?'disabled':''}>বাজার সম্পন্ন করে খরচ যোগ করুন</button>`:`<div class="market-done-note">এই বাজারের খরচ লেনদেনে যোগ হয়েছে · ${money(session.total_paise)}</div>`}
  </section>`,true,true,'shopping');
  marketBindEnglishInputs();
  $('marketHistoryBack').onclick=()=>marketStorePage(Number(session.store_id));
  const recalc=()=>{const amount=marketPrice(Number($('marketRate')?.value||0),$('marketRateUnit')?.value,Number($('marketQty')?.value||0),$('marketQtyUnit')?.value);$('marketLiveTotal').textContent=amount==null?'একক মিলছে না':money(amount);};
  ['marketRate','marketQty','marketRateUnit','marketQtyUnit'].forEach(id=>$(id)?.addEventListener('input',recalc));
  $('marketProductForm')?.addEventListener('submit',async e=>{e.preventDefault();const name=$('marketProductName').value.trim(),rate=Number(marketDigits($('marketRate').value)),ru=$('marketRateUnit').value,qty=Number(marketDigits($('marketQty').value)),qu=$('marketQtyUnit').value,amount=marketPrice(rate,ru,qty,qu);if(amount==null)return alert('দরের একক ও পরিমাণের একক মিলিয়ে দিন।');if(amount<=0)return alert('দর ও পরিমাণ সঠিকভাবে লিখুন।');await run('INSERT INTO market_items(session_id,item_name,rate_paise,rate_unit,quantity,quantity_unit,total_paise) VALUES(?,?,?,?,?,?,?)',[sessionId,name,Math.round(rate*100),ru,qty,qu,amount]);marketSessionPage(sessionId);});
  $('marketProductSearch')?.addEventListener('keydown',e=>{if(e.key==='Enter')e.preventDefault();});
  $('marketProductSearch')?.addEventListener('input',e=>{const q=e.target.value.trim().toLocaleLowerCase();document.querySelectorAll('.market-product-line').forEach(row=>row.hidden=!row.querySelector('.market-product-name').textContent.toLocaleLowerCase().includes(q));});
  document.querySelectorAll('[data-market-item-del]').forEach(b=>b.onclick=async()=>{if(confirm('এই পণ্যটি মুছবেন?')){await run('DELETE FROM market_items WHERE id=?',[Number(b.dataset.marketItemDel)]);marketSessionPage(sessionId);}});
  $('marketComplete')?.addEventListener('click',()=>{
    const button=$('marketComplete');
    button.insertAdjacentHTML('beforebegin',`<form id="marketFinishForm" class="market-finish-v2"><label>যে অ্যাকাউন্ট থেকে টাকা কাটবে<select id="marketFinishAccount" required>${accounts.map(a=>`<option value="${a.id}">${esc(a.name)} · ${money(a.current_balance_paise)}</option>`).join('')}</select></label><label>ব্যয়ের ক্যাটাগরি<select id="marketFinishCategory">${cats.map(c=>`<option value="${c.id}" ${/বাজার|market|grocery/i.test(c.name)?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label><div><button type="button" id="marketFinishCancel">বাতিল</button><button type="submit">নিশ্চিত করে খরচ যোগ করুন</button></div></form>`);
    button.hidden=true;
    $('marketFinishCancel').onclick=()=>{$('marketFinishForm').remove();button.hidden=false;};
    let marketCompletionBusy=false;
    $('marketFinishForm').onsubmit=async e=>{
      e.preventDefault();
      if(marketCompletionBusy)return;
      marketCompletionBusy=true;
      const finishButton=e.submitter || $('marketFinishForm').querySelector('button[type="submit"]');
      if(finishButton){finishButton.disabled=true;finishButton.textContent='অপেক্ষা করুন...';}
      const fresh=await first('SELECT * FROM market_sessions WHERE id=?',[sessionId]);if(!fresh||fresh.status==='done')return marketSessionPage(sessionId);
      const freshItems=await rows('SELECT * FROM market_items WHERE session_id=?',[sessionId]);const amount=freshItems.reduce((sum,i)=>sum+Number(i.total_paise||0),0);if(amount<=0){marketCompletionBusy=false;if(finishButton){finishButton.disabled=false;finishButton.textContent='নিশ্চিত করে খরচ যোগ করুন';}return alert('বাজারের মোট টাকা শূন্য।');}
      const accountId=Number($('marketFinishAccount').value),categoryId=Number($('marketFinishCategory').value)||null;
      const account=await first('SELECT * FROM accounts WHERE id=? AND is_active=1',[accountId]);if(!account){marketCompletionBusy=false;if(finishButton){finishButton.disabled=false;finishButton.textContent='নিশ্চিত করে খরচ যোগ করুন';}return alert('সক্রিয় অ্যাকাউন্ট নির্বাচন করুন।');}
      if(Number(account.current_balance_paise||0)<amount) {
        marketCompletionBusy=false;
        if(finishButton){finishButton.disabled=false;finishButton.textContent='নিশ্চিত করে খরচ যোগ করুন';}
        return alert(`এই অ্যাকাউন্টে পর্যাপ্ত ব্যালান্স নেই।\nবাজারের মোট: ${money(amount)}\nবর্তমান ব্যালান্স: ${money(account.current_balance_paise)}`);
      }
      let marketTransactionStarted=false;
      try {
        // Capacitor SQLite may retain an unfinished transaction after an interrupted
        // previous attempt. Detect and clear that stale transaction before starting.
        const txState=await db.isTransactionActive();
        if(txState?.result){
          await db.rollbackTransaction();
        }
        await db.beginTransaction();
        marketTransactionStarted=true;
        const locked=await first('SELECT * FROM market_sessions WHERE id=?',[sessionId]);
        if(!locked||locked.status==='done')throw new Error('এই বাজারের খরচ আগে যোগ হয়েছে।');
        await marketRunInTransaction(`INSERT INTO transactions(transaction_type,amount_paise,account_id,category_id,member_id,title,note,transaction_date) VALUES('expense',?,?,?,NULL,?,?,?)`,[amount,account.id,categoryId,`${session.store_name} - বাজার`,`${freshItems.length}টি পণ্য`,session.market_date]);
        const tx=await first('SELECT last_insert_rowid() id');
        if(!tx?.id)throw new Error('লেনদেন নম্বর তৈরি হয়নি।');
        await marketRunInTransaction('UPDATE accounts SET current_balance_paise=current_balance_paise-? WHERE id=?',[amount,account.id]);
        const updated=await marketRunInTransaction("UPDATE market_sessions SET status='done',total_paise=?,transaction_id=? WHERE id=? AND status='open'",[amount,tx.id,sessionId]);
        const changed=Number(updated?.changes?.changes ?? updated?.changes ?? 0);
        if(changed===0)throw new Error('বাজারের অবস্থা পরিবর্তন হয়নি; আবার চেষ্টা করুন।');
        await db.commitTransaction();
        marketTransactionStarted=false;
        marketSessionPage(sessionId);
      } catch(err){
        if(marketTransactionStarted){
          try{const state=await db.isTransactionActive();if(state?.result)await db.rollbackTransaction();}catch{}
        }
        marketCompletionBusy=false;
        if(finishButton){finishButton.disabled=false;finishButton.textContent='নিশ্চিত করে খরচ যোগ করুন';}
        alert('বাজার সম্পন্ন করা যায়নি: '+err.message);
      }
    };
  });
  marketBack(()=>marketStorePage(Number(session.store_id)));
}

function backupPage() { renderBackupPage(db, render); }



/* ===================== PREMIUM REPORTS DASHBOARD ===================== */
let reportPeriod = 'month';
let reportSection = 'overview';
let reportChartMode = 'monthly';
let reportCustomFrom = '';
let reportCustomTo = '';
let reportCustomOpen = false;

function reportDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
function reportRange(period) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  if (period === 'today') return {from:today(),to:today(),label:'আজ'};
  if (period === 'week') {
    const start = new Date(now); start.setDate(now.getDate()-((now.getDay()+6)%7));
    return {from:reportDateKey(start),to:today(),label:'এই সপ্তাহ'};
  }
  if (period === 'previous') {
    const start = new Date(y,m-1,1), end = new Date(y,m,0);
    return {from:reportDateKey(start),to:reportDateKey(end),label:'গত মাস'};
  }
  if (period === 'year') return {from:`${y}-01-01`,to:today(),label:'এই বছর'};
  if (period === 'custom' && reportCustomFrom && reportCustomTo) {
    return {from:reportCustomFrom,to:reportCustomTo,label:'নির্বাচিত সময়'};
  }
  return {from:`${y}-${String(m+1).padStart(2,'0')}-01`,to:today(),label:'এই মাস'};
}
const reportMoney = value => '₹' + (Number(value || 0) / 100).toLocaleString('en-IN',{maximumFractionDigits:0});
const reportCompactMoney = value => {
  const rupees=Number(value||0)/100;
  if(rupees>=100000)return '₹'+(rupees/100000).toFixed(1).replace(/\.0$/,'')+'L';
  if(rupees>=1000)return '₹'+(rupees/1000).toFixed(rupees>=10000?0:1).replace(/\.0$/,'')+'K';
  return '₹'+Math.round(rupees).toLocaleString('en-IN');
};
function reportIcon(src,alt='') {
  return `<img class="rpt-heading-icon" src="${src}" alt="${esc(alt)}">`;
}
function reportCard(title,value,icon,tone) {
  return `<div class="rpt-stat ${tone}"><div class="rpt-stat-icon">${icon}</div><div class="rpt-stat-copy"><small>${title}</small><strong>${reportMoney(value)}</strong></div></div>`;
}
function reportProgressRows(items,total,emptyText,tone='blue',limit=6) {
  if(!items.length||!total)return `<div class="rpt-empty">${emptyText}</div>`;
  return `<div class="rpt-rank-list">${items.slice(0,limit).map((item,index)=>{
    const amount=Number(item.total||0),pct=Math.max(1,Math.min(100,amount/total*100));
    return `<div class="rpt-rank-row"><div class="rpt-rank-head"><span><i class="rpt-rank-dot ${tone}" style="opacity:${1-index*.08}"></i>${esc(item.name||'অন্যান্য')}</span><b>${reportMoney(amount)}</b></div><div class="rpt-track"><i class="${tone}" style="width:${pct}%"></i></div></div>`;
  }).join('')}</div>`;
}
function reportCategoryEmoji(name) {
  const n=String(name||'').toLowerCase();
  if(/বাজার|food|grocery|shopping/.test(n))return '🛒';
  if(/বিল|বিদ্যুৎ|electric|utility/.test(n))return '⚡';
  if(/চিকিৎসা|ওষুধ|health|medical|medicine/.test(n))return '💊';
  if(/যাতায়াত|travel|transport|fuel/.test(n))return '🚕';
  if(/বেতন|salary/.test(n))return '💼';
  if(/বাড়ি|ভাড়া|rent|house/.test(n))return '🏠';
  return '📌';
}
function reportDonut(items,total,centerLabel,colors) {
  let offset=0;
  const parts=items.slice(0,6).map((x,i)=>{
    const pct=total?Number(x.total||0)/total*100:0;
    const part=`${colors[i%colors.length]} ${offset}% ${offset+pct}%`; offset+=pct; return part;
  });
  const bg=parts.length?`conic-gradient(${parts.join(',')})`:'conic-gradient(#e7edf5 0 100%)';
  return `<div class="rpt-donut" style="background:${bg}"><div><b>${reportMoney(total)}</b><small>${centerLabel}</small></div></div>`;
}
function reportSvgArea(values) {
  const w=340,h=142,padL=8,padR=8,padT=12,padB=24;
  const max=Math.max(1,...values.map(v=>Number(v.total||0)));
  const points=values.map((v,i)=>{
    const x=padL+(values.length<=1?0:i*(w-padL-padR)/(values.length-1));
    const y=padT+(h-padT-padB)*(1-Number(v.total||0)/max);
    return {x,y,v};
  });
  const line=points.map((p,i)=>`${i?'L':'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area=`${line} L${points[points.length-1]?.x||padL},${h-padB} L${points[0]?.x||padL},${h-padB} Z`;
  const grid=[0.25,0.5,0.75,1].map(f=>`<line x1="0" y1="${(padT+(h-padT-padB)*(1-f)).toFixed(1)}" x2="${w}" y2="${(padT+(h-padT-padB)*(1-f)).toFixed(1)}" stroke="#e8edf4" stroke-width="1"/>`).join('');
  const dots=points.map(p=>`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="#fff" stroke="#7552df" stroke-width="2"/>`).join('');
  const labels=points.map((p,i)=>i===0||i===points.length-1||i%Math.max(1,Math.floor(points.length/5))===0?`<text x="${p.x.toFixed(1)}" y="${h-5}" text-anchor="middle" font-size="9" font-weight="800" fill="#66768d">${p.v.label}</text>`:'').join('');
  return `<svg class="rpt-area-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="দৈনিক ব্যয়ের প্রবণতা">${grid}<path d="${area}" fill="url(#rptAreaFill)"/><defs><linearGradient id="rptAreaFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#8c6bea" stop-opacity=".42"/><stop offset="100%" stop-color="#8c6bea" stop-opacity=".04"/></linearGradient></defs><path d="${line}" fill="none" stroke="#7651df" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>${dots}${labels}</svg>`;
}

async function reportsPage() {
  const range=reportRange(reportPeriod), now=new Date();
  const sixMonthsAgo=new Date(now.getFullYear(),now.getMonth()-5,1);
  const chartFrom=reportDateKey(sixMonthsAgo);
  const weeklyFrom=new Date(now); weeklyFrom.setDate(now.getDate()-41);
  const weekFromKey=reportDateKey(weeklyFrom);
  const [
    summary,incomeCats,expenseCats,members,accounts,monthly,weekly,daily,
    balanceRow,previousSummary
  ]=await Promise.all([
    first(`SELECT COALESCE(SUM(CASE WHEN transaction_type='income' THEN amount_paise ELSE 0 END),0) income,
      COALESCE(SUM(CASE WHEN transaction_type='expense' THEN amount_paise ELSE 0 END),0) expense,
      COUNT(*) count FROM transactions WHERE is_deleted=0 AND transaction_type IN ('income','expense')
      AND transaction_date BETWEEN ? AND ?`,[range.from,range.to]),
    rows(`SELECT COALESCE(c.name,'অন্যান্য') name,COALESCE(SUM(t.amount_paise),0) total
      FROM transactions t LEFT JOIN categories c ON c.id=t.category_id
      WHERE t.is_deleted=0 AND t.transaction_type='income' AND t.transaction_date BETWEEN ? AND ?
      GROUP BY t.category_id,c.name ORDER BY total DESC`,[range.from,range.to]),
    rows(`SELECT COALESCE(c.name,'অন্যান্য') name,COALESCE(SUM(t.amount_paise),0) total
      FROM transactions t LEFT JOIN categories c ON c.id=t.category_id
      WHERE t.is_deleted=0 AND t.transaction_type='expense' AND t.transaction_date BETWEEN ? AND ?
      GROUP BY t.category_id,c.name ORDER BY total DESC`,[range.from,range.to]),
    rows(`SELECT fm.id,fm.name,COALESCE(SUM(t.amount_paise),0) total
      FROM family_members fm LEFT JOIN transactions t ON t.member_id=fm.id AND t.is_deleted=0
      AND t.transaction_type='expense' AND t.transaction_date BETWEEN ? AND ?
      GROUP BY fm.id,fm.name ORDER BY total DESC`,[range.from,range.to]),
    rows(`SELECT a.id,a.name,a.account_type,a.current_balance_paise,
      COALESCE(SUM(CASE WHEN t.transaction_type='income' THEN t.amount_paise ELSE 0 END),0) income,
      COALESCE(SUM(CASE WHEN t.transaction_type='expense' THEN t.amount_paise ELSE 0 END),0) expense
      FROM accounts a LEFT JOIN transactions t ON t.account_id=a.id AND t.is_deleted=0
      AND t.transaction_type IN ('income','expense') AND t.transaction_date BETWEEN ? AND ?
      WHERE a.is_active=1 GROUP BY a.id,a.name,a.account_type,a.current_balance_paise ORDER BY a.id`,[range.from,range.to]),
    rows(`SELECT substr(transaction_date,1,7) month,
      COALESCE(SUM(CASE WHEN transaction_type='income' THEN amount_paise ELSE 0 END),0) income,
      COALESCE(SUM(CASE WHEN transaction_type='expense' THEN amount_paise ELSE 0 END),0) expense
      FROM transactions WHERE is_deleted=0 AND transaction_type IN ('income','expense')
      AND transaction_date BETWEEN ? AND ? GROUP BY substr(transaction_date,1,7) ORDER BY month`,[chartFrom,today()]),
    rows(`SELECT strftime('%Y-%W',transaction_date) week,
      COALESCE(SUM(CASE WHEN transaction_type='income' THEN amount_paise ELSE 0 END),0) income,
      COALESCE(SUM(CASE WHEN transaction_type='expense' THEN amount_paise ELSE 0 END),0) expense
      FROM transactions WHERE is_deleted=0 AND transaction_type IN ('income','expense')
      AND transaction_date BETWEEN ? AND ? GROUP BY strftime('%Y-%W',transaction_date) ORDER BY week`,[weekFromKey,today()]),
    rows(`SELECT transaction_date day,COALESCE(SUM(amount_paise),0) total
      FROM transactions WHERE is_deleted=0 AND transaction_type='expense'
      AND transaction_date BETWEEN ? AND ? GROUP BY transaction_date ORDER BY day`,[range.from,range.to]),
    first(`SELECT COALESCE(SUM(current_balance_paise),0) total FROM accounts WHERE is_active=1`),
    first(`SELECT COALESCE(SUM(CASE WHEN transaction_type='income' THEN amount_paise ELSE 0 END),0) income,
      COALESCE(SUM(CASE WHEN transaction_type='expense' THEN amount_paise ELSE 0 END),0) expense
      FROM transactions WHERE is_deleted=0 AND transaction_type IN ('income','expense')
      AND transaction_date BETWEEN date(?,'-1 month','start of month') AND date(?,'start of month','-1 day')`,[range.from,range.from])
  ]);

  const totalIncome=Number(summary?.income||0), totalExpense=Number(summary?.expense||0);
  const net=totalIncome-totalExpense, currentBalance=Number(balanceRow?.total||0);
  const savingsRate=totalIncome>0?net/totalIncome*100:0;
  const savingsRingRate=Math.max(0,Math.min(100,savingsRate));
  const expenseTotal=expenseCats.reduce((s,x)=>s+Number(x.total||0),0);
  const incomeTotal=incomeCats.reduce((s,x)=>s+Number(x.total||0),0);
  const colors=['#ef5265','#1686df','#f2a51a','#8755df','#8793a3','#16a36a'];

  const monthNames=['জানু','ফেব','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগ','সেপ্ট','অক্টো','নভে','ডিসে'];
  const chartMonths=[];
  for(let i=5;i>=0;i--){
    const d=new Date(now.getFullYear(),now.getMonth()-i,1),key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    const found=monthly.find(x=>x.month===key)||{};
    chartMonths.push({label:monthNames[d.getMonth()],income:Number(found.income||0),expense:Number(found.expense||0)});
  }
  const chartCeiling=Math.max(100,Math.ceil(Math.max(1,...chartMonths.flatMap(x=>[x.income,x.expense]))/4)*4);
  const monthTicks=[chartCeiling,chartCeiling*.75,chartCeiling*.5,chartCeiling*.25,0];
  let chartData=chartMonths.map(x=>({...x,label:x.label,saving:x.income-x.expense}));
  if(reportChartMode==='weekly'){
    chartData=[];
    for(let i=5;i>=0;i--){
      const d=new Date(now); d.setDate(now.getDate()-i*7);
      const key=`${d.getFullYear()}-${String(Number(String(d.getFullYear())+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))||0)}`;
      const weekKey=`${d.getFullYear()}-${String((()=>{const jan1=new Date(d.getFullYear(),0,1);return Math.floor((((d-jan1)/86400000)+jan1.getDay())/7)})()).padStart(2,'0')}`;
      const found=weekly.find(x=>x.week===weekKey)||{};
      chartData.push({label:`${d.getDate()}/${d.getMonth()+1}`,income:Number(found.income||0),expense:Number(found.expense||0),saving:Number(found.income||0)-Number(found.expense||0)});
    }
  }
  const chartMax=Math.max(100,...chartData.flatMap(x=>[x.income,x.expense]));
  const chartTop=Math.ceil(chartMax/4)*4||4;
  const chartBars=chartData.map(x=>`
    <div class="rpt-month-col"><div class="rpt-bars">
      <div class="rpt-bar-wrap"><b class="rpt-bar-value income-value">${x.income?reportCompactMoney(x.income):''}</b><i class="income-bar" style="height:${x.income?Math.max(2,x.income/chartTop*100):0}%"></i></div>
      <div class="rpt-bar-wrap"><b class="rpt-bar-value expense-value">${x.expense?reportCompactMoney(x.expense):''}</b><i class="expense-bar" style="height:${x.expense?Math.max(2,x.expense/chartTop*100):0}%"></i></div>
    </div><small>${x.label}</small></div>`).join('');

  // Fill missing calendar days with zero so the daily trend remains continuous.
  const dailyMap=new Map(daily.map(x=>[x.day,Number(x.total||0)]));
  const dailyEnd=new Date(`${range.to}T12:00:00`);
  const dailyStart=new Date(`${range.from}T12:00:00`);
  let days=[];
  const span=Math.max(1,Math.round((dailyEnd-dailyStart)/86400000)+1);
  const visibleDays=Math.min(span,31);
  for(let i=visibleDays-1;i>=0;i--){
    const d=new Date(dailyEnd); d.setDate(dailyEnd.getDate()-i);
    const key=reportDateKey(d);
    days.push({day:key,total:dailyMap.get(key)||0,label:String(d.getDate())});
  }
  const areaSvg=reportSvgArea(days);
  const topExpenses=expenseCats.slice(0,5);
  const previousIncome=Number(previousSummary?.income||0),previousExpense=Number(previousSummary?.expense||0);
  const expenseChange=previousExpense>0?(totalExpense-previousExpense)/previousExpense*100:null;
  const savingsInsight=totalIncome>0?`মোট আয়ের ${Math.max(0,savingsRate).toFixed(1)}% সঞ্চয় হয়েছে।`:'আয়ের লেনদেন যোগ হলে সঞ্চয়ের হার দেখাবে।';
  const expenseInsight=topExpenses.length?`সবচেয়ে বেশি খরচ হয়েছে ${topExpenses[0].name} বিভাগে (${reportMoney(topExpenses[0].total)})।`:'এখনও কোনো ব্যয়ের বিভাগ নেই।';
  const changeInsight=expenseChange===null?'আগের সময়ের ব্যয় তুলনার জন্য পর্যাপ্ত তথ্য নেই.':`আগের মাসের তুলনায় ব্যয় ${Math.abs(expenseChange).toFixed(1)}% ${expenseChange>0?'বেড়েছে':expenseChange<0?'কমেছে':'একই রয়েছে'}।`;

  const expenseDonut=reportDonut(expenseCats,expenseTotal,'মোট ব্যয়',colors);
  const incomeDonut=reportDonut(incomeCats,incomeTotal,'মোট আয়',['#13a45b','#8bdc55','#1686df','#f2a51a','#8755df','#8793a3']);
  const donutLegend=(items,total,palette)=>items.slice(0,5).map((x,i)=>`<div><i style="background:${palette[i%palette.length]}"></i><span>${esc(x.name)}</span><b>${total?Math.round(Number(x.total||0)/total*100):0}%</b></div>`).join('')||'<small class="rpt-empty-inline">কোনো তথ্য নেই</small>';

  const overview=`
    <div class="rpt-stats-grid">
      ${reportCard('মোট আয়',totalIncome,`<img src="${monthIncomeIcon}" alt="">`,'green')}
      ${reportCard('মোট ব্যয়',totalExpense,`<img src="${monthExpenseIcon}" alt="">`,'red')}
      ${reportCard('নিট সঞ্চয়',net,`<img src="${monthSavingsIcon}" alt="">`,net>=0?'blue':'red')}
      ${reportCard('বর্তমান ব্যালেন্স',currentBalance,`<img src="${balanceWalletIcon}" alt="">`,'purple')}
    </div>
    <section class="rpt-panel">
      <div class="rpt-panel-head"><h3>${reportIcon(reportsChartIcon,'')}আয় বনাম ব্যয়</h3>
        <div class="rpt-chart-toggle"><button type="button" data-chart-mode="monthly" class="${reportChartMode==='monthly'?'active':''}">মাসিক</button><button type="button" data-chart-mode="weekly" class="${reportChartMode==='weekly'?'active':''}">সাপ্তাহিক</button></div>
      </div>
      <div class="rpt-chart"><div class="rpt-y-labels">${[chartTop,chartTop*.75,chartTop*.5,chartTop*.25,0].map(v=>`<span>${reportCompactMoney(v)}</span>`).join('')}</div>
        <div class="rpt-chart-main"><div class="rpt-grid-lines"><i></i><i></i><i></i><i></i><i></i></div><div class="rpt-month-bars">${chartBars}</div></div>
      </div><div class="rpt-legend"><span><i class="income-key"></i>আয়</span><span><i class="expense-key"></i>ব্যয়</span></div>
    </section>
    <div class="rpt-two-col">
      <section class="rpt-panel rpt-donut-panel"><div class="rpt-panel-head"><h3>${reportIcon(expenseWalletIcon,'')}ব্যয়ের বিভাগ</h3></div>
        <div class="rpt-donut-layout">${expenseDonut}<div class="rpt-donut-legend">${donutLegend(expenseCats,expenseTotal,colors)}</div></div>
      </section>
      <section class="rpt-panel rpt-saving-panel"><div class="rpt-panel-head"><h3>${reportIcon(monthSavingsIcon,'')}সঞ্চয়ের হার</h3></div>
        <div class="rpt-saving-ring" style="--saving:${savingsRingRate}%"><div><b>${savingsRate.toFixed(1)}%</b><small>সঞ্চয়</small></div></div>
        <p>সঞ্চয়: <b>${reportMoney(net)}</b></p><small>মোট আয়: ${reportMoney(totalIncome)}</small>
      </section>
    </div>`;

  const flow=`
    <div class="rpt-two-col">
      <section class="rpt-panel"><div class="rpt-panel-head"><h3>${reportIcon(incomeWalletIcon,'')}আয়ের উৎস</h3></div>${reportProgressRows(incomeCats,incomeTotal,'এই সময়ে কোনো আয় নেই','green',6)}</section>
      <section class="rpt-panel"><div class="rpt-panel-head"><h3>${reportIcon(expenseWalletIcon,'')}ব্যয়ের বিভাগ</h3></div>${reportProgressRows(expenseCats,expenseTotal,'এই সময়ে কোনো ব্যয় নেই','red',6)}</section>
    </div>
    <section class="rpt-panel"><div class="rpt-panel-head"><h3>${reportIcon(familyMembersIcon,'')}পরিবারের সদস্যভিত্তিক ব্যয়</h3></div>${reportProgressRows(members,totalExpense,'সদস্যভিত্তিক ব্যয়ের তথ্য নেই','purple',10)}</section>
    <section class="rpt-panel"><div class="rpt-panel-head"><h3>${reportIcon(bankIcon,'')}অ্যাকাউন্টভিত্তিক হিসাব</h3></div>
      ${accounts.length?accounts.map(a=>`<div class="rpt-account-row"><div><b>${esc(a.name)}</b><small>${esc(accountType(a.account_type))}</small></div><div><small>আয় ${reportMoney(a.income)} · ব্যয় ${reportMoney(a.expense)}</small><strong>${reportMoney(a.current_balance_paise)}</strong></div></div>`).join(''):'<div class="rpt-empty">কোনো সক্রিয় অ্যাকাউন্ট নেই।</div>'}
    </section>`;

  const monthlyCompare=chartMonths.slice(-3);
  const compareMax=Math.max(1,...monthlyCompare.flatMap(x=>[x.income,x.expense,Math.max(0,x.income-x.expense)]));
  const compareBars=monthlyCompare.map(x=>{
    const saving=Math.max(0,x.income-x.expense);
    return `<div class="rpt-compare-month"><div class="rpt-compare-bars">
      <div><i class="income-bar" style="height:${Math.max(2,x.income/compareMax*100)}%"></i><b>${x.income?reportCompactMoney(x.income):'₹0'}</b></div>
      <div><i class="expense-bar" style="height:${Math.max(2,x.expense/compareMax*100)}%"></i><b>${x.expense?reportCompactMoney(x.expense):'₹0'}</b></div>
      <div><i class="saving-bar" style="height:${Math.max(2,saving/compareMax*100)}%"></i><b>${reportCompactMoney(saving)}</b></div>
    </div><small>${x.label}</small></div>`;
  }).join('');

  const analysis=`
    <section class="rpt-panel"><div class="rpt-panel-head"><h3>${reportIcon(reportsChartIcon,'')}দৈনিক ব্যয়ের প্রবণতা</h3><span>নির্বাচিত সময়</span></div>
      ${days.some(x=>x.total>0)?areaSvg:'<div class="rpt-empty">এই সময়ে কোনো ব্যয়ের লেনদেন নেই।</div>'}
    </section>
    <div class="rpt-two-col">
      <section class="rpt-panel"><div class="rpt-panel-head"><h3>🏆 সর্বোচ্চ ব্যয়</h3></div>
        ${topExpenses.length?topExpenses.map((x,i)=>`<div class="rpt-top-expense"><span class="rpt-category-emoji">${reportCategoryEmoji(x.name)}</span><div class="rpt-top-expense-main"><b>${esc(x.name)}</b><div class="rpt-track"><i class="red" style="width:${expenseTotal?Number(x.total)/expenseTotal*100:0}%"></i></div></div><strong>${reportMoney(x.total)}</strong></div>`).join(''):'<div class="rpt-empty">কোনো ব্যয় নেই।</div>'}
      </section>
      <section class="rpt-panel"><div class="rpt-panel-head"><h3>${reportIcon(incomeWalletIcon,'')}আয়ের উৎস</h3></div>
        <div class="rpt-income-donut">${incomeDonut}</div><div class="rpt-donut-legend rpt-income-legend">${donutLegend(incomeCats,incomeTotal,['#13a45b','#8bdc55','#1686df','#f2a51a','#8755df','#8793a3'])}</div>
      </section>
    </div>
    <section class="rpt-panel"><div class="rpt-panel-head"><h3>${reportIcon(reportsChartIcon,'')}মাসিক তুলনা</h3><div class="rpt-legend compact"><span><i class="income-key"></i>আয়</span><span><i class="expense-key"></i>ব্যয়</span><span><i class="saving-key"></i>সঞ্চয়</span></div></div>
      <div class="rpt-compare-chart">${compareBars}</div>
    </section>
    <section class="rpt-panel rpt-insights-panel"><div class="rpt-panel-head"><h3>💡 এই সময়ের সারাংশ</h3></div>
      <div class="rpt-insight"><i>✓</i><span>${savingsInsight}</span></div>
      <div class="rpt-insight"><i>✓</i><span>${expenseInsight}</span></div>
      <div class="rpt-insight"><i>✓</i><span>${changeInsight}</span></div>
    </section>`;

  const tab=(key,label,icon)=>`<button type="button" class="rpt-tab ${reportSection===key?'active':''}" data-report-tab="${key}"><span class="rpt-tab-icon">${icon}</span><b>${label}</b></button>`;
  const content=`
    <div class="rpt-toolbar">
      <div class="rpt-tabs">
        ${tab('overview','সারাংশ',reportIcon(reportsChartIcon,''))}
        ${tab('flow','টাকার প্রবাহ',`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4"/></svg>`)}
        ${tab('analysis','বিশ্লেষণ',`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v9h9A9 9 0 1 1 12 3z"/><path d="M15 3.5A8 8 0 0 1 20.5 9H15z"/></svg>`)}
      </div>
      <div class="rpt-periods">
        ${[['month','এই মাস'],['previous','গত মাস'],['year','এই বছর']].map(([key,label])=>`<button type="button" class="${reportPeriod===key?'active':''}" data-report-period="${key}">${label}</button>`).join('')}
      </div>
      <div class="rpt-date-filter">
        <span>${reportIcon(calendarIcon,'')}<b>${range.label}: ${dateText(range.from)} – ${dateText(range.to)}</b></span>
        <button type="button" id="rptToggleCustom" aria-label="তারিখ নির্বাচন">☷</button>
      </div>
      <div class="rpt-custom-range" id="rptCustomRange" ${reportCustomOpen?'':'hidden'}>
        <label>শুরু <input type="date" id="rptFromDate" value="${reportCustomFrom||range.from}"></label>
        <label>শেষ <input type="date" id="rptToDate" value="${reportCustomTo||range.to}"></label>
        <button type="button" id="rptApplyCustom">প্রয়োগ</button>
      </div>
      <div class="rpt-range-line">মোট ${Number(summary?.count||0)}টি আয় ও ব্যয়ের লেনদেন</div>
    </div>
    <div class="rpt-content">${reportSection==='overview'?overview:reportSection==='flow'?flow:analysis}</div>`;

  if(!document.getElementById('premiumReportsStyles')){
    const style=document.createElement('style'); style.id='premiumReportsStyles';
    style.textContent=`
      #pageContent.reports-page{padding:8px 10px calc(108px + env(safe-area-inset-bottom))!important;overflow-y:auto!important;overscroll-behavior:contain}
      #pageContent.reports-page .rpt-toolbar{margin-bottom:8px}
      #pageContent.reports-page .rpt-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
      #pageContent.reports-page .rpt-tab{min-width:0;min-height:42px;padding:5px 3px;border:1px solid #dce7f6;border-radius:13px;background:#fff;color:#18345e;display:flex;align-items:center;justify-content:center;gap:3px;flex-direction:column;box-shadow:0 2px 7px #18345e0d}
      #pageContent.reports-page .rpt-tab.active{background:linear-gradient(135deg,#0788f5,#0750ad);color:#fff;border-color:#0b65c9}
      #pageContent.reports-page .rpt-tab-icon{height:19px;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:950}
      #pageContent.reports-page .rpt-tab-icon img{width:22px;height:22px;object-fit:contain}
      #pageContent.reports-page .rpt-tab b{font-size:11px;font-weight:950;line-height:1.1}
      #pageContent.reports-page .rpt-tab-icon svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
      #pageContent.reports-page .rpt-periods{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:7px}
      #pageContent.reports-page .rpt-periods button{border:1px solid #dce7f6;background:#fff;color:#18345e;border-radius:18px;padding:7px 4px;font-size:11px;font-weight:900}
      #pageContent.reports-page .rpt-periods button.active{background:#0758b8;color:#fff;border-color:#0758b8}
      #pageContent.reports-page .rpt-date-filter{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;padding:6px 9px;border-radius:12px;background:#fff;border:1px solid #e2eaf5;color:#53647c}
      #pageContent.reports-page .rpt-date-filter span{display:flex;align-items:center;gap:6px;min-width:0;font-size:9px;font-weight:850}
      #pageContent.reports-page .rpt-date-filter img{width:17px;height:17px;object-fit:contain}
      #pageContent.reports-page .rpt-date-filter button{border:0;border-radius:8px;background:#edf4ff;color:#1557a4;font-size:18px;font-weight:900;width:30px;height:28px}
      #pageContent.reports-page .rpt-custom-range{display:grid;grid-template-columns:1fr 1fr auto;align-items:end;gap:6px;padding:8px;background:#fff;border-radius:12px;margin-top:5px;border:1px solid #e3ebf6}
      #pageContent.reports-page .rpt-custom-range[hidden]{display:none}
      #pageContent.reports-page .rpt-custom-range label{font-size:9px;font-weight:900;color:#38516f;display:flex;flex-direction:column;gap:3px}
      #pageContent.reports-page .rpt-custom-range input{min-width:0;width:100%;border:1px solid #dce6f3;border-radius:7px;padding:5px;font-size:10px;font-weight:800;color:#17345c}
      #pageContent.reports-page .rpt-custom-range button{border:0;border-radius:8px;background:#0758b8;color:#fff;padding:7px 8px;font-size:10px;font-weight:900}
      #pageContent.reports-page .rpt-range-line{font-size:9px;color:#74839a;margin:5px 2px 0;font-weight:850}
      #pageContent.reports-page .rpt-stats-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-bottom:8px}
      #pageContent.reports-page .rpt-stat{min-width:0;min-height:62px;border:1px solid #fff;border-radius:15px;padding:7px 9px;display:flex;align-items:center;gap:8px;box-shadow:0 3px 9px #173d7012}
      #pageContent.reports-page .rpt-stat.green{background:linear-gradient(135deg,#e4fff0,#d2f7e4)}
      #pageContent.reports-page .rpt-stat.red{background:linear-gradient(135deg,#fff0f2,#ffe0e6)}
      #pageContent.reports-page .rpt-stat.blue{background:linear-gradient(135deg,#e8f7ff,#d8efff)}
      #pageContent.reports-page .rpt-stat.purple{background:linear-gradient(135deg,#f2ebff,#e7dcff)}
      #pageContent.reports-page .rpt-stat-icon{width:40px;height:40px;flex:none;border-radius:11px;background:#ffffffb8;display:grid;place-items:center}
      #pageContent.reports-page .rpt-stat-icon img{width:36px;height:36px;object-fit:contain}
      #pageContent.reports-page .rpt-stat-copy{min-width:0;display:flex;flex-direction:column;gap:2px}
      #pageContent.reports-page .rpt-stat-copy small{font-size:10px;color:#405675;font-weight:950}
      #pageContent.reports-page .rpt-stat-copy strong{font-size:clamp(15px,4vw,20px);font-weight:950;line-height:1.15;color:#123d72;white-space:nowrap}
      #pageContent.reports-page .rpt-stat.green strong{color:#078348}
      #pageContent.reports-page .rpt-stat.red strong{color:#cf3b50}
      #pageContent.reports-page .rpt-stat.purple strong{color:#6535ad}
      #pageContent.reports-page .rpt-panel{background:#fff;border:1px solid #e7eef8;border-radius:17px;padding:10px;margin-bottom:8px;box-shadow:0 3px 12px #173d7010;min-width:0}
      #pageContent.reports-page .rpt-panel-head{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px}
      #pageContent.reports-page .rpt-panel-head h3{margin:0;color:#102b5c;font-size:13px;font-weight:950;display:flex;align-items:center;gap:6px;min-width:0}
      #pageContent.reports-page .rpt-heading-icon{width:20px;height:20px;object-fit:contain;flex:none}
      #pageContent.reports-page .rpt-chart-toggle{display:flex;gap:3px;background:#edf3fb;border-radius:15px;padding:2px;flex:none}
      #pageContent.reports-page .rpt-chart-toggle button{border:0;background:transparent;color:#45617f;border-radius:13px;padding:4px 8px;font-size:9px;font-weight:950}
      #pageContent.reports-page .rpt-chart-toggle button.active{background:#0875d8;color:#fff;box-shadow:0 2px 5px #075db533}
      #pageContent.reports-page .rpt-chart{display:grid;grid-template-columns:35px minmax(0,1fr);gap:5px;height:132px}
      #pageContent.reports-page .rpt-y-labels{display:flex;flex-direction:column;justify-content:space-between;padding-bottom:17px;color:#7b899c;font-size:8px;text-align:right;font-weight:850}
      #pageContent.reports-page .rpt-chart-main{position:relative;min-width:0}
      #pageContent.reports-page .rpt-grid-lines{position:absolute;inset:0 0 17px;display:flex;flex-direction:column;justify-content:space-between}
      #pageContent.reports-page .rpt-grid-lines i{height:1px;background:#e8edf4;width:100%}
      #pageContent.reports-page .rpt-month-bars{position:absolute;inset:0;display:flex;justify-content:space-around;gap:3px}
      #pageContent.reports-page .rpt-month-col{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:3px;z-index:1}
      #pageContent.reports-page .rpt-bars{height:calc(100% - 17px);width:100%;display:flex;align-items:flex-end;justify-content:center;gap:2px;border-bottom:1px solid #aab9ce}
      #pageContent.reports-page .rpt-bar-wrap{height:100%;width:30%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;min-width:0}
      #pageContent.reports-page .rpt-bar-value{font-size:7px;line-height:9px;white-space:nowrap;font-weight:950;margin-bottom:2px}
      #pageContent.reports-page .rpt-bar-value.income-value{color:#087b43}
      #pageContent.reports-page .rpt-bar-value.expense-value{color:#075db6}
      #pageContent.reports-page .rpt-bars i{display:block;width:100%;min-height:0;border-radius:5px 5px 0 0}
      #pageContent.reports-page .income-bar{background:linear-gradient(180deg,#35cb75,#07964d)}
      #pageContent.reports-page .expense-bar{background:linear-gradient(180deg,#2997f4,#075ac0)}
      #pageContent.reports-page .saving-bar{background:linear-gradient(180deg,#a78bfa,#7045d8)}
      #pageContent.reports-page .rpt-month-col small{font-size:8px;color:#304b70;font-weight:950}
      #pageContent.reports-page .rpt-legend{display:flex;justify-content:center;gap:13px;font-size:9px;font-weight:950;color:#24466f;margin-top:5px;flex-wrap:wrap}
      #pageContent.reports-page .rpt-legend span{display:flex;align-items:center;gap:4px}
      #pageContent.reports-page .rpt-legend i{width:9px;height:9px;border-radius:3px;display:inline-block}
      #pageContent.reports-page .income-key{background:#12a85b}
      #pageContent.reports-page .expense-key{background:#0876d4}
      #pageContent.reports-page .saving-key{background:#8755df}
      #pageContent.reports-page .rpt-two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
      #pageContent.reports-page .rpt-donut-layout{display:flex;align-items:center;gap:7px}
      #pageContent.reports-page .rpt-donut{width:84px;height:84px;flex:none;border-radius:50%;display:grid;place-items:center;position:relative}
      #pageContent.reports-page .rpt-donut:before{content:"";position:absolute;inset:12px;border-radius:50%;background:#fff}
      #pageContent.reports-page .rpt-donut>div{position:relative;z-index:1;text-align:center;display:flex;flex-direction:column;gap:2px}
      #pageContent.reports-page .rpt-donut b{font-size:11px;color:#102b5c;font-weight:950}
      #pageContent.reports-page .rpt-donut small{font-size:8px;color:#74839a;font-weight:850}
      #pageContent.reports-page .rpt-donut-legend{flex:1;min-width:0}
      #pageContent.reports-page .rpt-donut-legend>div{display:grid;grid-template-columns:7px minmax(0,1fr) auto;gap:4px;align-items:center;margin:4px 0;font-size:8px;color:#334b6b;font-weight:900}
      #pageContent.reports-page .rpt-donut-legend i{width:7px;height:7px;border-radius:50%}
      #pageContent.reports-page .rpt-donut-legend span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:900}
      #pageContent.reports-page .rpt-donut-legend b{font-size:8px;font-weight:950}
      #pageContent.reports-page .rpt-saving-panel{text-align:center}
      #pageContent.reports-page .rpt-saving-panel .rpt-panel-head{text-align:left}
      #pageContent.reports-page .rpt-saving-ring{width:88px;height:88px;border-radius:50%;margin:2px auto 7px;background:conic-gradient(#13a45b var(--saving),#e8edf2 0);display:grid;place-items:center;position:relative}
      #pageContent.reports-page .rpt-saving-ring:before{content:"";position:absolute;inset:12px;background:#fff;border-radius:50%}
      #pageContent.reports-page .rpt-saving-ring>div{position:relative;display:flex;flex-direction:column;gap:1px}
      #pageContent.reports-page .rpt-saving-ring b{font-size:16px;color:#078348;font-weight:950}
      #pageContent.reports-page .rpt-saving-ring small{font-size:8px;color:#718198;font-weight:900}
      #pageContent.reports-page .rpt-saving-panel p{margin:0;color:#334b6b;font-size:9px;font-weight:950}
      #pageContent.reports-page .rpt-saving-panel>small{font-size:8px;color:#74839a;font-weight:850}
      #pageContent.reports-page .rpt-empty{padding:13px 7px;text-align:center;color:#8a97a9;font-size:10px;font-weight:900}
      #pageContent.reports-page .rpt-empty-inline{font-size:8px;font-weight:900;color:#8290a2}
      #pageContent.reports-page .rpt-rank-row{margin:8px 0}
      #pageContent.reports-page .rpt-rank-head{display:flex;align-items:center;justify-content:space-between;gap:5px;font-size:10px;color:#344d6d;font-weight:900}
      #pageContent.reports-page .rpt-rank-head span{display:flex;align-items:center;gap:5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      #pageContent.reports-page .rpt-rank-head b{font-size:10px;color:#18385f;white-space:nowrap;font-weight:950}
      #pageContent.reports-page .rpt-rank-dot{width:7px;height:7px;border-radius:50%;background:#1686df;flex:none}
      #pageContent.reports-page .rpt-rank-dot.green{background:#13a45b}
      #pageContent.reports-page .rpt-rank-dot.red{background:#e34e61}
      #pageContent.reports-page .rpt-rank-dot.purple{background:#8755df}
      #pageContent.reports-page .rpt-track{height:5px;background:#edf1f6;border-radius:8px;margin-top:4px;overflow:hidden}
      #pageContent.reports-page .rpt-track i{display:block;height:100%;border-radius:8px;background:linear-gradient(90deg,#1686df,#0759ba)}
      #pageContent.reports-page .rpt-track i.green{background:linear-gradient(90deg,#35c875,#07964d)}
      #pageContent.reports-page .rpt-track i.red{background:linear-gradient(90deg,#f06b7a,#cf3b50)}
      #pageContent.reports-page .rpt-track i.purple{background:linear-gradient(90deg,#a17ae9,#7045d8)}
      #pageContent.reports-page .rpt-account-row{display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid #edf1f6}
      #pageContent.reports-page .rpt-account-row>div{display:flex;flex-direction:column;gap:2px;min-width:0}
      #pageContent.reports-page .rpt-account-row b{font-size:11px;color:#18385f;font-weight:950}
      #pageContent.reports-page .rpt-account-row small{font-size:9px;color:#75849a;font-weight:900}
      #pageContent.reports-page .rpt-account-row strong{font-size:11px;color:#0c6b43;text-align:right;font-weight:950}
      #pageContent.reports-page .rpt-area-svg{display:block;width:100%;height:auto;min-height:125px}
      #pageContent.reports-page .rpt-top-expense{display:flex;align-items:center;gap:5px;padding:7px 0;border-bottom:1px solid #edf1f6}
      #pageContent.reports-page .rpt-top-expense:last-child{border-bottom:0}
      #pageContent.reports-page .rpt-category-emoji{font-size:17px;width:22px;text-align:center;flex:none}
      #pageContent.reports-page .rpt-top-expense-main{min-width:0;flex:1}
      #pageContent.reports-page .rpt-top-expense-main b{font-size:9px;font-weight:950;color:#334b6b}
      #pageContent.reports-page .rpt-top-expense strong{font-size:9px;font-weight:950;color:#c83f54;white-space:nowrap}
      #pageContent.reports-page .rpt-income-donut{display:flex;justify-content:center}
      #pageContent.reports-page .rpt-income-legend{margin-top:5px}
      #pageContent.reports-page .rpt-compare-chart{height:130px;display:flex;justify-content:space-around;gap:8px;border-bottom:1px solid #bdc9d8;padding:0 3px}
      #pageContent.reports-page .rpt-compare-month{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px}
      #pageContent.reports-page .rpt-compare-bars{height:100%;width:100%;display:flex;align-items:flex-end;justify-content:center;gap:3px}
      #pageContent.reports-page .rpt-compare-bars>div{height:100%;width:27%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;min-width:0}
      #pageContent.reports-page .rpt-compare-bars i{display:block;width:100%;border-radius:4px 4px 0 0;min-height:2px}
      #pageContent.reports-page .rpt-compare-bars b{font-size:7px;font-weight:950;white-space:nowrap;color:#344b6a;margin-bottom:2px}
      #pageContent.reports-page .rpt-compare-month small{font-size:9px;font-weight:950;color:#334b6b}
      #pageContent.reports-page .rpt-legend.compact{gap:6px;font-size:8px}
      #pageContent.reports-page .rpt-insight{display:flex;align-items:flex-start;gap:7px;padding:7px 0;color:#405675;font-size:10px;font-weight:950;border-top:1px solid #eef2f7}
      #pageContent.reports-page .rpt-insight:first-of-type{border-top:0}
      #pageContent.reports-page .rpt-insight i{width:17px;height:17px;border-radius:50%;background:#e3f8ec;color:#078348;display:grid;place-items:center;font-style:normal;font-size:11px;flex:none;font-weight:950}
      @media(min-width:600px){#pageContent.reports-page{max-width:760px;margin:0 auto;padding-left:15px!important;padding-right:15px!important}#pageContent.reports-page .rpt-stat{min-height:68px}#pageContent.reports-page .rpt-stat-copy strong{font-size:21px}#pageContent.reports-page .rpt-panel{padding:12px}}
      @media(max-width:380px){#pageContent.reports-page{padding-left:7px!important;padding-right:7px!important}#pageContent.reports-page .rpt-panel{padding:8px}#pageContent.reports-page .rpt-donut{width:74px;height:74px}#pageContent.reports-page .rpt-saving-ring{width:78px;height:78px}}
    `;
    document.head.appendChild(style);
  }

  render('রিপোর্ট',content,true);
  $('pageContent')?.classList.add('reports-page');
  document.querySelectorAll('[data-report-period]').forEach(button=>button.addEventListener('click',()=>{
    reportPeriod=button.dataset.reportPeriod; reportCustomOpen=false; reportsPage();
  }));
  document.querySelectorAll('[data-report-tab]').forEach(button=>button.addEventListener('click',()=>{
    reportSection=button.dataset.reportTab; reportsPage();
  }));
  document.querySelectorAll('[data-chart-mode]').forEach(button=>button.addEventListener('click',()=>{
    reportChartMode=button.dataset.chartMode; reportsPage();
  }));
  $('rptToggleCustom')?.addEventListener('click',()=>{
    reportCustomOpen=!reportCustomOpen; reportsPage();
  });
  $('rptApplyCustom')?.addEventListener('click',()=>{
    const from=$('rptFromDate')?.value||'',to=$('rptToDate')?.value||'';
    if(!from||!to||from>to)return alert('সঠিক শুরু ও শেষ তারিখ নির্বাচন করুন।');
    reportCustomFrom=from;reportCustomTo=to;reportPeriod='custom';reportCustomOpen=false;reportsPage();
  });
}
/* =================== END PREMIUM REPORTS DASHBOARD =================== */



/* মাসভিত্তিক স্বয়ংক্রিয় সঞ্চয়ের ইতিহাস — শুধুমাত্র আয়/ব্যয়ের লেনদেন থেকে গণনা */
async function savingsHistoryPage(selectedMonth = today().slice(0,7), overviewMode = 'dates') {
  const month = /^\d{4}-\d{2}$/.test(selectedMonth) ? selectedMonth : today().slice(0,7);
  const [dailyRows, totals] = await Promise.all([
    rows(`SELECT transaction_date AS day,
      SUM(CASE WHEN transaction_type='income' THEN amount_paise ELSE 0 END) AS income_paise,
      SUM(CASE WHEN transaction_type='expense' THEN amount_paise ELSE 0 END) AS expense_paise
      FROM transactions WHERE is_deleted=0 AND substr(transaction_date,1,7)=?
      AND transaction_type IN ('income','expense')
      GROUP BY transaction_date ORDER BY transaction_date ASC`, [month]),
    first(`SELECT
      COALESCE(SUM(CASE WHEN transaction_type='income' THEN amount_paise ELSE 0 END),0) AS income_paise,
      COALESCE(SUM(CASE WHEN transaction_type='expense' THEN amount_paise ELSE 0 END),0) AS expense_paise
      FROM transactions WHERE is_deleted=0 AND substr(transaction_date,1,7)=?
      AND transaction_type IN ('income','expense')`, [month])
  ]);
  const fmt = value => '₹' + (Number(value||0)/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const dateLabel = value => { const [y,m,d]=String(value).slice(0,10).split('-'); return `${d}/${m}/${y}`; };
  let running = 0;
  const history = dailyRows.map(r => {
    const income = Number(r.income_paise||0), expense = Number(r.expense_paise||0);
    running += income-expense;
    return {...r,income,expense,balance:running};
  });
  const incomeTotal=Number(totals?.income_paise||0), expenseTotal=Number(totals?.expense_paise||0), net=incomeTotal-expenseTotal;
  const max=Math.max(1,...history.map(r=>Math.abs(r.balance)));
  const chartW=380, chartH=238, padX=58, padY=30;
  const chartMax=Math.max(1000,Math.ceil(Math.max(0,...history.map(r=>r.balance/100))/1000)*1000);
  const chartTicks=[0,.25,.5,.75,1];
  const chartPoints=history.map((r,i)=>{
    const plotLeft=padX+30, plotRight=chartW-48;
    const x=history.length<=1?(plotLeft+plotRight)/2:plotLeft+i*(plotRight-plotLeft)/(history.length-1);
    const y=chartH-padY-(Math.max(0,r.balance/100)/chartMax)*(chartH-2*padY);
    return {x,y,r};
  });
  const chartLine=chartPoints.map(p=>`${p.x},${p.y}`).join(' ');
  const chartArea=chartPoints.length?`${chartPoints[0].x},${chartH-padY} ${chartLine} ${chartPoints[chartPoints.length-1].x},${chartH-padY}`:'';
  const chart = chartPoints.length ? `
    <div class="savings-chart-wrap">
      <svg class="savings-chart" viewBox="0 0 ${chartW} ${chartH}" role="img" aria-label="তারিখ অনুযায়ী অবশিষ্টের রেখাচিত্র">
        <defs><linearGradient id="savingsChartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#16a05c" stop-opacity=".32"/><stop offset="100%" stop-color="#16a05c" stop-opacity=".04"/></linearGradient></defs>
        ${chartTicks.map(v=>`<line x1="${padX}" x2="${chartW}" y1="${padY+v*(chartH-2*padY)}" y2="${padY+v*(chartH-2*padY)}" stroke="#dfe6f0" stroke-width="1.2"/><text x="${padX-9}" y="${padY+v*(chartH-2*padY)+4}" text-anchor="end" font-size="11" font-weight="800" fill="#344b6c">${Math.round(chartMax*(1-v)).toLocaleString('en-IN')}</text>`).join('')}
        <polygon points="${chartArea}" fill="url(#savingsChartFill)"/>
        <polyline points="${chartLine}" fill="none" stroke="#159b65" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        ${chartPoints.map((p,i)=>{const labelY=Math.max(20,p.y-19);const labelX=Math.max(48,Math.min(chartW-48,p.x));return `<circle cx="${p.x}" cy="${p.y}" r="6" fill="#159b65" stroke="#fff" stroke-width="2.5"/><rect x="${labelX-39}" y="${labelY-15}" width="78" height="23" rx="8" fill="#fff" stroke="${i===0?'#159b65':'#1769d2'}" stroke-width="1.2"/><text x="${labelX}" y="${labelY+1}" text-anchor="middle" font-size="10" font-weight="950" fill="${i===0?'#08783d':'#1454a2'}">${fmt(p.r.balance)}</text>`}).join('')}
      </svg>
      <div class="savings-chart-labels">${chartPoints.map(p=>`<span>${dateLabel(p.r.day).slice(0,5)}</span>`).join('')}</div>
    </div>` : `<div class="savings-history-empty">সঞ্চয়ের রেখাচিত্র দেখানোর মতো তথ্য নেই।</div>`;
  const overview = overviewMode==='compare' ? `
    <div class="savings-compare-grid">
      <div class="savings-overview-card income"><small>মোট আয়</small><strong>${fmt(incomeTotal)}</strong></div>
      <div class="savings-overview-card expense"><small>মোট ব্যয়</small><strong>${fmt(expenseTotal)}</strong></div>
    </div>
    <div class="savings-compare-bars">
      <div><span>আয়</span><i><b class="income-bar" style="width:${incomeTotal/Math.max(1,incomeTotal,expenseTotal)*100}%"></b></i><strong>${fmt(incomeTotal)}</strong></div>
      <div><span>ব্যয়</span><i><b class="expense-bar" style="width:${expenseTotal/Math.max(1,incomeTotal,expenseTotal)*100}%"></b></i><strong>${fmt(expenseTotal)}</strong></div>
    </div>` : `
    <div class="savings-compare-grid savings-compare-three">
      <div class="savings-overview-card income"><span class="overview-icon">↑</span><div><small>মোট আয়</small><strong>${fmt(incomeTotal)}</strong></div></div>
      <div class="savings-overview-card expense"><span class="overview-icon">↓</span><div><small>মোট ব্যয়</small><strong>${fmt(expenseTotal)}</strong></div></div>
      <div class="savings-overview-card balance"><span class="overview-icon">=</span><div><small>মোট অবশিষ্ট</small><strong>${fmt(net)}</strong></div></div>
    </div>
    <div class="savings-formula">হিসাব: <b class="plus">${fmt(incomeTotal)}</b> − <b class="minus">${fmt(expenseTotal)}</b> = <b class="result">${fmt(net)}</b></div>
    ${chart}`;
  render('এই মাসের সঞ্চয়', `
    <style>
      .savings-history-page{display:grid;gap:9px;padding-bottom:calc(120px + env(safe-area-inset-bottom));min-width:0}
      .savings-month-picker{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 15px;background:#fff;border:1px solid #dce6f5;border-radius:14px;box-shadow:0 3px 10px #183c700c;color:#102b5c;font-weight:900}
      .savings-month-picker input{border:0;background:transparent;color:#102b5c;font:inherit;font-size:14px;min-width:0;max-width:58%}
      .savings-history-heading{font-size:16px;font-weight:950;color:#102b5c;margin:4px 2px}
      .savings-history-table{background:#fff;border:1px solid #dce6f5;border-radius:14px;overflow:hidden;box-shadow:0 3px 10px #183c700c;min-width:0}
      .savings-history-grid{display:grid;grid-template-columns:minmax(0,1.28fr) repeat(3,minmax(0,.92fr));align-items:center;gap:3px;padding:15px 7px;border-bottom:1px solid #edf1f7;text-align:right;font-size:clamp(10px,2.85vw,14px);font-weight:950;font-variant-numeric:tabular-nums}
      .savings-history-grid>*:first-child{text-align:left;min-width:0}.savings-history-grid>span{min-width:0;white-space:nowrap}
      .savings-history-grid.header{background:#eaf2ff;color:#173b70;font-size:clamp(9px,2.55vw,12px);font-weight:950;padding:13px 7px}
      .savings-history-grid .date{color:#243b60;font-weight:950;white-space:nowrap;display:flex;align-items:center;gap:5px;font-size:clamp(9px,2.65vw,13px)}.savings-history-grid .date svg{width:17px;height:17px;flex:none;color:#1454a2;stroke:currentColor;stroke-width:2.5;fill:none}
      .savings-history-grid .income{color:#08783d;font-weight:950;white-space:nowrap}.savings-history-grid .expense{color:#c42d38;font-weight:950;white-space:nowrap}.savings-history-grid .balance{color:#1454a2;font-weight:950;white-space:nowrap}
      .savings-overview{background:#fff;border:1px solid #dce6f5;border-radius:18px;padding:14px 16px;box-shadow:0 3px 10px #183c700c;display:grid;gap:11px;min-width:0}
      .savings-overview-title{font-size:23px;font-weight:950;color:#102b5c}
      .savings-overview select{width:100%;height:44px;min-height:44px;padding:0 12px;border:1px solid #cbd8ec;border-radius:11px;background:#fff;color:#102b5c;font-weight:950;font-size:clamp(13px,3.4vw,16px);line-height:1.2;outline:none;box-shadow:none}.savings-overview select:focus{border-color:#cbd8ec;box-shadow:none}
      .savings-compare-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
      .savings-compare-three{grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
      .savings-overview-card{min-width:0;padding:7px 5px;border-radius:12px;background:#eff8f1;display:flex;align-items:center;gap:4px;overflow:hidden}
      .savings-overview-card .overview-icon{flex:0 0 24px;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:#d5f5df;color:#159b55;font-size:19px;font-weight:950;line-height:1}
      .savings-overview-card.expense .overview-icon{background:#ffe0e3;color:#d83d48}
      .savings-overview-card.balance .overview-icon{background:#d8eaff;color:#1762bb}
      .savings-overview-card>div{min-width:0;flex:1 1 auto}.savings-overview-card small{display:block;font-size:clamp(9px,2.45vw,12px);font-weight:950;color:#344b6c;white-space:nowrap;overflow:hidden;text-overflow:clip}
      .savings-overview-card strong{display:block;margin-top:5px;font-size:clamp(9px,2.55vw,13px);line-height:1.2;font-weight:950;white-space:nowrap;overflow:visible;letter-spacing:-.25px;color:#08783d}
      .savings-formula{padding:13px 7px;border-radius:14px;background:#e8f1ff;color:#102b5c;text-align:center;font-size:clamp(10px,2.8vw,15px);font-weight:950;white-space:nowrap;letter-spacing:-.2px;overflow:hidden}
      .savings-formula .plus{color:#08783d}.savings-formula .minus{color:#c42d38}.savings-formula .result{color:#1454a2}
      .savings-overview-card.expense{background:#fff0f1}.savings-overview-card.expense strong{color:#c42d38}
      .savings-overview-card.balance{background:#e8f2ff}.savings-overview-card.balance strong{color:#1454a2}
      .savings-compare-bars{display:grid;gap:13px}
      .savings-compare-bars>div{display:grid;grid-template-columns:34px minmax(0,1fr) auto;gap:8px;align-items:center;font-size:11px;font-weight:850;color:#344b6c}
      .savings-compare-bars i{height:9px;border-radius:9px;background:#edf1f7;overflow:hidden}
      .savings-compare-bars b{display:block;height:100%;border-radius:9px;background:#16a05c}
      .savings-compare-bars b.expense-bar{background:#df5963}
      .savings-compare-bars strong{font-size:11px;color:#123f83;font-weight:950;font-variant-numeric:tabular-nums}
      .savings-chart-wrap{padding:12px 2px 16px;min-height:250px}
      .savings-chart{display:block;width:100%;height:auto;overflow:visible;max-height:none}
      .savings-chart-labels{display:flex;justify-content:space-between;gap:4px;padding:4px 2px 0;color:#243b60;font-size:clamp(11px,2.9vw,14px);font-weight:950}
      .savings-history-empty{padding:18px;text-align:center;color:#748197;font-size:12px}
      @media(max-width:390px){.savings-overview select{height:42px;min-height:42px;padding:0 10px;font-size:13px}.savings-overview{padding:14px 10px}.savings-compare-three{gap:5px}.savings-overview-card{padding:6px 4px;gap:3px}.savings-overview-card .overview-icon{flex-basis:22px;width:22px;height:22px;font-size:17px}.savings-overview-card small{font-size:9px}.savings-overview-card strong{font-size:clamp(8.5px,2.35vw,10px);letter-spacing:-.35px}.savings-history-grid{grid-template-columns:minmax(0,1.2fr) repeat(3,minmax(0,.9fr));gap:2px;padding-left:6px;padding-right:6px;font-size:clamp(9px,2.55vw,11px)}.savings-history-grid.header{font-size:clamp(8px,2.25vw,10px)}.savings-history-grid .date{font-size:clamp(8.5px,2.4vw,10px);gap:3px}.savings-history-grid .date svg{width:15px;height:15px}.savings-formula{font-size:clamp(9px,2.55vw,11px);padding:12px 4px}}
    </style>
    <div class="savings-history-page">
      <label class="savings-month-picker"><span>▦ মাস নির্বাচন</span><input id="savingsMonth" type="month" value="${month}"></label>
      <div class="savings-history-table">
        ${history.length ? `<div class="savings-history-grid header"><span>তারিখ</span><span>আয় (₹)</span><span>ব্যয় (₹)</span><span>অবশিষ্ট (₹)</span></div>` + history.slice().reverse().map(r=>`<div class="savings-history-grid"><span class="date"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M7 14h2M12 14h2M7 18h2M12 18h2"/></svg>${dateLabel(r.day)}</span><span class="income">+ ${fmt(r.income)}</span><span class="expense">− ${fmt(r.expense)}</span><span class="balance">${fmt(r.balance)}</span></div>`).join('') : `<div class="savings-history-empty">এই মাসে কোনো আয় বা ব্যয়ের লেনদেন নেই।</div>`}
      </div>
      <section class="savings-overview">
        <select id="savingsOverviewMode" aria-label="Overview নির্বাচন">
          <option value="dates" ${overviewMode==='dates'?'selected':''}>তারিখ অনুযায়ী Overview</option>
          <option value="compare" ${overviewMode==='compare'?'selected':''}>আয়-ব্যয়ের তুলনা</option>
        </select>
        ${overview}
      </section>
    </div>
  `, true, true, 'savingsHistory');
  $('savingsMonth')?.addEventListener('change', e=>savingsHistoryPage(e.target.value,overviewMode));
  $('savingsOverviewMode')?.addEventListener('change', e=>savingsHistoryPage(month,e.target.value));
}

/* হোমপেজের মাসিক আয়/ব্যয়ের জন্য আলাদা ইতিহাস — সাধারণ লেনদেন পেজের ফিল্টার অক্ষত থাকে */
async function monthTypeHistoryPage(type) {
  const isIncome = type === 'income';
  const month = today().slice(0,7);
  const label = isIncome ? 'এই মাসের আয়' : 'এই মাসের ব্যয়';
  const data = await rows(`SELECT t.*,a.name AS account_name,c.name AS category_name,fm.name AS member_name
    FROM transactions t LEFT JOIN accounts a ON a.id=t.account_id
    LEFT JOIN categories c ON c.id=t.category_id LEFT JOIN family_members fm ON fm.id=t.member_id
    WHERE t.is_deleted=0 AND t.transaction_type=? AND substr(t.transaction_date,1,7)=?
    ORDER BY t.transaction_date DESC,t.id DESC`, [type, month]);
  const total = data.reduce((sum,t)=>sum+Number(t.amount_paise||0),0);
  const groups = {};
  data.forEach(t=>{const d=String(t.transaction_date||'').slice(0,10);(groups[d] ||= []).push(t);});
  const monthName = new Intl.DateTimeFormat('bn-IN',{month:'long',year:'numeric'}).format(new Date(Number(month.slice(0,4)),Number(month.slice(5,7))-1,1));
  const renderRow = t => `
    <article class="tx-item ${type}">
      <button type="button" class="tx-main" data-month-detail="${t.id}">
        <span class="tx-icon ${type}">${isIncome?'↙':'↗'}</span>
        <span class="tx-copy"><strong>${esc(t.title || t.category_name || (isIncome?'আয়':'ব্যয়'))}</strong><small>${esc(t.category_name||'অন্যান্য')} · ${esc(t.account_name||'অ্যাকাউন্ট')}${t.member_name?' · '+esc(t.member_name):''}</small></span>
        <span class="tx-amount ${type}">${isIncome?'+':'−'}${money(t.amount_paise)}</span><span class="tx-chevron">›</span>
      </button>
      <div class="tx-detail" id="month-detail-${t.id}" hidden>
        <div><span>ধরন</span><b>${isIncome?'আয়':'ব্যয়'}</b></div><div><span>তারিখ</span><b>${dateText(t.transaction_date)}</b></div>
        <div><span>ক্যাটাগরি</span><b>${esc(t.category_name||'অন্যান্য')}</b></div><div><span>অ্যাকাউন্ট</span><b>${esc(t.account_name||'—')}</b></div>
        ${t.member_name?`<div><span>পরিবারের সদস্য</span><b>${esc(t.member_name)}</b></div>`:''}<div><span>নোট</span><b>${esc(t.note||'নেই')}</b></div>
        <div class="tx-actions"><button data-month-edit="${t.id}">সম্পাদনা</button><button class="danger-action" data-month-delete="${t.id}">মুছুন</button></div>
      </div>
    </article>`;
  render(label, `
    <style>
      .month-history{display:grid;gap:11px;padding-bottom:18px}.month-history-summary{padding:13px 15px;border-radius:14px;background:${isIncome?'linear-gradient(135deg,#d8ffe5,#a8f0c1)':'linear-gradient(135deg,#ffe0e2,#ffc3cb)'};color:${isIncome?'#087542':'#b72e42'};display:flex;justify-content:space-between;align-items:center;gap:8px}
      .month-history-summary small{display:block;font-size:11px;font-weight:850}.month-history-summary strong{display:block;margin-top:4px;font-size:20px;font-weight:950}.month-history-date{display:flex;justify-content:space-between;align-items:center;color:#173a6c;font-size:12px;font-weight:950;margin:3px 0 5px}.month-history-date small{color:#70819a;font-size:10px;font-weight:800}
      .month-history-empty{padding:24px 12px;text-align:center;border:1px dashed #cbd9ec;border-radius:13px;background:#fff;color:#6b7e98;font-size:12px;font-weight:800}
      .tx-item{margin-bottom:6px;border:1px solid #e4ecf7;border-radius:13px;background:#fff;box-shadow:0 2px 8px #173d700c;overflow:hidden}.tx-main{display:flex;align-items:center;gap:8px;width:100%;padding:9px 8px;border:0;background:transparent;text-align:left}.tx-icon{width:34px;height:34px;flex:none;display:grid;place-items:center;border-radius:11px;font-size:19px;font-weight:950}.tx-icon.income{background:#e0f8e9;color:#0a8b50}.tx-icon.expense{background:#fff0e9;color:#d45b42}.tx-copy{flex:1;min-width:0}.tx-copy strong{display:block;color:#122f59;font-size:12px;font-weight:950;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tx-copy small{display:block;margin-top:3px;color:#6c7f99;font-size:9px;font-weight:750;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tx-amount{flex:none;font-size:11px;font-weight:950;white-space:nowrap}.tx-amount.income{color:#07834b}.tx-amount.expense{color:#c83d4e}.tx-chevron{color:#8293aa;font-size:22px}.tx-detail{padding:8px 10px;border-top:1px solid #edf2f8;background:#f8fbff}.tx-detail[hidden]{display:none}.tx-detail>div:not(.tx-actions){display:flex;justify-content:space-between;gap:10px;padding:4px 0;font-size:10px}.tx-detail span{color:#71829a}.tx-detail b{color:#1a365e;text-align:right}.tx-actions{display:flex;justify-content:flex-end;gap:7px;margin-top:7px}.tx-actions button{border:0;border-radius:8px;padding:6px 10px;background:#e6efff;color:#164b96;font-size:10px;font-weight:900}.tx-actions .danger-action{background:#ffeaec;color:#bd3447}
    </style>
    <section class="month-history">
      <div class="month-history-summary"><div><small>${label} · ${esc(monthName)}</small><strong>${money(total)}</strong></div><b>${data.length} টি লেনদেন</b></div>
      ${Object.keys(groups).length ? Object.entries(groups).map(([date,items])=>`<section><div class="month-history-date"><span>${dateText(date)}</span><small>${items.length} টি লেনদেন</small></div>${items.map(renderRow).join('')}</section>`).join('') : `<div class="month-history-empty">এই মাসে কোনো ${isIncome?'আয়ের':'ব্যয়ের'} লেনদেন নেই।</div>`}
    </section>
  `, true, true, isIncome ? 'monthIncome' : 'monthExpense');
  document.querySelectorAll('[data-month-detail]').forEach(b=>b.addEventListener('click',()=>{const el=$(`month-detail-${b.dataset.monthDetail}`);if(el)el.hidden=!el.hidden;}));
  document.querySelectorAll('[data-month-edit]').forEach(b=>b.addEventListener('click',()=>editTransaction(Number(b.dataset.monthEdit))));
  document.querySelectorAll('[data-month-delete]').forEach(b=>b.addEventListener('click',()=>deleteTransaction(Number(b.dataset.monthDelete))));
}

/* নেভিগেশন */
function openPage(page) {
  if(page==='home')homePage();
  else if(page==='transactions')transactionsPage();
  else if(page==='more')morePage();
  else if(page==='accounts')accountsPage();
  else if(page==='cashHistory'||page==='bankHistory')accountHistoryPage(page);
  else if(page==='savingsHistory')savingsHistoryPage();
  else if(page==='monthIncome'||page==='monthExpense')monthTypeHistoryPage(page==='monthIncome'?'income':'expense');
  else if(page==='transfer')transferPage();
  else if(page==='recycle')recycleBinPage();
  else if(page==='backup')backupPage();
  else if(page==='family')familyPage();
  else if(page==='profile')profilePage();
  else if(page==='reminders')remindersPage();
  else if(page==='categories')categoriesPage();
  else if(page==='calendar')calendarPage();
  else if(page==='schedulePayments')schedulePaymentsPage();
  else if(page==='shopping')shoppingPage();
  else if(page==='marketPrices')marketPriceListPage();
  else if(page==='goals')goalsPage();
  else if(page.startsWith('goalHistory:'))savingsGoalHistoryPage(Number(page.split(':')[1]));
  else if(page==='financialNotes')financialNotesPage();
  else if(page==='income')openEntry('income');
  else if(page==='expense')openEntry('expense');
  else if(page==='budget')budgetPage({ rows, first, run, render, money, toPaise, today, esc, openPage });
  else if(page==='budgetHistory')budgetHistoryPage({ rows, render, money, today, esc });
  else if(page==='reports')reportsPage();
  else if(page==='debts')debtsPage();
  else if(page==='debtAdd')debtAddPage();
  else if(page.startsWith('debtDetail:'))debtDetailPage(Number(page.split(':')[1]));
}


/* ================= DEBT MANAGER ================= */

let debtPhoneColumnReady = false;
async function ensureDebtPhoneColumn() {
  if (debtPhoneColumnReady) return;
  try {
    await run('ALTER TABLE debts ADD COLUMN phone TEXT', []);
  } catch (error) {
    // Existing installations already have this column; keep all old data intact.
    if (!String(error?.message || error).toLowerCase().includes('duplicate column')) throw error;
  }
  debtPhoneColumnReady = true;
}

async function debtAddPage() {
  await ensureDebtPhoneColumn();
  const accounts = await activeAccounts();
  const accountOptions = accounts.map(a =>
    `<option value="${Number(a.id)}">${esc(a.name)} — ${money(a.current_balance_paise)}</option>`
  ).join('');

  render('নতুন ধার সংগ্রহ করুন', `
    <section class="entry-form debt-add-form" style="padding:12px!important;margin:0 0 14px">
      <style>
        /* Compact debt form controls; keep the optional note field unchanged. */
        .debt-add-form label { margin:6px 0 3px!important; font-size:14px; line-height:1.25; }
        .debt-add-form input,
        .debt-add-form select { min-height:44px!important; height:44px!important; padding:8px 10px!important; margin-bottom:3px!important; border-radius:11px!important; font-size:14px!important; }
        .debt-add-form textarea { min-height:112px; padding:12px!important; margin-bottom:8px!important; }
        .debt-add-form .debt-add-grid { row-gap:5px!important; column-gap:10px!important; }
        .debt-add-form #debtSaveButton { min-height:48px; padding:10px 12px!important; margin-top:8px!important; border-radius:12px!important; }
      </style>
      <div class="debt-add-grid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 10px">
        <div style="min-width:0">
          <label for="debtType">ধরন</label>
          <select id="debtType" required style="width:100%;min-width:0">
            <option value="given">আমি ধার দিয়েছি</option>
            <option value="taken">আমি ধার নিয়েছি</option>
          </select>
        </div>
        <div style="min-width:0">
          <label for="debtPerson">ব্যক্তির নাম</label>
          <input id="debtPerson" maxlength="80" required placeholder="নাম লিখুন" style="width:100%;min-width:0">
        </div>
        <div style="min-width:0">
          <label for="debtPhone">ফোন নম্বর (ঐচ্ছিক)</label>
          <input id="debtPhone" type="tel" inputmode="tel" maxlength="20" placeholder="মোবাইল নম্বর" style="width:100%;min-width:0">
        </div>
        <div style="min-width:0">
          <label for="debtAmount">টাকার পরিমাণ (₹)</label>
          <input id="debtAmount" type="number" min="0.01" step="0.01" inputmode="decimal" required placeholder="যেমন 500" style="width:100%;min-width:0">
        </div>
        <div style="min-width:0">
          <label for="debtAccount">অ্যাকাউন্ট</label>
          <select id="debtAccount" required style="width:100%;min-width:0">
            ${accountOptions || '<option value="">আগে একটি সক্রিয় অ্যাকাউন্ট তৈরি করুন</option>'}
          </select>
        </div>
        <div style="min-width:0">
          <label for="debtDate">তারিখ</label>
          <input id="debtDate" type="date" value="${today()}" required style="width:100%;min-width:0">
        </div>
        <div style="min-width:0">
          <label for="debtDueDate">ফেরতের শেষ তারিখ</label>
          <input id="debtDueDate" type="date" style="width:100%;min-width:0">
        </div>
        <div style="grid-column:1/-1;min-width:0">
          <label for="debtNote">নোট (ঐচ্ছিক)</label>
          <textarea id="debtNote" rows="2" maxlength="500" placeholder="প্রয়োজনীয় তথ্য" style="width:100%;min-width:0"></textarea>
        </div>
      </div>
      <button class="save-btn" id="debtSaveButton" type="button" style="width:100%;margin-top:12px" ${accounts.length ? '' : 'disabled'}>✓ ধার সংরক্ষণ করুন</button>
    </section>
  `, true, false, 'debtAdd');

  $('debtSaveButton')?.addEventListener('click', async buttonEvent => {
    const person = $('debtPerson')?.value.trim() || '';
    const phone = $('debtPhone')?.value.trim() || '';
    const amount = toPaise($('debtAmount')?.value);
    const type = $('debtType')?.value;
    const accountId = Number($('debtAccount')?.value);
    const date = $('debtDate')?.value || today();
    const dueDate = $('debtDueDate')?.value || null;
    const note = $('debtNote')?.value.trim() || '';

    if (!person) return alert('ব্যক্তির নাম লিখুন।');
    if (amount === null || amount <= 0) return alert('সঠিক টাকার পরিমাণ লিখুন।');
    if (!['given', 'taken'].includes(type)) return alert('ধার নেওয়া বা দেওয়ার ধরন নির্বাচন করুন।');
    if (!date) return alert('তারিখ নির্বাচন করুন।');
    if (dueDate && dueDate < date) return alert('ফেরতের শেষ তারিখ ধার নেওয়া/দেওয়ার তারিখের আগে হতে পারবে না।');

    const account = await first('SELECT * FROM accounts WHERE id=? AND is_active=1', [accountId]);
    if (!account) return alert('সক্রিয় অ্যাকাউন্ট নির্বাচন করুন।');

    const isGiven = type === 'given';
    const transactionType = isGiven ? 'expense' : 'income';
    const balanceChange = isGiven ? -amount : amount;
    if (isGiven && Number(account.current_balance_paise) < amount) {
      return alert('এই অ্যাকাউন্টে পর্যাপ্ত ব্যালেন্স নেই।');
    }

    const submitButton = $('debtSaveButton');
    if (submitButton) submitButton.disabled = true;
    try {
      await db.executeSet([
        {
          statement: `INSERT INTO transactions
            (transaction_type,amount_paise,account_id,category_id,member_id,title,note,transaction_date)
            VALUES(?,?,?,NULL,NULL,?,?,?)`,
          values: [transactionType, amount, accountId,
            isGiven ? `ধার দেওয়া — ${person}` : `ধার নেওয়া — ${person}`,
            note || 'ধার-দেনার প্রাথমিক লেনদেন', date]
        },
        {
          statement: `UPDATE accounts SET current_balance_paise=current_balance_paise+?
            WHERE id=? AND is_active=1`,
          values: [balanceChange, accountId]
        },
        {
          statement: `INSERT INTO debts
            (person_name,debt_type,principal_paise,remaining_paise,due_date,note,phone)
            VALUES(?,?,?,?,?,?,?)`,
          values: [person, type, amount, amount, dueDate, note, phone]
        }
      ], true);

      alert('ধার-দেনা ও অ্যাকাউন্টের হিসাব সংরক্ষণ হয়েছে।');
      goBackInApp();
    } catch (error) {
      console.error('Debt creation failed:', error);
      alert('ধার-দেনা সংরক্ষণ করা যায়নি: ' + error.message);
      if (submitButton) submitButton.disabled = false;
    }
  });
}

async function debtsPage() {
  await ensureDebtPhoneColumn();
  const debts = await rows('SELECT * FROM debts ORDER BY id DESC');
  const totalGiven = debts.filter(d => d.debt_type === 'given').reduce((sum,d) => sum + Number(d.remaining_paise || 0),0);
  const totalTaken = debts.filter(d => d.debt_type === 'taken').reduce((sum,d) => sum + Number(d.remaining_paise || 0),0);
  let debtFilter='all', debtQuery='', debtSort='newest';

  const debtListMarkup = () => {
    let filtered = debts.filter(d => {
      const typeMatch = debtFilter==='all' || d.debt_type===debtFilter;
      const q=debtQuery.trim().toLocaleLowerCase();
      const textMatch=!q || `${d.person_name||''} ${d.note||''} ${d.phone||''}`.toLocaleLowerCase().includes(q);
      return typeMatch && textMatch;
    });
    filtered.sort((a,b)=>debtSort==='oldest'?Number(a.id)-Number(b.id):debtSort==='name'?String(a.person_name||'').localeCompare(String(b.person_name||''),'bn'):Number(b.id)-Number(a.id));
    return filtered.map(d=>{
      const given=d.debt_type==='given', remaining=Number(d.remaining_paise||0);
      const legacyPhone=String(d.note||'').trim();
      const phone=String(d.phone||(/^[+0-9()\-\s]{8,20}$/.test(legacyPhone)?legacyPhone:'')).trim();
      return `<button type="button" class="debt-record-card ${given?'given':'taken'}" data-debt-open="${Number(d.id)}" aria-label="${esc(d.person_name)}-এর ধার-দেনার বিস্তারিত">
        <span class="debt-record-line1"><strong>${esc(d.person_name)}</strong><b class="debt-record-amount ${given?'given':'taken'}">${money(remaining)}</b></span>
        <span class="debt-record-line2"><small>${phone?`☎ ${esc(phone)}`:'ফোন নম্বর দেওয়া নেই'}</small><small>${d.due_date?`শেষ: ${dateText(d.due_date)}`:'তারিখ দেওয়া নেই'}</small></span>
        <span class="debt-record-chevron">›</span>
      </button>`;
    }).join('') || `<div class="debt-empty"><span>▤</span><strong>এখনো কোনো হিসাব নেই!</strong><small>সার্চ বা ফিল্টার পরিবর্তন করুন, অথবা নতুন ধার যোগ করুন।</small></div>`;
  };

  render('ধার-দেনা', `
    <style>
      .debt-summary{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px!important;margin:4px 0 12px!important}
      .debt-summary .summary-card{min-width:0;border:1px solid transparent!important;border-radius:17px!important;padding:10px 13px!important;box-shadow:0 3px 10px #183b6810!important}
      .debt-summary .summary-card span{font-size:13px!important;font-weight:700!important;color:#64748b!important}
      .debt-summary .summary-card h2{font-size:21px!important;line-height:1.2!important;margin:4px 0 0!important;font-weight:900!important}
      .debt-summary .debt-receive{background:#e3f9e9!important;border-color:#c9f0d4!important}.debt-summary .debt-owe{background:#fdeaf0!important;border-color:#f8d5df!important}
      .debt-add-main{width:100%;min-height:49px;border:0;border-radius:15px;padding:11px 14px;margin:0 0 13px;background:linear-gradient(110deg,#073879,#0871d2);color:#fff;font:inherit;font-size:16px;font-weight:850;box-shadow:0 5px 13px #0b4d9522}
      .debt-tools{display:flex;gap:8px;align-items:center;margin:0 0 9px}.debt-search-wrap{display:flex;align-items:center;gap:8px;flex:1;min-width:0;height:43px;padding:0 12px;border:1px solid #cbd9eb;border-radius:13px;background:#fff;box-shadow:0 2px 7px #173b7409}
      .debt-search-icon{font-size:20px;color:#526985;line-height:1}.debt-search-input{border:0!important;outline:0!important;box-shadow:none!important;background:transparent!important;width:100%;min-width:0;padding:0!important;margin:0!important;height:100%;font-size:13px!important;color:#17345f!important}
      .debt-sort{height:43px;max-width:116px;min-width:92px;border:1px solid #cbd9eb;border-radius:12px;background:#fff;color:#123568;font-size:12px;font-weight:750;padding:0 8px}
      .debt-filter-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:0 0 13px;padding:1px 0 4px;min-width:0}.debt-filter{display:flex;align-items:center;justify-content:center;text-align:center;white-space:normal;overflow-wrap:anywhere;min-width:0;min-height:43px;border:1px solid #cfdbeb;border-radius:16px;background:#fff;color:#19365f;padding:6px 3px;font-size:clamp(9px,2.7vw,11px);font-weight:850;line-height:1.18;box-shadow:0 2px 6px #173b7408}.debt-filter.active{background:#073b7c;color:#fff;border-color:#073b7c}
      .debt-list-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 9px}.debt-list-heading h3{margin:0!important;font-size:17px!important;font-weight:900!important;color:#102b5c!important}.debt-list-count{font-size:11px;color:#73839a;font-weight:700}
      .debt-record-list{display:grid;gap:8px}.debt-record-card{position:relative;display:block;width:100%;text-align:left;border:1px solid #e1eaf5;border-radius:14px;background:#fff;padding:9px 30px 9px 12px;box-shadow:0 2px 8px #173b740c;min-width:0;color:inherit}
      .debt-record-line1,.debt-record-line2{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0}.debt-record-line1 strong{font-size:14px;line-height:1.25;color:#142d52;font-weight:850;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
      .debt-record-amount{font-size:15px;white-space:nowrap;font-weight:900;flex:none}.debt-record-amount.given{color:#16834c}.debt-record-amount.taken{color:#c0445e}
      .debt-record-line2{margin-top:5px}.debt-record-line2 small{font-size:11px;line-height:1.25;color:#748198;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.debt-record-line2 small:last-child{flex:none}
      .debt-record-chevron{position:absolute;right:10px;top:50%;transform:translateY(-50%);font-size:22px;color:#91a0b5}
      .debt-empty{padding:38px 12px;text-align:center;color:#8794a7;display:grid;justify-items:center;gap:7px}.debt-empty span{font-size:34px;opacity:.35}.debt-empty strong{font-size:15px;color:#697b91}.debt-empty small{font-size:11px}
      .debt-detail-card{background:#fff;border:1px solid #e1eaf5;border-radius:17px;padding:14px;box-shadow:0 3px 12px #173b7410;margin-bottom:12px}.debt-detail-title{display:flex;justify-content:space-between;align-items:center;gap:10px}.debt-detail-title strong{font-size:17px;color:#142d52}.debt-detail-balance{font-size:22px;font-weight:950}.debt-detail-balance.given{color:#16834c}.debt-detail-balance.taken{color:#c0445e}.debt-detail-sub{font-size:12px;color:#718096;margin-top:4px}.debt-detail-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-top:13px}.debt-detail-stat{background:#f4f7fc;border-radius:11px;padding:9px 7px;min-width:0}.debt-detail-stat small{display:block;font-size:10px;color:#75849a}.debt-detail-stat b{display:block;margin-top:3px;font-size:12px;color:#19365f;overflow-wrap:anywhere}.debt-detail-actions{display:flex;gap:8px;margin-top:12px}.debt-detail-actions button{flex:1;border:0;border-radius:10px;padding:10px 8px;font-size:12px;font-weight:850}.debt-detail-pay{background:#e7f0ff;color:#0753a0}.debt-detail-delete{background:#fff0f2;color:#bd4059}
      .debt-history-title{font-size:16px;font-weight:900;color:#102b5c;margin:15px 0 8px}.debt-history-row{display:flex;justify-content:space-between;align-items:center;gap:10px;background:#fff;border:1px solid #e8eef6;border-radius:12px;padding:10px 11px;margin-bottom:7px}.debt-history-row small{display:block;color:#718096;font-size:10px;margin-top:3px}.debt-history-row strong{font-size:13px;white-space:nowrap}.debt-history-row .in{color:#16834c}.debt-history-row .out{color:#c0445e}
      @media(max-width:390px){.debt-record-card{padding:8px 27px 8px 10px}.debt-record-line1 strong{font-size:13px}.debt-record-amount{font-size:14px}.debt-record-line2 small{font-size:10px}.debt-detail-stat{padding:8px 5px}}
    </style>
    <section class="summary-grid debt-summary"><div class="summary-card debt-receive"><span>আমি পাবো</span><h2>${money(totalGiven)}</h2></div><div class="summary-card debt-owe"><span>আমার কাছে পাবে</span><h2>${money(totalTaken)}</h2></div></section>
    <button type="button" class="debt-add-main" id="debtFormToggle">＋ নতুন ধার সংগ্রহ করুন</button>
    <div class="debt-tools"><label class="debt-search-wrap"><span class="debt-search-icon">⌕</span><input id="debtSearch" class="debt-search-input" type="search" placeholder="নাম বা নোট দিয়ে খুঁজুন..." autocomplete="off"></label><select id="debtSort" class="debt-sort" aria-label="সাজান"><option value="newest">নতুন</option><option value="oldest">পুরাতন</option><option value="name">নাম</option></select></div>
    <div class="debt-filter-row" role="group" aria-label="ধার-দেনা ফিল্টার"><button type="button" class="debt-filter active" data-debt-filter="all">সবগুলো (${debts.length})</button><button type="button" class="debt-filter" data-debt-filter="given">আমি পাবো (${debts.filter(d=>d.debt_type==='given').length})</button><button type="button" class="debt-filter" data-debt-filter="taken">আমার কাছে পাবে (${debts.filter(d=>d.debt_type==='taken').length})</button></div>
    <section class="section"><div class="debt-list-heading"><h3>ধার-দেনার তালিকা</h3><span class="debt-list-count" id="debtResultCount">${debts.length}টি রেকর্ড</span></div><div class="debt-record-list" id="debtRecordList">${debtListMarkup()}</div></section>
  `, true);

  $('debtFormToggle')?.addEventListener('click',()=>openPage('debtAdd'));
  const list=$('debtRecordList');
  const updateDebtList=()=>{if(list)list.innerHTML=debtListMarkup();const count=$('debtResultCount');if(count)count.textContent=`${list?.querySelectorAll('.debt-record-card').length||0}টি রেকর্ড`;};
  $('debtSearch')?.addEventListener('input',value=>{debtQuery=value;updateDebtList();});
  $('debtSort')?.addEventListener('change',value=>{debtSort=value;updateDebtList();});
  document.querySelectorAll('[data-debt-filter]').forEach(button=>button.addEventListener('click',()=>{debtFilter=button.dataset.debtFilter;document.querySelectorAll('[data-debt-filter]').forEach(b=>b.classList.toggle('active',b===button));updateDebtList();}));
  list?.addEventListener('click',event=>{const card=event.target.closest('[data-debt-open]');if(card)openPage(`debtDetail:${Number(card.dataset.debtOpen)}`);});
}

async function debtDetailPage(id) {
  await ensureDebtPhoneColumn();
  const debt=await first('SELECT * FROM debts WHERE id=?',[id]);
  if(!debt){
    // A stale/deleted record must never strand the user on a broken detail route.
    navigationStack = navigationStack.filter(route => !route.startsWith('debtDetail:'));
    if (navigationStack[navigationStack.length-1] !== 'debts') navigationStack.push('debts');
    activeRoute = 'debts';
    restoringNavigation = true;
    await debtsPage();
    restoringNavigation = false;
    return;
  }
  const given=debt.debt_type==='given', remaining=Number(debt.remaining_paise||0), principal=Number(debt.principal_paise||0), repaid=Math.max(0,principal-remaining);
  const title=given?`ধার দেওয়া — ${debt.person_name}`:`ধার নেওয়া — ${debt.person_name}`;
  const payments=await rows("SELECT t.*, a.name AS account_name FROM transactions t LEFT JOIN accounts a ON a.id=t.account_id WHERE t.note LIKE ? ORDER BY t.transaction_date DESC, t.id DESC",[`%ধার রেকর্ড ID: ${id}%`]);
  const history=payments.map(t=>`<div class="debt-history-row"><div><b>${given?'ফেরত পেয়েছি':'পরিশোধ করেছি'}</b><small>${dateText(t.transaction_date)}${t.account_name?` · ${esc(t.account_name)}`:''}</small></div><strong class="${given?'in':'out'}">${money(t.amount_paise)}</strong></div>`).join('');
  render('ধার-দেনার বিস্তারিত',`
    <style>
      .debt-detail-card{background:#fff;border:1px solid #e1eaf5;border-radius:17px;padding:14px;box-shadow:0 3px 12px #173b7410;margin-bottom:12px}.debt-detail-title{display:flex;justify-content:space-between;align-items:center;gap:10px}.debt-detail-title strong{font-size:17px;color:#142d52}.debt-detail-balance{font-size:22px;font-weight:950}.debt-detail-balance.given{color:#16834c}.debt-detail-balance.taken{color:#c0445e}.debt-detail-sub{font-size:12px;color:#718096;margin-top:4px}.debt-detail-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-top:13px}.debt-detail-stat{background:#f4f7fc;border-radius:11px;padding:9px 7px;min-width:0}.debt-detail-stat small{display:block;font-size:10px;color:#75849a}.debt-detail-stat b{display:block;margin-top:3px;font-size:12px;color:#19365f;overflow-wrap:anywhere}.debt-detail-actions{display:flex;gap:8px;margin-top:12px}.debt-detail-actions button{flex:1;border:0;border-radius:10px;padding:10px 8px;font-size:12px;font-weight:850}.debt-detail-pay{background:#e7f0ff;color:#0753a0}.debt-detail-delete{background:#fff0f2;color:#bd4059}.debt-history-title{font-size:16px;font-weight:900;color:#102b5c;margin:15px 0 8px}.debt-history-row{display:flex;justify-content:space-between;align-items:center;gap:10px;background:#fff;border:1px solid #e8eef6;border-radius:12px;padding:10px 11px;margin-bottom:7px}.debt-history-row small{display:block;color:#718096;font-size:10px;margin-top:3px}.debt-history-row strong{font-size:13px;white-space:nowrap}.debt-history-row .in{color:#16834c}.debt-history-row .out{color:#c0445e}
    </style>
    <section class="debt-detail-card"><div class="debt-detail-title"><strong>${esc(debt.person_name)}</strong><span class="debt-detail-balance ${given?'given':'taken'}">${money(remaining)}</span></div><div class="debt-detail-sub">${given?'আমি ধার দিয়েছি · টাকা পাবো':'আমি ধার নিয়েছি · টাকা দেব'} · বর্তমান বাকি</div><div class="debt-detail-stats"><div class="debt-detail-stat"><small>মূল ধার</small><b>${money(principal)}</b></div><div class="debt-detail-stat"><small>${given?'ফেরত পেয়েছি':'পরিশোধ করেছি'}</small><b>${money(repaid)}</b></div><div class="debt-detail-stat"><small>শেষ তারিখ</small><b>${debt.due_date?dateText(debt.due_date):'নির্ধারিত নয়'}</b></div></div><div class="debt-detail-sub" style="margin-top:10px">${debt.phone?`ফোন: ${esc(debt.phone)} · `:''}${debt.note?`নোট: ${esc(debt.note)}`:'নোট দেওয়া নেই'}</div><div class="debt-detail-actions">${remaining>0?'<button type="button" class="debt-detail-pay" id="debtDetailPay">✓ ফেরত / পরিশোধ</button>':''}<button type="button" class="debt-detail-delete" id="debtDetailDelete">রেকর্ড মুছুন</button></div></section>
    <h3 class="debt-history-title">সম্পূর্ণ ধার-দেনার ইতিহাস</h3>
    <div class="debt-history-row"><div><b>${given?'ধার দিয়েছি':'ধার নিয়েছি'}</b><small>মূল ধার · রেকর্ড তৈরি</small></div><strong class="${given?'out':'in'}">${money(principal)}</strong></div>
    ${history||'<div class="debt-empty"><strong>এখনো কোনো ফেরত / পরিশোধের রেকর্ড নেই</strong><small>ফেরত বা পরিশোধ হলে এখানে ইতিহাস দেখা যাবে।</small></div>'}
  `,true,true,`debtDetail:${id}`);

  $('debtDetailPay')?.addEventListener('click',async()=>{
    const paymentInput=prompt(`${given?'কত টাকা ফেরত পেয়েছেন?':'কত টাকা পরিশোধ করেছেন?'}\nবাকি: ${(remaining/100).toFixed(2)} টাকা`,(remaining/100).toFixed(2));
    if(paymentInput===null)return;const amount=toPaise(paymentInput);if(amount===null||amount<=0)return alert('সঠিক টাকার পরিমাণ লিখুন।');if(amount>remaining)return alert('পরিশোধের পরিমাণ বাকি টাকার চেয়ে বেশি হতে পারবে না।');
    const freshAccounts=await activeAccounts();if(!freshAccounts.length)return alert('কোনো সক্রিয় অ্যাকাউন্ট পাওয়া যায়নি।');const accountPrompt=freshAccounts.map(a=>`${a.id} = ${a.name} (${money(a.current_balance_paise)})`).join('\n');const accountInput=prompt(`${given?'যে অ্যাকাউন্টে টাকা জমা হয়েছে':'যে অ্যাকাউন্ট থেকে টাকা দেওয়া হয়েছে'} তার ID লিখুন:\n${accountPrompt}`,String(freshAccounts[0].id));if(accountInput===null)return;const accountId=Number(accountInput),account=freshAccounts.find(a=>Number(a.id)===accountId);if(!account)return alert('সঠিক অ্যাকাউন্ট ID নির্বাচন করুন।');if(!given&&Number(account.current_balance_paise)<amount)return alert('এই অ্যাকাউন্টে পর্যাপ্ত ব্যালেন্স নেই।');
    try{await db.executeSet([{statement:`INSERT INTO transactions (transaction_type,amount_paise,account_id,category_id,member_id,title,note,transaction_date) VALUES(?,?,?,NULL,NULL,?,?,?)`,values:[given?'income':'expense',amount,accountId,given?`ধার ফেরত — ${debt.person_name}`:`ধার পরিশোধ — ${debt.person_name}`,`ধার রেকর্ড ID: ${id}`,today()]},{statement:`UPDATE accounts SET current_balance_paise=current_balance_paise+? WHERE id=? AND is_active=1`,values:[given?amount:-amount,accountId]},{statement:`UPDATE debts SET remaining_paise=remaining_paise-? WHERE id=? AND remaining_paise>=?`,values:[amount,id,amount]}],true);alert('পরিশোধের হিসাব সংরক্ষণ হয়েছে।');await debtDetailPage(id);}catch(error){console.error('Debt repayment failed:',error);alert('পরিশোধের হিসাব সংরক্ষণ করা যায়নি: '+error.message);}
  });
  $('debtDetailDelete')?.addEventListener('click',async()=>{if(!confirm('এই ধার-দেনার রেকর্ড মুছবেন? তৈরি হওয়া আয়/ব্যয়ের লেনদেন ও অ্যাকাউন্টের ব্যালেন্স মুছবে বা বদলাবে না।'))return;try{await run('DELETE FROM debts WHERE id=?',[id]);await debtsPage();}catch(error){console.error('Debt delete failed:',error);alert('রেকর্ড মুছতে সমস্যা হয়েছে: '+error.message);}});
}

/* ================= END DEBT MANAGER ================= */


function comingSoon(page) {
  const labels={debts:'ধার-দেনা',budget:'বাজেট',reports:'রিপোর্ট'};
  alert(`${labels[page]||'এই বিভাগ'} পরবর্তী ধাপে উন্নত করা হবে।`);
}

/* অ্যাপ চালু */
async function startApp() {
  try {
    installPremiumTheme();
    setupAndroidBackHandler();

    await initializeDatabase();

    db=getDatabase();

    await homePage();

    console.log('✓ অফলাইন ডেটাবেস চালু');

  } catch(error) {
    console.error('App start error:',error);

    const app=$('app');

    if(app) {
      app.innerHTML=`
        <div class="container">
          <se class="entry-form">
            <h2>অ্যাপ চালু করা যায়নি</h2>
            <p>${esc(error.message)}</p>
            <button class="save-btn" onclick="location.reload()">
              আবার চেষ্টা করুন
            </button>
          </section>
        </div>`;
    }
  }
}

startApp();
