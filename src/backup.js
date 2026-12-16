
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/*
 * Backup-এর সব টেবিল।
 * Parent table আগে এবং child table পরে রাখা হয়েছে।
 */
const BACKUP_TABLES = [
  'family_members',
  'accounts',
  'categories',
  'transactions',
  'fund_transfers',
  'budgets',
  'debts',
  'shopping_lists',
  'shopping_items',

  // Market List tables
  'market_stores',
  'market_sessions',
  'market_items',

  'app_notes',
  'recycle_bin',
  'reminders',
  'scheduled_payments',
  'savings_goals',
  'financial_notes',
  'user_profile'
];

/*
 * Restore-এর সময় Foreign Key-এর child table আগে
 * এবং parent table পরে খালি করতে হবে।
 */
const RESTORE_DELETE_ORDER = [
  'market_items',
  'market_sessions',
  'shopping_items',
  'scheduled_payments',
  'transactions',
  'fund_transfers',
  'budgets',
  'debts',
  'app_notes',
  'recycle_bin',
  'shopping_lists',
  'reminders',
  'savings_goals',
  'financial_notes',
  'user_profile',
  'market_stores',
  'categories',
  'family_members',
  'accounts'
];

const ALLOWED_COLUMNS = {
  family_members: [
    'id', 'name', 'relation', 'created_at'
  ],

  accounts: [
    'id', 'name', 'account_type', 'opening_balance_paise',
    'current_balance_paise', 'is_active', 'created_at'
  ],

  categories: [
    'id', 'name', 'category_type', 'icon', 'is_active'
  ],

  transactions: [
    'id', 'transaction_type', 'amount_paise', 'account_id',
    'category_id', 'member_id', 'title', 'note',
    'transaction_date', 'created_at', 'updated_at', 'is_deleted'
  ],

  fund_transfers: [
    'id', 'from_account_id', 'to_account_id', 'amount_paise',
    'note', 'transfer_date', 'created_at'
  ],

  budgets: [
    'id', 'category_id', 'budget_amount_paise',
    'month', 'year', 'created_at'
  ],

  debts: [
    'id', 'person_name', 'debt_type', 'principal_paise',
    'remaining_paise', 'due_date', 'note', 'created_at'
  ],

  shopping_lists: [
    'id', 'name', 'list_date', 'is_completed'
  ],

  shopping_items: [
    'id', 'list_id', 'item_name', 'quantity', 'unit',
    'estimated_price_paise', 'actual_price_paise',
    'is_purchased', 'expense_transaction_id', 'note'
  ],

  // Market stores
  market_stores: [
    'id', 'name', 'is_active', 'created_at'
  ],

  // Individual market sessions
  market_sessions: [
    'id', 'store_id', 'market_date', 'total_paise',
    'status', 'transaction_id', 'created_at'
  ],

  // Products inside each market session
  market_items: [
    'id', 'session_id', 'item_name', 'rate_paise',
    'rate_unit', 'quantity', 'quantity_unit',
    'total_paise', 'created_at'
  ],

  app_notes: [
    'id', 'title', 'note', 'reminder_date', 'created_at'
  ],

  recycle_bin: [
    'id', 'original_table', 'original_id',
    'record_data', 'deleted_at'
  ],

  reminders: [
    'id', 'title', 'description', 'reminder_date',
    'reminder_time', 'repeat_type', 'is_completed',
    'is_active', 'created_at', 'updated_at'
  ],

  scheduled_payments: [
    'id', 'title', 'amount_paise', 'category_id',
    'account_id', 'due_date', 'repeat_type', 'note',
    'is_paid', 'paid_transaction_id', 'is_active',
    'created_at', 'updated_at'
  ],

  savings_goals: [
    'id', 'title', 'target_amount_paise',
    'saved_amount_paise', 'target_date', 'note',
    'is_completed', 'is_active', 'created_at', 'updated_at'
  ],

  financial_notes: [
    'id', 'title', 'note', 'note_date',
    'created_at', 'updated_at'
  ],

  user_profile: [
    'id', 'name', 'phone', 'email', 'address',
    'avatar', 'created_at', 'updated_at'
  ]
};

function makeFileName() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');

  return `family-expense-backup-${stamp}.json`;
}

async function saveBackupFile(filename, jsonText) {
  if (Capacitor.isNativePlatform()) {
    const saved = await Filesystem.writeFile({
      path: filename,
      data: jsonText,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
      recursive: true
    });

    await Share.share({
      title: 'Family Expense Manager Backup',
      text: 'আমার Family Expense Manager অ্যাপের ব্যাকআপ ফাইল।',
      url: saved.uri,
      dialogTitle: 'ব্যাকআপ ফাইল সংরক্ষণ বা শেয়ার করুন'
    });

    return 'ফাইল তৈরি হয়েছে। Android-এর Share মেনু থেকে Save to Drive, Files বা অন্য কোনো জায়গায় সংরক্ষণ করুন।';
  }

  const blob = new Blob(
    [jsonText],
    { type: 'application/json;charset=utf-8' }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  link.style.display = 'none';

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 5000);

  return 'ব্যাকআপ ফাইল ডাউনলোড শুরু হয়েছে।';
}

function validateBackup(backup) {
  if (
    backup?.app !== 'family-expense-manager' ||
    backup?.formatVersion !== 1 ||
    backup?.database !== 'family_expense_manager' ||
    !backup?.tables ||
    typeof backup.tables !== 'object' ||
    Array.isArray(backup.tables)
  ) {
    throw new Error(
      'এই ফাইলটি সঠিক Family Expense Manager ব্যাকআপ নয়।'
    );
  }

  // Required fields: prevent malformed records from reaching SQLite.
  const REQUIRED_COLUMNS = {
    family_members: ['id', 'name'],
    accounts: ['id', 'name', 'account_type', 'opening_balance_paise', 'current_balance_paise'],
    categories: ['id', 'name', 'category_type'],
    transactions: ['id', 'transaction_type', 'amount_paise', 'account_id', 'transaction_date'],
    fund_transfers: ['id', 'from_account_id', 'to_account_id', 'amount_paise', 'transfer_date'],
    budgets: ['id', 'budget_amount_paise', 'month', 'year'],
    debts: ['id', 'person_name', 'debt_type', 'principal_paise', 'remaining_paise'],
    shopping_lists: ['id', 'name', 'list_date'],
    shopping_items: ['id', 'list_id', 'item_name'],
    market_stores: ['id', 'name'],
    market_sessions: ['id', 'store_id', 'market_date', 'total_paise', 'status'],
    market_items: ['id', 'session_id', 'item_name', 'rate_paise', 'rate_unit', 'quantity', 'quantity_unit', 'total_paise'],
    app_notes: ['id', 'title'],
    recycle_bin: ['id', 'original_table', 'original_id', 'record_data'],
    reminders: ['id', 'title', 'reminder_date', 'repeat_type'],
    scheduled_payments: ['id', 'title', 'amount_paise', 'due_date', 'repeat_type'],
    savings_goals: ['id', 'title', 'target_amount_paise', 'saved_amount_paise'],
    financial_notes: ['id', 'title'],
    user_profile: ['id']
  };

  const normalizedTables = {};

  for (const table of BACKUP_TABLES) {
    const rows = backup.tables[table] ?? [];

    if (!Array.isArray(rows)) {
      throw new Error(`${table} টেবিলের ডেটা সঠিক নয়।`);
    }

    const seenIds = new Set();

    for (const [index, row] of rows.entries()) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        throw new Error(`${table} টেবিলের ${index + 1} নম্বর রেকর্ড সঠিক নয়।`);
      }

      const columns = Object.keys(row);

      if (columns.some(column => !ALLOWED_COLUMNS[table].includes(column))) {
        throw new Error(`${table} টেবিলের কলাম সঠিক নয়।`);
      }

      for (const column of REQUIRED_COLUMNS[table]) {
        if (row[column] === undefined || row[column] === null || row[column] === '') {
          throw new Error(`${table} টেবিলের ${index + 1} নম্বর রেকর্ডে ${column} নেই।`);
        }
      }

      if (!Number.isSafeInteger(Number(row.id)) || Number(row.id) <= 0) {
        throw new Error(`${table} টেবিলের রেকর্ড ID সঠিক নয়।`);
      }

      const id = Number(row.id);
      if (seenIds.has(id)) {
        throw new Error(`${table} টেবিলে Duplicate ID পাওয়া গেছে: ${id}`);
      }
      seenIds.add(id);

      if (table === 'transactions') {
        if (!['income', 'expense'].includes(row.transaction_type) ||
            !Number.isSafeInteger(Number(row.amount_paise)) ||
            Number(row.amount_paise) <= 0) {
          throw new Error(`transactions টেবিলের ${id} নম্বর রেকর্ডে Type বা Amount সঠিক নয়।`);
        }
      }

      if (table === 'categories' &&
          !['income', 'expense'].includes(row.category_type)) {
        throw new Error(`categories টেবিলের ${id} নম্বর রেকর্ডে Category Type সঠিক নয়।`);
      }

      if (table === 'market_items' &&
          (!Number.isFinite(Number(row.quantity)) || Number(row.quantity) <= 0)) {
        throw new Error(`market_items টেবিলের ${id} নম্বর রেকর্ডে Quantity সঠিক নয়।`);
      }
    }

    normalizedTables[table] = rows;
  }

  // Check important relationships before any existing data is deleted.
  const hasId = (table, id) =>
    id === null || id === undefined ||
    normalizedTables[table].some(row => Number(row.id) === Number(id));

  const foreignKeys = [
    ['transactions', 'account_id', 'accounts', false],
    ['transactions', 'category_id', 'categories', true],
    ['transactions', 'member_id', 'family_members', true],
    ['fund_transfers', 'from_account_id', 'accounts', false],
    ['fund_transfers', 'to_account_id', 'accounts', false],
    ['budgets', 'category_id', 'categories', true],
    ['shopping_items', 'list_id', 'shopping_lists', false],
    ['shopping_items', 'expense_transaction_id', 'transactions', true],
    ['market_sessions', 'store_id', 'market_stores', false],
    ['market_sessions', 'transaction_id', 'transactions', true],
    ['market_items', 'session_id', 'market_sessions', false],
    ['scheduled_payments', 'category_id', 'categories', true],
    ['scheduled_payments', 'account_id', 'accounts', true],
    ['scheduled_payments', 'paid_transaction_id', 'transactions', true]
  ];

  for (const [table, column, parent, nullable] of foreignKeys) {
    for (const row of normalizedTables[table]) {
      const value = row[column];
      if (nullable && (value === null || value === undefined)) continue;
      if (!hasId(parent, value)) {
        throw new Error(
          `${table} টেবিলের ${row.id} নম্বর রেকর্ডে ${column} সংযোগটি পাওয়া যায়নি।`
        );
      }
    }
  }

  return normalizedTables;
}
export function renderBackupPage(db, render) {
  if (typeof render !== 'function') {
    throw new Error('পেজ রেন্ডার করা যায়নি।');
  }

  render('ব্যাকআপ ও রিস্টোর', `
    <section class="entry-form" style="padding:13px!important;margin-bottom:11px">
      <div style="display:flex;align-items:center;gap:11px">
        <div style="width:43px;height:43px;flex:none;display:grid;place-items:center;border-radius:13px;background:#e8f1fc;font-size:25px">💾</div>
        <div style="min-width:0;flex:1">
          <strong style="display:block;color:#102b5c;font-size:15px">ডেটাবেস ব্যাকআপ</strong>
          <small style="color:#68758c">সব হিসাব ও নতুন ফিচারের তথ্য একটি ফাইলে রাখুন</small>
        </div>
      </div>

      <button class="save-btn" type="button" id="createBackup" style="margin-top:11px;padding:11px!important">
        ব্যাকআপ তৈরি করুন
      </button>

      <p id="backupStatus" role="status" aria-live="polite" style="font-size:12px;color:#245b9e;margin:8px 0 0;min-height:16px"></p>
    </section>

    <section class="entry-form" style="padding:13px!important">
      <div style="display:flex;align-items:center;gap:11px">
        <div style="width:43px;height:43px;flex:none;display:grid;place-items:center;border-radius:13px;background:#e8f8ef;font-size:25px">♻️</div>
        <div style="min-width:0;flex:1">
          <strong style="display:block;color:#102b5c;font-size:15px">ব্যাকআপ Restore</strong>
          <small style="color:#68758c">আগের JSON ফাইল থেকে হিসাব ফিরিয়ে আনুন</small>
        </div>
      </div>

      <label for="restoreFile" style="margin-top:10px">ব্যাকআপ ফাইল নির্বাচন করুন</label>

      <input id="restoreFile" type="file" accept=".json,application/json">

      <button class="save-btn" type="button" id="restoreBackup" style="margin-top:5px;padding:11px!important">
        Restore করুন
      </button>

      <p id="restoreStatus" role="status" aria-live="polite" style="font-size:12px;color:#68758c;margin:8px 0 0;min-height:16px"></p>

      <p style="font-size:11px;color:#b45309;margin:8px 0 0">
        সতর্কতা: Restore করলে বর্তমান ডেটা নির্বাচিত ব্যাকআপের ডেটা দিয়ে প্রতিস্থাপিত হবে।
      </p>
    </section>

    <p style="font-size:11px;color:#77849a;text-align:center;margin:10px 4px">
      ফোন পরিবর্তন বা অ্যাপ আনইনস্টল করার আগে ব্যাকআপ ফাইলটি অন্য নিরাপদ জায়গায় রাখুন।
    </p>
  `, false);

  const root = document.getElementById('pageContent');

  if (!root) {
    throw new Error('ব্যাকআপ পেজ পাওয়া যায়নি।');
  }

  const backupButton = root.querySelector('#createBackup');
  const restoreButton = root.querySelector('#restoreBackup');
  const fileInput = root.querySelector('#restoreFile');
  const backupStatus = root.querySelector('#backupStatus');
  const restoreStatus = root.querySelector('#restoreStatus');

  backupButton.addEventListener('click', async () => {
    if (backupButton.disabled) return;

    backupButton.disabled = true;
    backupButton.textContent = 'তৈরি হচ্ছে...';
    backupStatus.textContent = 'ডেটাবেস থেকে তথ্য নেওয়া হচ্ছে...';

    await new Promise(resolve =>
      requestAnimationFrame(() => resolve())
    );

    try {
      const tables = {};

      for (const table of BACKUP_TABLES) {
        const result = await db.query(
          `SELECT * FROM ${table} ORDER BY id`
        );

        tables[table] = result.values || [];
      }

      const backup = {
        app: 'family-expense-manager',
        formatVersion: 1,
        database: 'family_expense_manager',
        createdAt: new Date().toISOString(),
        tables
      };

      const jsonText = JSON.stringify(backup, null, 2);
      const filename = makeFileName();

      const message = await saveBackupFile(filename, jsonText);

      backupStatus.textContent =
        `${message} ফাইলের নাম: ${filename}`;

    } catch (error) {
      console.error('Backup failed:', error);

      backupStatus.textContent =
        `ব্যাকআপ করা যায়নি: ${error?.message || error}`;

      alert(
        `ব্যাকআপ তৈরি করা যায়নি।\n${error?.message || error}`
      );

    } finally {
      backupButton.disabled = false;
      backupButton.textContent = 'ব্যাকআপ তৈরি করুন';
    }
  });

  restoreButton.addEventListener('click', async () => {
    const file = fileInput.files?.[0];

    if (!file) {
      restoreStatus.textContent =
        'প্রথমে একটি JSON ব্যাকআপ ফাইল নির্বাচন করুন।';

      return;
    }

    if (!confirm(
      'সতর্কতা: Restore করলে বর্তমান অ্যাপের সব ডেটা নির্বাচিত ব্যাকআপ দিয়ে প্রতিস্থাপিত হবে। আপনি কি নিশ্চিত?'
    )) {
      return;
    }

    restoreButton.disabled = true;
    restoreStatus.textContent = 'ব্যাকআপ যাচাই করা হচ্ছে...';

    try {
      const fileText = await file.text();
      const backup = JSON.parse(fileText);
      const tables = validateBackup(backup);

      const statements = [];

      // প্রথমে সব child table খালি হবে।
      for (const table of RESTORE_DELETE_ORDER) {
        statements.push({
          statement: `DELETE FROM ${table}`,
          values: []
        });
      }

      /*
       * Parent-to-child ক্রমে Restore।
       *
       * market_sessions-এর জন্য market_stores এবং
       * transactions আগে Restore হওয়া জরুরি।
       *
       * market_items-এর জন্য market_sessions আগে Restore হবে।
       */
      for (const table of BACKUP_TABLES) {
        for (const row of tables[table]) {
          const columns = Object.keys(row);

          if (!columns.length) continue;

          const placeholders = columns.map(() => '?').join(',');

          const columnSql = columns
            .map(column => `"${column}"`)
            .join(',');

          statements.push({
            statement:
              `INSERT INTO ${table} (${columnSql}) VALUES (${placeholders})`,
            values: columns.map(column => row[column] ?? null)
          });
        }
      }

      await db.executeSet(statements, true);

      restoreStatus.textContent =
        'Restore সফল হয়েছে। অ্যাপ রিফ্রেশ হচ্ছে...';

      alert('ব্যাকআপ সফলভাবে Restore হয়েছে।');

      window.location.reload();

    } catch (error) {
      console.error('Restore failed:', error);

      restoreStatus.textContent =
        `Restore করা যায়নি: ${error?.message || error}`;

    } finally {
      restoreButton.disabled = false;
    }
  });
}
