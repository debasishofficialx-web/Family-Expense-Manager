import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/*
 * Full user-data backup.
 * schema_migrations is intentionally excluded: it is app-managed schema
 * metadata, not user data. The installed app creates/manages it on startup.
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
  'market_stores',
  'market_sessions',
  'market_items',
  'market_price_items',
  'app_notes',
  'recycle_bin',
  'reminders',
  'scheduled_payments',
  'savings_goals',
  'savings_goal_transactions',
  'financial_notes',
  'user_profile'
];

/*
 * Child tables first for deletion. Parent tables are inserted first below.
 */
const RESTORE_DELETE_ORDER = [
  'market_items',
  'savings_goal_transactions',
  'shopping_items',
  'scheduled_payments',
  'market_sessions',
  'transactions',
  'fund_transfers',
  'budgets',
  'debts',
  'app_notes',
  'recycle_bin',
  'reminders',
  'financial_notes',
  'savings_goals',
  'shopping_lists',
  'market_price_items',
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
  market_stores: [
    'id', 'name', 'is_active', 'created_at'
  ],
  market_sessions: [
    'id', 'store_id', 'market_date', 'total_paise',
    'status', 'transaction_id', 'created_at'
  ],
  market_items: [
    'id', 'session_id', 'item_name', 'rate_paise',
    'rate_unit', 'quantity', 'quantity_unit',
    'total_paise', 'created_at'
  ],
  market_price_items: [
    'id', 'item_name', 'price_paise', 'price_unit',
    'updated_at', 'created_at'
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
  savings_goal_transactions: [
    'id', 'goal_id', 'account_id', 'movement_type',
    'amount_paise', 'movement_date', 'note', 'created_at'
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

const REQUIRED_COLUMNS = {
  family_members: ['id', 'name'],
  accounts: [
    'id', 'name', 'account_type',
    'opening_balance_paise', 'current_balance_paise'
  ],
  categories: ['id', 'name', 'category_type'],
  transactions: [
    'id', 'transaction_type', 'amount_paise',
    'account_id', 'transaction_date'
  ],
  fund_transfers: [
    'id', 'from_account_id', 'to_account_id',
    'amount_paise', 'transfer_date'
  ],
  budgets: ['id', 'budget_amount_paise', 'month', 'year'],
  debts: [
    'id', 'person_name', 'debt_type',
    'principal_paise', 'remaining_paise'
  ],
  shopping_lists: ['id', 'name', 'list_date'],
  shopping_items: ['id', 'list_id', 'item_name'],
  market_stores: ['id', 'name'],
  market_sessions: [
    'id', 'store_id', 'market_date', 'total_paise', 'status'
  ],
  market_items: [
    'id', 'session_id', 'item_name', 'rate_paise',
    'rate_unit', 'quantity', 'quantity_unit', 'total_paise'
  ],
  market_price_items: ['id', 'item_name', 'price_paise', 'price_unit'],
  app_notes: ['id', 'title'],
  recycle_bin: ['id', 'original_table', 'original_id', 'record_data'],
  reminders: ['id', 'title', 'reminder_date', 'repeat_type'],
  scheduled_payments: [
    'id', 'title', 'amount_paise', 'due_date', 'repeat_type'
  ],
  savings_goals: [
    'id', 'title', 'target_amount_paise', 'saved_amount_paise'
  ],
  savings_goal_transactions: [
    'id', 'goal_id', 'account_id', 'movement_type',
    'amount_paise', 'movement_date'
  ],
  financial_notes: ['id', 'title'],
  user_profile: ['id']
};

/*
 * Every declared SQLite foreign key in database.js is checked before restore.
 * The final flag indicates whether NULL is allowed by the table definition.
 */
const FOREIGN_KEYS = [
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
  ['scheduled_payments', 'paid_transaction_id', 'transactions', true],
  ['savings_goal_transactions', 'goal_id', 'savings_goals', false],
  ['savings_goal_transactions', 'account_id', 'accounts', false]
];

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
      text: 'আমার Family Expense Manager অ্যাপের সম্পূর্ণ হিসাবের ব্যাকআপ।',
      url: saved.uri,
      dialogTitle: 'ব্যাকআপ ফাইল সংরক্ষণ বা শেয়ার করুন'
    });

    return 'সম্পূর্ণ ব্যাকআপ ফাইল তৈরি হয়েছে। Share মেনু থেকে Files বা Drive-এ সংরক্ষণ করুন।';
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
  return 'সম্পূর্ণ ব্যাকআপ ফাইল ডাউনলোড শুরু হয়েছে।';
}

function validateBackup(backup) {
  const version = backup?.formatVersion;

  if (
    backup?.app !== 'family-expense-manager' ||
    ![1, 2].includes(version) ||
    backup?.database !== 'family_expense_manager' ||
    !backup?.tables ||
    typeof backup.tables !== 'object' ||
    Array.isArray(backup.tables)
  ) {
    throw new Error(
      'এই ফাইলটি সঠিক Family Expense Manager ব্যাকআপ নয়।'
    );
  }

  const backupTableNames = Object.keys(backup.tables);
  const unknownTables = backupTableNames.filter(
    table => !BACKUP_TABLES.includes(table)
  );

  if (unknownTables.length) {
    throw new Error(
      `ব্যাকআপে অচেনা টেবিল পাওয়া গেছে: ${unknownTables.join(', ')}`
    );
  }

  if (version === 2) {
    const missingTables = BACKUP_TABLES.filter(
      table => !Object.prototype.hasOwnProperty.call(backup.tables, table)
    );

    if (missingTables.length) {
      throw new Error(
        `ব্যাকআপ অসম্পূর্ণ। এই টেবিলগুলো নেই: ${missingTables.join(', ')}`
      );
    }
  }

  const normalizedTables = {};

  for (const table of BACKUP_TABLES) {
    // v1 backup compatibility: the two newer tables did not exist in v1 files.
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

      if (!columns.length || columns.some(
        column => !ALLOWED_COLUMNS[table].includes(column)
      )) {
        throw new Error(`${table} টেবিলের কলাম সঠিক নয়।`);
      }

      for (const column of REQUIRED_COLUMNS[table]) {
        if (
          row[column] === undefined ||
          row[column] === null ||
          row[column] === ''
        ) {
          throw new Error(
            `${table} টেবিলের ${index + 1} নম্বর রেকর্ডে ${column} নেই।`
          );
        }
      }

      for (const [column, value] of Object.entries(row)) {
        if (
          value !== null &&
          typeof value === 'object'
        ) {
          throw new Error(
            `${table} টেবিলের ${index + 1} নম্বর রেকর্ডে ${column} মান সঠিক নয়।`
          );
        }
        if (typeof value === 'number' && !Number.isFinite(value)) {
          throw new Error(
            `${table} টেবিলের ${index + 1} নম্বর রেকর্ডে ${column} সংখ্যা সঠিক নয়।`
          );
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
        if (
          !['income', 'expense'].includes(row.transaction_type) ||
          !Number.isSafeInteger(Number(row.amount_paise)) ||
          Number(row.amount_paise) <= 0
        ) {
          throw new Error(
            `transactions টেবিলের ${id} নম্বর রেকর্ডে Type বা Amount সঠিক নয়।`
          );
        }
      }

      if (
        table === 'categories' &&
        !['income', 'expense'].includes(row.category_type)
      ) {
        throw new Error(
          `categories টেবিলের ${id} নম্বর রেকর্ডে Category Type সঠিক নয়।`
        );
      }

      if (
        table === 'market_items' &&
        (!Number.isFinite(Number(row.quantity)) || Number(row.quantity) <= 0)
      ) {
        throw new Error(
          `market_items টেবিলের ${id} নম্বর রেকর্ডে Quantity সঠিক নয়।`
        );
      }

      if (
        table === 'savings_goal_transactions' &&
        (
          !['deposit', 'withdrawal'].includes(row.movement_type) ||
          !Number.isSafeInteger(Number(row.amount_paise)) ||
          Number(row.amount_paise) <= 0
        )
      ) {
        throw new Error(
          `savings_goal_transactions টেবিলের ${id} নম্বর রেকর্ড সঠিক নয়।`
        );
      }

      if (
        table === 'market_price_items' &&
        (
          !Number.isSafeInteger(Number(row.price_paise)) ||
          Number(row.price_paise) < 0
        )
      ) {
        throw new Error(
          `market_price_items টেবিলের ${id} নম্বর রেকর্ডে দাম সঠিক নয়।`
        );
      }
    }

    normalizedTables[table] = rows;
  }

  // Check every foreign-key relationship before existing data is touched.
  const idSets = Object.fromEntries(
    BACKUP_TABLES.map(table => [
      table,
      new Set(normalizedTables[table].map(row => Number(row.id)))
    ])
  );

  for (const [table, column, parent, nullable] of FOREIGN_KEYS) {
    for (const row of normalizedTables[table]) {
      const value = row[column];

      if (value === null || value === undefined) {
        if (nullable) continue;
        throw new Error(
          `${table} টেবিলের ${row.id} নম্বর রেকর্ডে ${column} খালি থাকতে পারে না।`
        );
      }

      if (!idSets[parent].has(Number(value))) {
        throw new Error(
          `${table} টেবিলের ${row.id} নম্বর রেকর্ডে ${column} সংযোগটি পাওয়া যায়নি।`
        );
      }
    }
  }

  if (version === 2) {
    const actualCounts = Object.fromEntries(
      BACKUP_TABLES.map(table => [table, normalizedTables[table].length])
    );

    if (
      !backup.meta ||
      backup.meta.tableCount !== BACKUP_TABLES.length ||
      !backup.meta.rowCounts ||
      BACKUP_TABLES.some(
        table => backup.meta.rowCounts[table] !== actualCounts[table]
      )
    ) {
      throw new Error(
        'ব্যাকআপের সারাংশ ও প্রকৃত ডেটার সংখ্যা মিলছে না। ফাইলটি অসম্পূর্ণ হতে পারে।'
      );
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
          <strong style="display:block;color:#102b5c;font-size:15px">সম্পূর্ণ হিসাবের ব্যাকআপ</strong>
          <small style="color:#68758c">আয়, ব্যয়, অ্যাকাউন্ট, বাজেট, বাজার, সঞ্চয়, ইতিহাসসহ সব তথ্য</small>
        </div>
      </div>

      <button class="save-btn" type="button" id="createBackup" style="margin-top:11px;padding:11px!important">
        সম্পূর্ণ ব্যাকআপ তৈরি করুন
      </button>

      <p id="backupStatus" role="status" aria-live="polite" style="font-size:12px;color:#245b9e;margin:8px 0 0;min-height:16px"></p>
    </section>

    <section class="entry-form" style="padding:13px!important">
      <div style="display:flex;align-items:center;gap:11px">
        <div style="width:43px;height:43px;flex:none;display:grid;place-items:center;border-radius:13px;background:#e8f8ef;font-size:25px">♻️</div>
        <div style="min-width:0;flex:1">
          <strong style="display:block;color:#102b5c;font-size:15px">ব্যাকআপ Restore</strong>
          <small style="color:#68758c">আগের v1 ও নতুন সম্পূর্ণ v2 JSON ব্যাকআপ ব্যবহার করা যাবে</small>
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
      ব্যাকআপ ফাইল ফোনের বাইরে নিরাপদ জায়গায় রাখুন। অ্যাপের কোড ও ডিজাইন এই ডেটা ব্যাকআপের অংশ নয়।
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
    backupStatus.textContent = 'সব হিসাব ও ইতিহাস সংগ্রহ করা হচ্ছে...';

    await new Promise(resolve =>
      requestAnimationFrame(() => resolve())
    );

    try {
      const tables = {};
      const rowCounts = {};

      for (const table of BACKUP_TABLES) {
        const result = await db.query(
          `SELECT * FROM ${table} ORDER BY id`
        );
        tables[table] = result.values || [];
        rowCounts[table] = tables[table].length;
      }

      const backup = {
        app: 'family-expense-manager',
        formatVersion: 2,
        database: 'family_expense_manager',
        createdAt: new Date().toISOString(),
        meta: {
          tableCount: BACKUP_TABLES.length,
          rowCounts
        },
        tables
      };

      const jsonText = JSON.stringify(backup, null, 2);
      const filename = makeFileName();
      const message = await saveBackupFile(filename, jsonText);

      const totalRows = Object.values(rowCounts).reduce(
        (sum, count) => sum + count,
        0
      );

      backupStatus.textContent =
        `${message} ${BACKUP_TABLES.length}টি টেবিল, ${totalRows}টি রেকর্ড। ফাইল: ${filename}`;

    } catch (error) {
      console.error('Backup failed:', error);
      backupStatus.textContent =
        `ব্যাকআপ করা যায়নি: ${error?.message || error}`;
      alert(`ব্যাকআপ তৈরি করা যায়নি।\n${error?.message || error}`);
    } finally {
      backupButton.disabled = false;
      backupButton.textContent = 'সম্পূর্ণ ব্যাকআপ তৈরি করুন';
    }
  });

  restoreButton.addEventListener('click', async () => {
    if (restoreButton.disabled) return;

    const file = fileInput.files?.[0];

    if (!file) {
      restoreStatus.textContent =
        'প্রথমে একটি JSON ব্যাকআপ ফাইল নির্বাচন করুন।';
      return;
    }

    if (!confirm(
      'সতর্কতা: Restore করলে বর্তমান অ্যাপের সব হিসাব নির্বাচিত ব্যাকআপ দিয়ে প্রতিস্থাপিত হবে। আগে বর্তমান ডেটার একটি ব্যাকআপ রাখা আছে কি?'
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

      // Validate the complete file before preparing any destructive SQL.
      for (const table of RESTORE_DELETE_ORDER) {
        statements.push({
          statement: `DELETE FROM ${table}`,
          values: []
        });
      }

      // Parent-to-child insert order, preserving original IDs and balances.
      for (const table of BACKUP_TABLES) {
        for (const row of tables[table]) {
          const columns = Object.keys(row);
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

      // transaction=true: if a statement fails, the replacement should roll back.
      await db.executeSet(statements, true);

      restoreStatus.textContent =
        'Restore সফল হয়েছে। অ্যাপ রিফ্রেশ হচ্ছে...';
      alert('সম্পূর্ণ ব্যাকআপ সফলভাবে Restore হয়েছে।');
      window.location.reload();

    } catch (error) {
      console.error('Restore failed:', error);
      restoreStatus.textContent =
        `Restore করা যায়নি। বর্তমান ডেটা অপরিবর্তিত থাকার কথা। বিস্তারিত: ${error?.message || error}`;
    } finally {
      restoreButton.disabled = false;
    }
  });
}
