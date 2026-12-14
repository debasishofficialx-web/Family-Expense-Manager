
import { Capacitor } from '@capacitor/core';
import {
  CapacitorSQLite,
  SQLiteConnection
} from '@capacitor-community/sqlite';

const DATABASE_NAME = 'family_expense_manager';
const DATABASE_VERSION = 1;

const sqlite = new SQLiteConnection(CapacitorSQLite);

let database = null;

/*
 * মূল ডেটাবেস এবং নতুন ফিচারের Schema।
 * CREATE TABLE IF NOT EXISTS ব্যবহার করা হয়েছে,
 * যাতে পুরোনো টেবিল ও ডেটা মুছে না যায়।
 */

const schema = `
PRAGMA foreign_keys = ON;

/* পরিবারের সদস্য */

CREATE TABLE IF NOT EXISTS family_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  relation TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

/* অ্যাকাউন্ট */

CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  account_type TEXT NOT NULL,
  opening_balance_paise INTEGER NOT NULL DEFAULT 0,
  current_balance_paise INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

/* ক্যাটাগরি */

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category_type TEXT NOT NULL
    CHECK(category_type IN ('income','expense')),
  icon TEXT,
  is_active INTEGER NOT NULL DEFAULT 1
);

/* আয় ও ব্যয়ের লেনদেন */

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_type TEXT NOT NULL
    CHECK(transaction_type IN ('income','expense')),
  amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
  account_id INTEGER NOT NULL,
  category_id INTEGER,
  member_id INTEGER,
  title TEXT,
  note TEXT,
  transaction_date TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  is_deleted INTEGER NOT NULL DEFAULT 0,

  FOREIGN KEY (account_id) REFERENCES accounts(id),
  FOREIGN KEY (category_id) REFERENCES categories(id),
  FOREIGN KEY (member_id) REFERENCES family_members(id)
);

/* ফান্ড ট্রান্সফার */

CREATE TABLE IF NOT EXISTS fund_transfers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_account_id INTEGER NOT NULL,
  to_account_id INTEGER NOT NULL,
  amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
  note TEXT,
  transfer_date TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (from_account_id) REFERENCES accounts(id),
  FOREIGN KEY (to_account_id) REFERENCES accounts(id)
);

/* বাজেট */

CREATE TABLE IF NOT EXISTS budgets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER,
  budget_amount_paise INTEGER NOT NULL,
  month INTEGER NOT NULL,
  year INTEGER NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (category_id) REFERENCES categories(id)
);

/* ধার-দেনা */

CREATE TABLE IF NOT EXISTS debts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_name TEXT NOT NULL,
  debt_type TEXT NOT NULL,
  principal_paise INTEGER NOT NULL,
  remaining_paise INTEGER NOT NULL,
  due_date TEXT,
  note TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

/* বাজারের তালিকা */

CREATE TABLE IF NOT EXISTS shopping_lists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  list_date TEXT NOT NULL,
  is_completed INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS shopping_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  list_id INTEGER NOT NULL,
  item_name TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  unit TEXT,
  estimated_price_paise INTEGER NOT NULL DEFAULT 0,
  actual_price_paise INTEGER NOT NULL DEFAULT 0,
  is_purchased INTEGER NOT NULL DEFAULT 0,
  expense_transaction_id INTEGER,
  note TEXT,

  FOREIGN KEY (list_id) REFERENCES shopping_lists(id),
  FOREIGN KEY (expense_transaction_id) REFERENCES transactions(id)
);

/* আর্থিক নোট */

CREATE TABLE IF NOT EXISTS app_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  note TEXT,
  reminder_date TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

/* রিসাইকেল বিন */

CREATE TABLE IF NOT EXISTS recycle_bin (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  original_table TEXT NOT NULL,
  original_id INTEGER NOT NULL,
  record_data TEXT NOT NULL,
  deleted_at TEXT DEFAULT CURRENT_TIMESTAMP
);

/* নতুন ফিচার: Reminders */

CREATE TABLE IF NOT EXISTS reminders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  reminder_date TEXT NOT NULL,
  reminder_time TEXT,
  repeat_type TEXT NOT NULL DEFAULT 'none',
  is_completed INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

/* নতুন ফিচার: Scheduled Payments */

CREATE TABLE IF NOT EXISTS scheduled_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  amount_paise INTEGER NOT NULL DEFAULT 0,
  category_id INTEGER,
  account_id INTEGER,
  payment_date TEXT NOT NULL,
  repeat_type TEXT NOT NULL DEFAULT 'none',
  note TEXT,
  is_paid INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (category_id) REFERENCES categories(id),
  FOREIGN KEY (account_id) REFERENCES accounts(id)
);

/* নতুন ফিচার: Savings Goals */

CREATE TABLE IF NOT EXISTS savings_goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  target_amount_paise INTEGER NOT NULL,
  saved_amount_paise INTEGER NOT NULL DEFAULT 0,
  target_date TEXT,
  note TEXT,
  is_completed INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

/* নতুন ফিচার: Profile ও App Settings */

CREATE TABLE IF NOT EXISTS app_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  setting_key TEXT NOT NULL UNIQUE,
  setting_value TEXT,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

/* Indexes */

CREATE INDEX IF NOT EXISTS idx_transactions_date
ON transactions(transaction_date);

CREATE INDEX IF NOT EXISTS idx_transactions_type
ON transactions(transaction_type);

CREATE INDEX IF NOT EXISTS idx_transactions_deleted
ON transactions(is_deleted);

CREATE INDEX IF NOT EXISTS idx_shopping_list
ON shopping_items(list_id);

CREATE INDEX IF NOT EXISTS idx_reminders_date
ON reminders(reminder_date);

CREATE INDEX IF NOT EXISTS idx_scheduled_payments_date
ON scheduled_payments(payment_date);

CREATE INDEX IF NOT EXISTS idx_savings_goals_active
ON savings_goals(is_active);
`;

/* Database চালু করা */

export async function initializeDatabase() {
  if (!Capacitor.isNativePlatform()) {
    throw new Error(
      'SQLite চালাতে Android অ্যাপ ব্যবহার করুন।'
    );
  }

  if (database) {
    return database;
  }

  let connection = null;

  try {
    const consistency =
      await sqlite.checkConnectionsConsistency();

    const connectionCheck =
      await sqlite.isConnection(DATABASE_NAME, false);

    const exists = connectionCheck.result;

    if (consistency.result && exists) {
      connection = await sqlite.retrieveConnection(
        DATABASE_NAME,
        false
      );
    } else {
      if (exists) {
        await sqlite.closeConnection(
          DATABASE_NAME,
          false
        );
      }

      connection = await sqlite.createConnection(
        DATABASE_NAME,
        false,
        'no-encryption',
        DATABASE_VERSION,
        false
      );
    }

    await connection.open();

    /*
     * Schema চালানো।
     * IF NOT EXISTS থাকার কারণে পুরোনো ডেটা
     * বা টেবিল নতুন করে তৈরি করে মুছে ফেলা হবে না।
     */

    await connection.execute(schema);

    /* প্রাথমিক ডেটা তৈরি */

    await seedDefaults(connection);

    database = connection;

    return database;

  } catch (error) {
    console.error(
      'Database initialization failed:',
      error
    );

    if (connection) {
      try {
        await connection.close();
      } catch (closeError) {
        console.error(
          'Database cleanup failed:',
          closeError
        );
      }

      try {
        await sqlite.closeConnection(
          DATABASE_NAME,
          false
        );
      } catch (closeError) {
        console.error(
          'Connection cleanup failed:',
          closeError
        );
      }
    }

    database = null;

    throw error;
  }
}

/* প্রাথমিক অ্যাকাউন্ট ও ক্যাটাগরি */

async function seedDefaults(db) {
  const accountCount = await db.query(
    'SELECT COUNT(*) AS total FROM accounts'
  );

  const totalAccounts = Number(
    accountCount.values?.[0]?.total || 0
  );

  if (totalAccounts === 0) {
    await db.run(
      `INSERT INTO accounts (
        name,
        account_type,
        opening_balance_paise,
        current_balance_paise
      ) VALUES (?, ?, ?, ?)`,
      ['নগদ', 'cash', 0, 0]
    );
  }

  const categoryCount = await db.query(
    'SELECT COUNT(*) AS total FROM categories'
  );

  const totalCategories = Number(
    categoryCount.values?.[0]?.total || 0
  );

  if (totalCategories === 0) {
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
        `INSERT INTO categories (
          name,
          category_type,
          icon
        ) VALUES (?, ?, ?)`,
        category
      );
    }
  }
}

/* সক্রিয় Database পাওয়া */

export function getDatabase() {
  if (!database) {
    throw new Error(
      'প্রথমে Database চালু করতে হবে।'
    );
  }

  return database;
}

/* Database বন্ধ */

export async function closeDatabase() {
  if (!database) return;

  const connection = database;

  database = null;

  try {
    await connection.close();

    await sqlite.closeConnection(
      DATABASE_NAME,
      false
    );

  } catch (error) {
    console.error(
      'Database close failed:',
      error
    );

    throw error;
  }
}
