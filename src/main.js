import './style.css';
import { initializeDatabase, getDatabase } from './database.js';

let db;
let currentPage = 'home';
let entryType = 'expense';
let editingTransactionId = null;
let editingAccountId = null;
let transactionFilter = 'all';
let balanceVisible = true;
let transactionSearchQuery = '';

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
    .account-tile.upi { background:linear-gradient(145deg,#fff3c9,#ffd56a)!important; }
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

    /* Final fixed dashboard layout */
    #pageContent.home-fixed {
      overflow:hidden!important;
      overscroll-behavior:none!important;
      padding:8px 12px 8px!important;
      display:flex!important;
      flex-direction:column!important;
      gap:5px!important;
      max-width:720px;
      width:100%;
      margin:0 auto!important;
    }
    #pageContent.home-fixed .home-search {
      flex:0 0 48px!important;
      min-height:48px!important;
      margin:0 0 2px!important;
      padding:4px 7px 4px 12px!important;
      gap:5px!important;
    }
    #pageContent.home-fixed .home-search input { min-width:0!important; font-size:12px!important; }
    #pageContent.home-fixed .home-search button {
      width:42px!important;height:40px!important;min-width:42px!important;
      border-radius:13px!important;font-size:19px!important;padding:0!important;
    }
    #pageContent.home-fixed .balance-card {
      flex:0 0 auto!important;
      min-height:116px!important;
      margin:0!important;
      padding:13px 16px!important;
    }
    #pageContent.home-fixed .balance-card h1 { font-size:clamp(24px,6vw,31px)!important;margin:5px 0 7px!important; }
    #pageContent.home-fixed .balance-footer { padding-top:7px!important;font-size:10px!important; }
    #pageContent.home-fixed .section { flex:0 0 auto!important;margin:5px 0!important; }
    #pageContent.home-fixed .section-heading { margin-bottom:6px!important; }
    #pageContent.home-fixed .section-heading h3 { font-size:15px!important; }
    #pageContent.home-fixed .account-grid { grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:8px!important; }
    #pageContent.home-fixed .account-tile {
      min-height:94px!important;padding:7px 4px!important;border-radius:17px!important;
      display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;
    }
    #pageContent.home-fixed .account-tile .tile-icon { width:43px!important;height:43px!important;font-size:27px!important;margin-bottom:4px!important; }
    #pageContent.home-fixed .account-tile strong { font-size:12px!important; }
    #pageContent.home-fixed .account-tile b { font-size:12px!important;margin:3px 0 0!important; }
    #pageContent.home-fixed .account-tile.cash { background:linear-gradient(145deg,#d9fff4,#8ce8f7)!important; }
    #pageContent.home-fixed .account-tile.bank { background:linear-gradient(145deg,#f1e5ff,#c4a2ff)!important; }
    #pageContent.home-fixed .account-tile.upi { background:linear-gradient(145deg,#fff2c8,#ffd35f)!important; }
    #pageContent.home-fixed .summary-grid {
      flex:0 0 auto!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;
      gap:7px!important;margin:3px 0 4px!important;
    }
    #pageContent.home-fixed .summary-card {
      padding:9px 8px!important;min-height:82px!important;border-radius:16px!important;
    }
    #pageContent.home-fixed .summary-card span { font-size:10px!important; }
    #pageContent.home-fixed .summary-card h2 { font-size:14px!important;margin:5px 0 2px!important; }
    #pageContent.home-fixed .summary-card small { font-size:9px!important; }
    #pageContent.home-fixed .section:has(.action-grid) { margin-top:3px!important; }
    #pageContent.home-fixed .action-grid {
      grid-template-columns:repeat(4,minmax(0,1fr))!important;
      grid-template-rows:repeat(2,minmax(0,1fr))!important;
      gap:7px!important;
    }
    #pageContent.home-fixed .action-btn {
      min-height:clamp(76px,10vh,94px)!important;
      height:clamp(76px,10vh,94px)!important;
      padding:5px 2px!important;gap:3px!important;border-radius:17px!important;
      font-size:clamp(10px,2.8vw,12px)!important;
    }
    #pageContent.home-fixed .action-icon {
      width:clamp(54px,15vw,68px)!important;height:clamp(54px,15vw,68px)!important;
      display:grid!important;place-items:center!important;border-radius:17px!important;
      background:transparent!important;box-shadow:none!important;
    }
    #pageContent.home-fixed .action-icon img {
      width:100%!important;height:100%!important;object-fit:contain!important;
      filter:drop-shadow(0 5px 5px #17345b35);
    }
    #pageContent.home-fixed .welcome,
    #pageContent.home-fixed .recent-launch,
    #pageContent.home-fixed .home-recent-list,
    #pageContent.home-fixed .home-info-grid { display:none!important; }
    @media (max-height:760px) {
      #pageContent.home-fixed { gap:3px!important;padding-top:5px!important; }
      #pageContent.home-fixed .balance-card { min-height:100px!important;padding:10px 14px!important; }
      #pageContent.home-fixed .account-tile { min-height:82px!important; }
      #pageContent.home-fixed .summary-card { min-height:72px!important;padding:7px 6px!important; }
      #pageContent.home-fixed .action-btn { min-height:68px!important;height:68px!important; }
      #pageContent.home-fixed .action-icon { width:48px!important;height:48px!important; }
    }
    @media (max-width:360px) {
      #pageContent.home-fixed .action-btn { font-size:9px!important; }
      #pageContent.home-fixed .home-search button { width:36px!important;min-width:36px!important; }
    }

  `;
  document.head.appendChild(style);
}

/* সাধারণ পেজ কাঠামো */
function render(title, content, back = false, nav = true) {
  currentPage = title;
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
      <div class="brand">
        <strong>${esc(title === 'হোম' ? 'পারিবারিক খরচ ব্যবস্থাপক' : title)}</strong>
        <small>${title === 'হোম' ? 'পরিবারের আয়-ব্যয়ের সম্পূর্ণ হিসাব' : 'পারিবারিক হিসাব ব্যবস্থাপনা'}</small>
      </div>
      <span style="font-size:23px" aria-label="নোটিফিকেশন">🔔</span>
    </header>

    <main class="container ${title === 'হোম' ? 'home-fixed' : 'page-scroll'}" id="pageContent">${content}</main>

    ${nav ? `
      <nav class="bottom-nav">
        <button data-nav="home" class="${navActive==='home'?'active':''}">⌂<small>হোম</small></button>
        <button data-nav="transactions" class="${navActive==='transactions'?'active':''}">⇄<small>লেনদেন</small></button>
        <button data-nav="reports" class="${navActive==='reports'?'active':''}">▥<small>রিপোর্ট</small></button>
        <button data-nav="budget" class="${navActive==='budget'?'active':''}">◉<small>বাজেট</small></button>
        <button data-nav="more" class="${navActive==='more'?'active':''}">☷<small>আরও</small></button>
      </nav>` : ''}
  `;

  $('headerBack')?.addEventListener('click', () => back ? homePage() : morePage());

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

function actionButton(icon,label,color,action) {
  return `
    <button class="action-btn" data-action="${esc(action)}">
      <span class="action-icon ${color}">${icon}</span>
      <span>${esc(label)}</span>
    </button>`;
}

/* হোম ড্যাশবোর্ড */
async function homePage() {
  const total = await first(
    'SELECT COALESCE(SUM(current_balance_paise),0) AS total FROM accounts WHERE is_active=1'
  );
  const month = today().slice(0,7);
  const income = await first(
    `SELECT COALESCE(SUM(amount_paise),0) AS total FROM transactions
     WHERE transaction_type='income' AND is_deleted=0
     AND substr(transaction_date,1,7)=?`, [month]
  );
  const expense = await first(
    `SELECT COALESCE(SUM(amount_paise),0) AS total FROM transactions
     WHERE transaction_type='expense' AND is_deleted=0
     AND substr(transaction_date,1,7)=?`, [month]
  );
  const accounts = await activeAccounts();
  const savings = Number(income?.total || 0) - Number(expense?.total || 0);
  const types = [
    {type:'cash', label:'নগদ', icon:'💵', cls:'cash'},
    {type:'bank', label:'ব্যাঙ্ক', icon:'🏦', cls:'bank'},
    {type:'upi', label:'UPI', icon:'📱', cls:'upi'}
  ];
  const accountHTML = types.map(item => {
    const a = accounts.find(x => x.account_type === item.type);
    return `
      <button class="account-tile ${item.cls}" data-action="accounts" type="button">
        <span class="tile-icon account-3d-icon">${item.icon}</span>
        <strong>${item.label}</strong>
        <b>${money(a?.current_balance_paise || 0)}</b>
      </button>`;
  }).join('');

  const iconAction = (file,label,color,action) => `
    <button class="action-btn" data-action="${action}" type="button">
      <span class="action-icon ${color}">
        <img src="/icons/${file}.png" alt="" loading="eager">
      </span>
      <span>${label}</span>
    </button>`;

  render('হোম', `
    <form class="home-search" id="homeSearchForm">
      <span class="search-symbol">⌕</span>
      <input id="homeSearchInput" type="search"
        placeholder="লেনদেন, ক্যাটাগরি বা পরিমাণ খুঁজুন"
        aria-label="দ্রুত সার্চ">
      <button type="submit" aria-label="সার্চ করুন">🔍</button>
      <button type="button" id="voiceSearchBtn" aria-label="ভয়েস সার্চ">🎙️</button>
      <button type="button" id="homeFilterBtn" aria-label="ফিল্টার">☷</button>
    </form>

    <section class="balance-card premium-balance">
      <div class="balance-visual">💰</div>
      <div class="balance-content">
        <div class="balance-top">
          <span>মোট ব্যালেন্স</span>
          <button class="balance-eye" id="toggleBalance" aria-label="ব্যালেন্স দেখান বা লুকান">
            ${balanceVisible?'◉':'◎'}
          </button>
        </div>
        <h1 id="totalBalance">${balanceVisible ? money(total?.total) : '₹ ••••••••'}</h1>
        <div class="balance-footer">
          <span>সক্রিয় অ্যাকাউন্টের মোট টাকা</span>
          <span>${accounts.length} টি অ্যাকাউন্ট</span>
        </div>
      </div>
    </section>

    ${section('আমার অ্যাকাউন্ট', `
      <div class="account-grid">${accountHTML}</div>
    `, '<button class="text-action" data-action="accounts">সব দেখুন ›</button>')}

    <div class="summary-grid premium-summary">
      <div class="summary-card income"><span>🟢 এই মাসের আয়</span><h2>${money(income?.total)}</h2><small>চলতি মাস</small></div>
      <div class="summary-card expense"><span>🔴 এই মাসের ব্যয়</span><h2>${money(expense?.total)}</h2><small>চলতি মাস</small></div>
      <div class="summary-card savings"><span>💎 এই মাসের সঞ্চয়</span><h2>${money(savings)}</h2><small>আয় − ব্যয়</small></div>
    </div>

    ${section('দ্রুত কাজ', `
      <div class="action-grid">
        ${iconAction('income','আয় যোগ','green','income')}
        ${iconAction('expense','ব্যয় যোগ','orange','expense')}
        ${iconAction('transfer','ফান্ড ট্রান্সফার','blue','transfer')}
        ${iconAction('shopping','বাজার লিস্ট','purple','shopping')}
        ${iconAction('debts','ধার-দেনা','yellow','debts')}
        ${iconAction('budget','বাজেট','pink','budget')}
        ${iconAction('reports','রিপোর্ট','cyan','reports')}
        ${iconAction('calendar','ক্যালেন্ডার','violet','calendar')}
      </div>
    `)}
  `);

  bindActions();
  $('toggleBalance')?.addEventListener('click', () => {
    balanceVisible = !balanceVisible;
    homePage();
  });
  $('homeSearchForm')?.addEventListener('submit', e => {
    e.preventDefault();
    transactionSearchQuery = $('homeSearchInput')?.value?.trim() || '';
    transactionsPage();
  });
  $('homeFilterBtn')?.addEventListener('click', () => transactionsPage());
  $('voiceSearchBtn')?.addEventListener('click', () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('এই ডিভাইসে ভয়েস সার্চ সমর্থিত নয়।');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'bn-IN';
    recognition.onresult = event => {
      $('homeSearchInput').value = event.results[0][0].transcript;
      $('homeSearchForm').requestSubmit();
    };
    recognition.start();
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
          <small>${esc(t.account_name || '')}</small>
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

  if (!accounts.length) {
    alert('প্রথমে একটি সক্রিয় অ্যাকাউন্ট তৈরি করুন।');
    return accountsPage();
  }

  render(transaction?'লেনদেন সম্পাদনা':type==='income'?'আয় এন্ট্রি':'ব্যয় এন্ট্রি', `
    <form class="entry-form" id="entryForm">

      <div class="filter-row">
        <button type="button"
          class="${type==='income'?'selected':''}"
          data-type="income">আয়</button>

        <button type="button"
          class="${type==='expense'?'selected':''}"
          data-type="expense">ব্যয়</button>
      </div>

      <label>পরিমাণ (₹)</label>

      <input id="amount"
        type="number"
        min="0.01"
        step="0.01"
        placeholder="যেমন 1250.00"
        required
        value="${transaction?(Number(transaction.amount_paise)/100).toFixed(2):''}">

      <label>${type==='income'?'আয়ের খাত':'ব্যয়ের খাত'}</label>

      <select id="category">
        <option value="">খাত নির্বাচন করুন</option>
        ${categories.map(c=>`
          <option value="${c.id}"
            ${Number(transaction?.category_id)===Number(c.id)?'selected':''}>
            ${esc(c.icon||'')} ${esc(c.name)}
          </option>
        `).join('')}
      </select>

      <label>অ্যাকাউন্ট</label>

      <select id="account" required>
        ${accounts.map(a=>`
          <option value="${a.id}"
            ${Number(transaction?.account_id)===Number(a.id)?'selected':''}>
            ${esc(a.name)} (${money(a.current_balance_paise)})
          </option>
        `).join('')}
      </select>

      <label>বিবরণের নাম</label>

      <input id="title"
        placeholder="যেমন: মাসিক বাজার"
        value="${esc(transaction?.title||'')}">

      <label>তারিখ</label>

      <input id="date"
        type="date"
        value="${transaction?.transaction_date||today()}"
        required>

      <label>নোট (ঐচ্ছিক)</label>

      <textarea id="note" rows="3"
        placeholder="কোনো অতিরিক্ত তথ্য">${esc(transaction?.note||'')}</textarea>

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
  const categoryId = $('category').value
    ? Number($('category').value)
    : null;

  const title = $('title').value.trim();
  const note = $('note').value.trim();
  const date = $('date').value || today();

  if (amount===null || amount<=0) {
    return alert('সঠিক পরিমাণ লিখুন।');
  }

  const account = await first(
    'SELECT * FROM accounts WHERE id=? AND is_active=1',
    [accountId]
  );

  if (!account) {
    return alert('সক্রিয় অ্যাকাউন্ট নির্বাচন করুন।');
  }

  try {
    if (editingTransactionId) {
      const old = await first(
        'SELECT * FROM transactions WHERE id=? AND is_deleted=0',
        [editingTransactionId]
      );

      if (!old) throw new Error('পুরোনো লেনদেন পাওয়া যায়নি।');

      const oldEffect = old.transaction_type==='income'
        ? Number(old.amount_paise)
        : -Number(old.amount_paise);

      const newEffect = entryType==='income'
        ? amount
        : -amount;

      await changeBalance(old.account_id,-oldEffect);
      await changeBalance(accountId,newEffect);

      await run(
        `UPDATE transactions
         SET transaction_type=?,amount_paise=?,account_id=?,category_id=?,
         title=?,note=?,transaction_date=?,updated_at=CURRENT_TIMESTAMP
         WHERE id=?`,
        [entryType,amount,accountId,categoryId,title,note,date,editingTransactionId]
      );
    } else {
      await run(
        `INSERT INTO transactions(
          transaction_type,amount_paise,account_id,category_id,
          title,note,transaction_date
        ) VALUES(?,?,?,?,?,?,?)`,
        [entryType,amount,accountId,categoryId,title,note,date]
      );

      await changeBalance(
        accountId,
        entryType==='income'?amount:-amount
      );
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
  const t = await first(
    'SELECT * FROM transactions WHERE id=? AND is_deleted=0',
    [id]
  );

  if (!t) return alert('লেনদেন পাওয়া যায়নি।');

  await openEntry(t.transaction_type,t);
}

/* সব লেনদেন */
async function transactionsPage() {
  const all = await rows(`
    SELECT t.*,a.name AS account_name,c.name AS category_name
    FROM transactions t
    LEFT JOIN accounts a ON a.id=t.account_id
    LEFT JOIN categories c ON c.id=t.category_id
    WHERE t.is_deleted=0
    ORDER BY t.transaction_date DESC,t.id DESC
  `);

  const q = transactionSearchQuery.trim().toLowerCase();
  const filtered = all.filter(t => {
    const typeMatch = transactionFilter === 'all' || t.transaction_type === transactionFilter;
    const haystack = [t.title, t.note, t.category_name, t.account_name, t.amount_paise, dateText(t.transaction_date)].join(' ').toLowerCase();
    return typeMatch && (!q || haystack.includes(q));
  });

  render('লেনদেন',`
    <div class="filter-row">
      <button data-filter="all"
        class="${transactionFilter==='all'?'selected':''}">সব</button>

      <button data-filter="income"
        class="${transactionFilter==='income'?'selected':''}">আয়</button>

      <button data-filter="expense"
        class="${transactionFilter==='expense'?'selected':''}">ব্যয়</button>
    </div>

    <input class="search-input"
      id="transactionSearch"
      placeholder="লেনদেন খুঁজুন..." value="${esc(transactionSearchQuery)}">

    <div class="page-actions">
      <button class="text-action" data-add="income">＋ আয় যোগ</button>
      <button class="text-action" data-add="expense">＋ ব্যয় যোগ</button>
    </div>

    <div class="transaction-list" id="transactionList">
      ${filtered.map(transactionCard).join('')||emptyState('কোনো লেনদেন নেই')}
    </div>
  `);

  document.querySelectorAll('[data-filter]').forEach(b=>
    b.addEventListener('click',()=>{
      transactionFilter=b.dataset.filter;
      transactionsPage();
    })
  );

  document.querySelectorAll('[data-add]').forEach(b=>
    b.addEventListener('click',()=>openEntry(b.dataset.add))
  );

  bindActions();

  $('transactionSearch')?.addEventListener('input',e=>{
    const v=e.target.value.toLowerCase();
    transactionSearchQuery = e.target.value;

    document.querySelectorAll('#transactionList .transaction-card')
      .forEach(c=>{
        c.style.display=c.textContent.toLowerCase().includes(v)?'':'none';
      });
  });
}

/* রিসাইকেল বিন */
async function deleteTransaction(id) {
  const t=await first(
    'SELECT * FROM transactions WHERE id=? AND is_deleted=0',
    [id]
  );

  if(!t || !confirm('এই লেনদেন রিসাইকেল বিনে পাঠাবেন?')) return;

  try {
    await run(
      "INSERT INTO recycle_bin(original_table,original_id,record_data) VALUES('transactions',?,?)",
      [id,JSON.stringify(t)]
    );

    await run(
      'UPDATE transactions SET is_deleted=1 WHERE id=?',
      [id]
    );

    await changeBalance(
      t.account_id,
      t.transaction_type==='income'
        ? -Number(t.amount_paise)
        : Number(t.amount_paise)
    );

    alert('রিসাইকেল বিনে পাঠানো হয়েছে।');
    await transactionsPage();

  } catch(e) {
    alert('মুছতে সমস্যা: '+e.message);
  }
}

async function recycleBinPage() {
  const deleted=await rows(
    "SELECT * FROM recycle_bin WHERE original_table='transactions' ORDER BY deleted_at DESC,id DESC"
  );

  render('রিসাইকেল বিন',
    deleted.length
      ? deleted.map(item=>{
          let r={};
          try { r=JSON.parse(item.record_data); } catch {}

          return `
            <article class="transaction-card">
              <div class="transaction-card-main">
                <div class="transaction-card-icon expense">♲</div>

                <div class="transaction-card-info">
                  <strong>${esc(r.title||'লেনদেন')}</strong>
                  <small>${dateText(r.transaction_date)}</small>
                </div>

                <strong>${money(r.amount_paise)}</strong>
              </div>

              <div class="transaction-actions">
                <button data-restore="${item.id}">ফিরিয়ে আনুন</button>
                <button class="danger-action" data-permanent="${item.id}">
                  স্থায়ীভাবে মুছুন
                </button>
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
}

async function restoreTransaction(id) {
  const item=await first(
    'SELECT * FROM recycle_bin WHERE id=?',
    [id]
  );

  if(!item)return;

  try {
    const r=JSON.parse(item.record_data);

    await run(
      'UPDATE transactions SET is_deleted=0 WHERE id=?',
      [item.original_id]
    );

    await changeBalance(
      r.account_id,
      r.transaction_type==='income'
        ? Number(r.amount_paise)
        : -Number(r.amount_paise)
    );

    await run(
      'DELETE FROM recycle_bin WHERE id=?',
      [id]
    );

    alert('লেনদেন ফিরিয়ে আনা হয়েছে।');
    await recycleBinPage();

  } catch(e) {
    alert('Restore করা যায়নি: '+e.message);
  }
}

async function permanentlyDelete(id) {
  if(!confirm('এই লেনদেন স্থায়ীভাবে মুছে ফেলবেন?'))return;

  const item=await first(
    'SELECT * FROM recycle_bin WHERE id=?',
    [id]
  );

  if(!item)return;

  await run(
    'DELETE FROM transactions WHERE id=?',
    [item.original_id]
  );

  await run(
    'DELETE FROM recycle_bin WHERE id=?',
    [id]
  );

  alert('স্থায়ীভাবে মুছে ফেলা হয়েছে।');
  await recycleBinPage();
}

/* অ্যাকাউন্ট */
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
              <button data-account-edit="${a.id}">সম্পাদনা</button>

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

async function accountForm(account=null) {
  editingAccountId=account?.id||null;

  render(account?'অ্যাকাউন্ট সম্পাদনা':'নতুন অ্যাকাউন্ট',`
    <form class="entry-form" id="accountForm">

      <label>অ্যাকাউন্টের নাম</label>

      <input id="accountName"
        maxlength="60"
        required
        value="${esc(account?.name||'')}"
        placeholder="যেমন: নগদ, SBI ব্যাংক">

      <label>অ্যাকাউন্টের ধরন</label>

      <select id="accountType">
        <option value="cash" ${account?.account_type==='cash'?'selected':''}>নগদ</option>
        <option value="bank" ${account?.account_type==='bank'?'selected':''}>ব্যাংক</option>
        <option value="upi" ${account?.account_type==='upi'?'selected':''}>UPI</option>
        <option value="other" ${account?.account_type==='other'?'selected':''}>অন্যান্য</option>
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

  if(a)await accountForm(a);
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

/* আরও */
function morePage() {
  render('আরও',`
    <div class="welcome">
      <div>
        <small>আপনার পরিবারের হিসাব</small>
        <h2>সেটিংস ও অন্যান্য</h2>
      </div>
      <div class="avatar">👨‍👩‍👧</div>
    </div>

    <div class="more-list">
      <button data-more="accounts">🏦 <span>অ্যাকাউন্ট ম্যানেজমেন্ট</span><b>›</b></button>
      <button data-more="recycle">♻️ <span>রিসাইকেল বিন</span><b>›</b></button>
      <button data-more="categories">🗂️ <span>লেনদেনের খাত</span><b>›</b></button>
      <button data-more="shopping">🛒 <span>বাজারের তালিকা</span><b>›</b></button>
      <button data-more="backup">💾 <span>ব্যাকআপ ও রিস্টোর</span><b>›</b></button>
      <button data-more="settings">⚙️ <span>অ্যাপ সেটিংস</span><b>›</b></button>
      <button data-more="about">ⓘ <span>অ্যাপ সম্পর্কে</span><b>›</b></button>
    </div>
  `);

  document.querySelectorAll('[data-more]').forEach(b=>{
    b.addEventListener('click',()=>{
      const p=b.dataset.more;

      if(p==='accounts')accountsPage();
      else if(p==='recycle')recycleBinPage();
      else if(p==='about')aboutPage();
      else comingSoon(p);
    });
  });
}

function aboutPage() {
  render('অ্যাপ সম্পর্কে',`
    <section class="entry-form">
      <h2>পারিবারিক খরচ ব্যবস্থাপক</h2>
      <p>পরিবারের আয়, ব্যয় ও অ্যাকাউন্টের হিসাব রাখার জন্য তৈরি একটি অফলাইন অ্যাপ।</p>
      <p>দৈনন্দিন হিসাবের জন্য ইন্টারনেট প্রয়োজন নেই।</p>
      <hr>
      <h3>ডেভেলপার</h3>
      <p>নাম, ঠিকানা ও ফোন নম্বর পরে যুক্ত করা হবে।</p>
    </section>
  `,true);
}

function comingSoon(page) {
  const labels = {
    transfer:'ফান্ড ট্রান্সফার',
    family:'পরিবারের সদস্য',
    shopping:'বাজারের তালিকা',
    debts:'ধার-দেনা',
    budget:'বাজেট',
    reports:'রিপোর্ট',
    calendar:'ক্যালেন্ডার',
    categories:'লেনদেনের খাত',
    backup:'ব্যাকআপ ও রিস্টোর',
    settings:'অ্যাপ সেটিংস'
  };

  alert(`${labels[page] || 'এই বিভাগ'} পরবর্তী ধাপে তৈরি করা হবে।`);
}

/* নেভিগেশন */
function openPage(page) {
  if(page==='home')homePage();
  else if(page==='transactions')transactionsPage();
  else if(page==='more')morePage();
  else if(page==='accounts')accountsPage();
  else if(page==='recycle')recycleBinPage();
  else if(page==='backup')comingSoon('backup');
  else if(page==='family')comingSoon('family');
  else if(page==='income')openEntry('income');
  else if(page==='expense')openEntry('expense');
  else if(
    page==='reports' ||
    page==='budget' ||
    page==='transfer' ||
    page==='shopping' ||
    page==='debts' ||
    page==='calendar'
  ) {
    comingSoon(page);
  }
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

    if(app) {
      app.innerHTML=`
        <div class="container">
          <section class="entry-form">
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
