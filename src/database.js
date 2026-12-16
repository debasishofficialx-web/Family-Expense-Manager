import { Capacitor } from '@capacitor/core';
import {
  CapacitorSQLite,
  SQLiteConnection
} from '@capacitor-community/sqlite';

const DATABASE_NAME = 'family_expense_manager';
const DATABASE_VERSION = 1;
const SCHEMA_VERSION = 3;

const sqlite = new SQLiteConnection(CapacitorSQLite);

let database = null;
let initializationPromise = null;

/*
 * Schema changes must be additive. Never drop or recreate user tables here.
 * When a future schema change is needed, add a new numbered migration below
 * and increment SCHEMA_VERSION only after that migration is implemented.
 */
const schema = `
CREATE TABLE IF NOT EXISTS family_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  relation TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  account_type TEXT NOT NULL,
  opening_balance_paise INTEGER NOT NULL DEFAULT 0,
  current_balance_paise INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category_type TEXT NOT NULL
    CHECK(category_type IN ('income','expense')),
  icon TEXT,
  is_active INTEGER NOT NULL DEFAULT 1
);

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

CREATE TABLE IF NOT EXISTS budgets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER,
  budget_amount_paise INTEGER NOT NULL,
  month INTEGER NOT NULL,
  year INTEGER NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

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

CREATE TABLE IF NOT EXISTS market_stores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS market_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  store_id INTEGER NOT NULL,
  market_date TEXT NOT NULL,
  total_paise INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open',
  transaction_id INTEGER,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (store_id) REFERENCES market_stores(id),
  FOREIGN KEY (transaction_id) REFERENCES transactions(id)
);

CREATE TABLE IF NOT EXISTS market_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL,
  item_name TEXT NOT NULL,
  rate_paise INTEGER NOT NULL DEFAULT 0,
  rate_unit TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  quantity_unit TEXT NOT NULL,
  total_paise INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id) REFERENCES market_sessions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS market_price_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  price_paise INTEGER NOT NULL DEFAULT 0 CHECK(price_paise >= 0),
  price_unit TEXT NOT NULL DEFAULT 'kg',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS app_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  note TEXT,
  reminder_date TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS recycle_bin (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  original_table TEXT NOT NULL,
  original_id INTEGER NOT NULL,
  record_data TEXT NOT NULL,
  deleted_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reminders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  reminder_date TEXT NOT NULL,
  reminder_time TEXT,
  repeat_type TEXT NOT NULL DEFAULT 'none'
    CHECK(repeat_type IN ('none','daily','weekly','monthly','yearly')),
  is_completed INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS scheduled_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
  category_id INTEGER,
  account_id INTEGER,
  due_date TEXT NOT NULL,
  repeat_type TEXT NOT NULL DEFAULT 'none'
    CHECK(repeat_type IN ('none','weekly','monthly','yearly')),
  note TEXT,
  is_paid INTEGER NOT NULL DEFAULT 0,
  paid_transaction_id INTEGER,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id),
  FOREIGN KEY (account_id) REFERENCES accounts(id),
  FOREIGN KEY (paid_transaction_id) REFERENCES transactions(id)
);

CREATE TABLE IF NOT EXISTS savings_goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  target_amount_paise INTEGER NOT NULL CHECK(target_amount_paise > 0),
  saved_amount_paise INTEGER NOT NULL DEFAULT 0 CHECK(saved_amount_paise >= 0),
  target_date TEXT,
  note TEXT,
  is_completed INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS savings_goal_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  goal_id INTEGER NOT NULL,
  account_id INTEGER NOT NULL,
  movement_type TEXT NOT NULL
    CHECK(movement_type IN ('deposit','withdrawal')),
  amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
  movement_date TEXT NOT NULL,
  note TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (goal_id) REFERENCES savings_goals(id),
  FOREIGN KEY (account_id) REFERENCES accounts(id)
);

CREATE TABLE IF NOT EXISTS financial_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  note TEXT,
  note_date TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_profile (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  name TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  avatar TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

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
CREATE INDEX IF NOT EXISTS idx_scheduled_payments_due
  ON scheduled_payments(due_date);
CREATE INDEX IF NOT EXISTS idx_savings_goals_active
  ON savings_goals(is_active);
CREATE INDEX IF NOT EXISTS idx_savings_goal_transactions_goal
  ON savings_goal_transactions(goal_id, movement_date, id);
CREATE INDEX IF NOT EXISTS idx_savings_goal_transactions_account
  ON savings_goal_transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_financial_notes_date
  ON financial_notes(note_date);
`;

async function seedDefaults(db) {
  const accountCount = await db.query(
    'SELECT COUNT(*) AS total FROM accounts'
  );
  const totalAccounts = Number(accountCount.values?.[0]?.total || 0);

  if (totalAccounts === 0) {
    await db.run(
      `INSERT INTO accounts (
        name, account_type, opening_balance_paise, current_balance_paise
      ) VALUES (?, ?, ?, ?)`,
      ['নগদ', 'cash', 0, 0]
    );
  }

  const categoryCount = await db.query(
    'SELECT COUNT(*) AS total FROM categories'
  );
  const totalCategories = Number(categoryCount.values?.[0]?.total || 0);

  if (totalCategories === 0) {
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
}

async function applyMigrations(db) {
  const result = await db.query(
    'SELECT MAX(version) AS version FROM schema_migrations'
  );
  const currentVersion = Number(result.values?.[0]?.version || 0);

  if (currentVersion > SCHEMA_VERSION) {
    throw new Error(
      `Database version ${currentVersion} is newer than this app supports (${SCHEMA_VERSION}).`
    );
  }

  // Version 1 is the existing baseline schema. CREATE TABLE IF NOT EXISTS
  // above safely adds missing tables without deleting existing records.
  if (currentVersion < 1) {
    await db.run(
      'INSERT INTO schema_migrations (version) VALUES (?)',
      [1]
    );
  }

  if (currentVersion < 2) {
    // Separate reference price list; existing shopping sessions remain untouched.
    await db.run(
      'INSERT INTO schema_migrations (version) VALUES (?)',
      [2]
    );
  }

  if (currentVersion < 3) {
    // Savings deposit/withdrawal history; existing savings goals remain untouched.
    await db.run(
      'INSERT INTO schema_migrations (version) VALUES (?)',
      [3]
    );
  }
}

async function initializeDatabaseInternal() {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('SQLite চালাতে Android অ্যাপ ব্যবহার করুন।');
  }

  let connection = null;

  try {
    const consistency = await sqlite.checkConnectionsConsistency();
    const connectionCheck = await sqlite.isConnection(DATABASE_NAME, false);
    const exists = Boolean(connectionCheck.result);

    if (consistency.result && exists) {
      connection = await sqlite.retrieveConnection(DATABASE_NAME, false);
    } else {
      if (exists) {
        await sqlite.closeConnection(DATABASE_NAME, false);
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

    // IMPORTANT: Capacitor SQLite's execute() manages its own transaction.
    // Do not wrap execute(schema) in beginTransaction(), or Android SQLite
    // can fail with "beginTransactionAlready in transaction".
    await connection.execute('PRAGMA foreign_keys = ON;');
    await connection.execute(schema);

    // These operations are intentionally executed outside an explicit
    // transaction to avoid nested transaction handling in the plugin.
    await applyMigrations(connection);
    await seedDefaults(connection);

    return connection;
  } catch (error) {
    console.error('Database initialization failed:', error);

    if (connection) {
      try {
        await connection.close();
      } catch (closeError) {
        console.warn('Database connection close failed:', closeError);
      }

      try {
        await sqlite.closeConnection(DATABASE_NAME, false);
      } catch (closeError) {
        console.warn('SQLite connection cleanup failed:', closeError);
      }
    }

    throw error;
  }
}

export async function initializeDatabase() {
  if (database) return database;

  // Prevent two startup calls from creating/initializing the same connection
  // at the same time.
  if (!initializationPromise) {
    initializationPromise = initializeDatabaseInternal()
      .then(connection => {
        database = connection;
        return database;
      })
      .finally(() => {
        initializationPromise = null;
      });
  }

  return initializationPromise;
}

export function getDatabase() {
  if (!database) {
    throw new Error('প্রথমে Database চালু করতে হবে।');
  }
  return database;
}

export async function closeDatabase() {
  if (initializationPromise) {
    await initializationPromise;
  }
  if (!database) return;

  const connection = database;
  database = null;

  try {
    await connection.close();
  } finally {
    try {
      await sqlite.closeConnection(DATABASE_NAME, false);
    } catch (error) {
      console.warn('SQLite connection cleanup failed:', error);
    }
  }
}
