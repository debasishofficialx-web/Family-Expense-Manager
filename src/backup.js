
import { Capacitor } from '@capacitor/core';
import {
  Filesystem,
  Directory,
  Encoding
} from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/*
 * Backup-এর অন্তর্ভুক্ত সব টেবিল।
 * নতুন ফিচারের টেবিলও এখানে যুক্ত করা হয়েছে।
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
  'app_notes',
  'recycle_bin',
  'reminders',
  'scheduled_payments',
  'savings_goals',
  'app_settings'
];

/*
 * Restore-এর সময় Foreign Key অনুযায়ী
 * আগে নির্ভরশীল টেবিল মুছে ফেলা হবে।
 */

const RESTORE_DELETE_ORDER = [
  'shopping_items',
  'transactions',
  'fund_transfers',
  'scheduled_payments',
  'budgets',
  'debts',
  'app_notes',
  'reminders',
  'recycle_bin',
  'savings_goals',
  'shopping_lists',
  'categories',
  'family_members',
  'accounts',
  'app_settings'
];

/*
 * প্রতিটি টেবিলের অনুমোদিত কলাম।
 * অজানা কলাম থাকলে Restore বন্ধ হবে।
 */

const ALLOWED_COLUMNS = {
  family_members: [
    'id',
    'name',
    'relation',
    'created_at'
  ],

  accounts: [
    'id',
    'name',
    'account_type',
    'opening_balance_paise',
    'current_balance_paise',
    'is_active',
    'created_at'
  ],

  categories: [
    'id',
    'name',
    'category_type',
    'icon',
    'is_active'
  ],

  transactions: [
    'id',
    'transaction_type',
    'amount_paise',
    'account_id',
    'category_id',
    'member_id',
    'title',
    'note',
    'transaction_date',
    'created_at',
    'updated_at',
    'is_deleted'
  ],

  fund_transfers: [
    'id',
    'from_account_id',
    'to_account_id',
    'amount_paise',
    'note',
    'transfer_date',
    'created_at'
  ],

  budgets: [
    'id',
    'category_id',
    'budget_amount_paise',
    'month',
    'year',
    'created_at'
  ],

  debts: [
    'id',
    'person_name',
    'debt_type',
    'principal_paise',
    'remaining_paise',
    'due_date',
    'note',
    'created_at'
  ],

  shopping_lists: [
    'id',
    'name',
    'list_date',
    'is_completed'
  ],

  shopping_items: [
    'id',
    'list_id',
    'item_name',
    'quantity',
    'unit',
    'estimated_price_paise',
    'actual_price_paise',
    'is_purchased',
    'expense_transaction_id',
    'note'
  ],

  app_notes: [
    'id',
    'title',
    'note',
    'reminder_date',
    'created_at'
  ],

  recycle_bin: [
    'id',
    'original_table',
    'original_id',
    'record_data',
    'deleted_at'
  ],

  reminders: [
    'id',
    'title',
    'description',
    'reminder_date',
    'reminder_time',
    'repeat_type',
    'is_completed',
    'is_active',
    'created_at',
    'updated_at'
  ],

  scheduled_payments: [
    'id',
    'title',
    'amount_paise',
    'category_id',
    'account_id',
    'payment_date',
    'repeat_type',
    'note',
    'is_paid',
    'is_active',
    'created_at',
    'updated_at'
  ],

  savings_goals: [
    'id',
    'title',
    'target_amount_paise',
    'saved_amount_paise',
    'target_date',
    'note',
    'is_completed',
    'is_active',
    'created_at',
    'updated_at'
  ],

  app_settings: [
    'id',
    'setting_key',
    'setting_value',
    'updated_at'
  ]
};

/*
 * HTML Escape
 */

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

/*
 * Backup ফাইলের নাম
 */

function makeFileName() {
  const stamp = new Date()
    .toISOString()
    .replace(/[:.]/g, '-');

  return `family-expense-backup-${stamp}.json`;
}

/*
 * Backup ফাইল সংরক্ষণ
 */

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

  /*
   * Browser / Web fallback
   */

  const blob = new Blob(
    [jsonText],
    {
      type: 'application/json;charset=utf-8'
    }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  link.style.display = 'none';

  document.body.appendChild(link);

  link.click();
  link.remove();

  window.setTimeout(
    () => URL.revokeObjectURL(url),
    5000
  );

  return 'ব্যাকআপ ফাইল ডাউনলোড শুরু হয়েছে।';
}

/*
 * Database Backup তৈরি
 */

async function createBackup(db) {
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

  return JSON.stringify(backup, null, 2);
}

/*
 * Backup ফাইল যাচাই
 */

function validateBackup(backup) {
  if (
    !backup ||
    backup.app !== 'family-expense-manager' ||
    backup.formatVersion !== 1 ||
    backup.database !== 'family_expense_manager' ||
    !backup.tables ||
    typeof backup.tables !== 'object' ||
    Array.isArray(backup.tables)
  ) {
    throw new Error(
      'এই ফাইলটি সঠিক Family Expense Manager ব্যাকআপ নয়।'
    );
  }

  /*
   * পুরোনো ব্যাকআপে নতুন টেবিল না থাকলেও
   * সেটি Restore করা যাবে।
   *
   * তবে মূল পুরোনো টেবিলগুলো থাকা বাধ্যতামূলক।
   */

  const requiredOldTables = [
    'family_members',
    'accounts',
    'categories',
    'transactions',
    'fund_transfers',
    'budgets',
    'debts',
    'shopping_lists',
    'shopping_items',
    'app_notes',
    'recycle_bin'
  ];

  for (const table of requiredOldTables) {
    if (!Array.isArray(backup.tables[table])) {
      throw new Error(
        `${table} টেবিলের ব্যাকআপ পাওয়া যায়নি।`
      );
    }
  }

  /*
   * নতুন টেবিল অনুপস্থিত থাকলে খালি Array।
   */

  for (const table of BACKUP_TABLES) {
    if (backup.tables[table] === undefined) {
      backup.tables[table] = [];
    }

    if (!Array.isArray(backup.tables[table])) {
      throw new Error(
        `${table} টেবিলের ডেটা সঠিক নয়।`
      );
    }
  }

  /*
   * অজানা টেবিল থাকলে Restore বন্ধ।
   */

  for (const table of Object.keys(backup.tables)) {
    if (!BACKUP_TABLES.includes(table)) {
      throw new Error(
        `অজানা টেবিল পাওয়া গেছে: ${table}`
      );
    }
  }

  /*
   * প্রতিটি Row এবং Column যাচাই।
   */

  for (const table of BACKUP_TABLES) {
    for (const row of backup.tables[table]) {
      if (
        !row ||
        typeof row !== 'object' ||
        Array.isArray(row)
      ) {
        throw new Error(
          `${table} টেবিলের একটি Row সঠিক নয়।`
        );
      }

      const columns = Object.keys(row);

      if (
        columns.some(
          column => !ALLOWED_COLUMNS[table].includes(column)
        )
      ) {
        throw new Error(
          `${table} টেবিলে অজানা Column পাওয়া গেছে।`
        );
      }
    }
  }

  return backup;
}

/*
 * Restore-এর SQL Statement তৈরি
 */

function buildRestoreStatements(backup) {
  const statements = [];

  /*
   * প্রথমে পুরোনো ডেটা মুছে ফেলা।
   * সব Statement একই ExecuteSet-এ যাবে।
   */

  for (const table of RESTORE_DELETE_ORDER) {
    statements.push({
      statement: `DELETE FROM ${table}`,
      values: []
    });
  }

  /*
   * এরপর Backup-এর ডেটা Insert।
   */

  for (const table of BACKUP_TABLES) {
    const rows = backup.tables[table];

    for (const row of rows) {
      const columns = Object.keys(row);

      if (!columns.length) {
        continue;
      }

      const placeholders = columns
        .map(() => '?')
        .join(',');

      const columnSql = columns
        .map(column => `"${column}"`)
        .join(',');

      statements.push({
        statement:
          `INSERT INTO ${table} (${columnSql}) VALUES (${placeholders})`,

        values: columns.map(
          column => row[column] ?? null
        )
      });
    }
  }

  return statements;
}

/*
 * Backup ও Restore পেজ
 */

export function renderBackupPage(db, render) {
  if (typeof render !== 'function') {
    throw new Error(
      'পেজ রেন্ডার করা যায়নি।'
    );
  }

  render(
    'ব্যাকআপ ও রিস্টোর',
    `
    <section class="entry-form" style="padding:13px!important;margin-bottom:11px">
      <div style="display:flex;align-items:center;gap:11px">
        <div style="width:43px;height:43px;flex:none;display:grid;place-items:center;border-radius:13px;background:#e8f1fc;font-size:25px">💾</div>

        <div style="min-width:0;flex:1">
          <strong style="display:block;color:#102b5c;font-size:15px">
            ডেটাবেস ব্যাকআপ
          </strong>

          <small style="color:#68758c">
            সব হিসাব একটি ফাইলে নিরাপদে রাখুন
          </small>
        </div>
      </div>

      <button
        class="save-btn"
        type="button"
        id="createBackup"
        style="margin-top:11px;padding:11px!important"
      >
        ব্যাকআপ তৈরি করুন
      </button>

      <p
        id="backupStatus"
        role="status"
        aria-live="polite"
        style="font-size:12px;color:#245b9e;margin:8px 0 0;min-height:16px"
      ></p>
    </section>

    <section class="entry-form" style="padding:13px!important">
      <div style="display:flex;align-items:center;gap:11px">
        <div style="width:43px;height:43px;flex:none;display:grid;place-items:center;border-radius:13px;background:#e8f8ef;font-size:25px">♻️</div>

        <div style="min-width:0;flex:1">
          <strong style="display:block;color:#102b5c;font-size:15px">
            ব্যাকআপ Restore
          </strong>

          <small style="color:#68758c">
            আগের JSON ফাইল থেকে হিসাব ফিরিয়ে আনুন
          </small>
        </div>
      </div>

      <label for="restoreFile" style="margin-top:10px">
        ব্যাকআপ ফাইল নির্বাচন করুন
      </label>

      <input
        id="restoreFile"
        type="file"
        accept=".json,application/json"
      >

      <button
        class="save-btn"
        type="button"
        id="restoreBackup"
        style="margin-top:5px;padding:11px!important"
      >
        Restore করুন
      </button>

      <p
        id="restoreStatus"
        role="status"
        aria-live="polite"
        style="font-size:12px;color:#68758c;margin:8px 0 0;min-height:16px"
      ></p>

      <p style="font-size:11px;color:#b45309;margin:8px 0 0">
        সতর্কতা: Restore করলে বর্তমান ডেটা নির্বাচিত ব্যাকআপের ডেটা দিয়ে প্রতিস্থাপিত হবে।
      </p>
    </section>

    <p style="font-size:11px;color:#77849a;text-align:center;margin:10px 4px">
      ফোন পরিবর্তন বা অ্যাপ আনইনস্টল করার আগে ব্যাকআপ ফাইলটি অন্য নিরাপদ জায়গায় রাখুন।
    </p>
    `
  , false);

  const root = document.getElementById('pageContent');

  if (!root) {
    throw new Error(
      'ব্যাকআপ পেজ পাওয়া যায়নি।'
    );
  }

  const backupButton =
    root.querySelector('#createBackup');

  const restoreButton =
    root.querySelector('#restoreBackup');

  const fileInput =
    root.querySelector('#restoreFile');

  const backupStatus =
    root.querySelector('#backupStatus');

  const restoreStatus =
    root.querySelector('#restoreStatus');

  /*
   * Backup Button
   */

  backupButton.addEventListener(
    'click',
    async () => {
      if (backupButton.disabled) {
        return;
      }

      backupButton.disabled = true;

      backupButton.textContent = 'তৈরি হচ্ছে...';

      backupStatus.textContent =
        'ডেটাবেস থেকে তথ্য নেওয়া হচ্ছে...';

      /*
       * Android WebView-তে Status দেখানোর সুযোগ।
       */

      await new Promise(resolve => {
        requestAnimationFrame(() => resolve());
      });

      try {
        const jsonText = await createBackup(db);

        const filename = makeFileName();

        const message = await saveBackupFile(
          filename,
          jsonText
        );

        backupStatus.textContent =
          `${message} ফাইলের নাম: ${filename}`;

      } catch (error) {
        console.error(
          'Backup failed:',
          error
        );

        backupStatus.textContent =
          `ব্যাকআপ করা যায়নি: ${error?.message || error}`;

        alert(
          `ব্যাকআপ তৈরি করা যায়নি।\n${error?.message || error}`
        );

      } finally {
        backupButton.disabled = false;

        backupButton.textContent =
          'ব্যাকআপ তৈরি করুন';
      }
    }
  );

  /*
   * Restore Button
   */

  restoreButton.addEventListener(
    'click',
    async () => {
      const file = fileInput.files?.[0];

      if (!file) {
        restoreStatus.textContent =
          'প্রথমে একটি JSON ব্যাকআপ ফাইল নির্বাচন করুন।';

        return;
      }

      if (
        !confirm(
          'সতর্কতা: Restore করলে বর্তমান অ্যাপের সব ডেটা নির্বাচিত ব্যাকআপ দিয়ে প্রতিস্থাপিত হবে। আপনি কি নিশ্চিত?'
        )
      ) {
        return;
      }

      restoreButton.disabled = true;

      restoreStatus.textContent =
        'ব্যাকআপ যাচাই করা হচ্ছে...';

      try {
        const fileText = await file.text();

        const parsedBackup = JSON.parse(fileText);

        const backup = validateBackup(parsedBackup);

        restoreStatus.textContent =
          'ব্যাকআপ সঠিক। ডেটা Restore হচ্ছে...';

        const statements =
          buildRestoreStatements(backup);

        /*
         * ExecuteSet-এর মাধ্যমে Restore।
         * Transaction সফল না হলে SQLite Rollback করবে।
         */

        await db.executeSet(
          statements,
          true
        );

        restoreStatus.textContent =
          'Restore সফল হয়েছে। অ্যাপ রিফ্রেশ হচ্ছে...';

        alert(
          'ব্যাকআপ সফলভাবে Restore হয়েছে।'
        );

        window.location.reload();

      } catch (error) {
        console.error(
          'Restore failed:',
          error
        );

        restoreStatus.textContent =
          `Restore করা যায়নি: ${error?.message || error}`;

      } finally {
        restoreButton.disabled = false;
      }
    }
  );
}
