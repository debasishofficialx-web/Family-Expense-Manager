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
  'recycle_bin'
];

const RESTORE_DELETE_ORDER = [
  'shopping_items',
  'transactions',
  'fund_transfers',
  'budgets',
  'debts',
  'app_notes',
  'recycle_bin',
  'shopping_lists',
  'categories',
  'family_members',
  'accounts'
];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function downloadJson(filename, jsonText) {
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function renderBackupPage(db, render) {
  if (typeof render !== 'function') throw new Error('পেজ রেন্ডার করা যায়নি।');

  render('ব্যাকআপ ও রিস্টোর', `
    <section class="entry-form">
      <div style="font-size:38px;text-align:center">💾</div>
      <h2 style="text-align:center;color:#102b5c">ডেটাবেস ব্যাকআপ</h2>
      <p>আপনার পরিবারের আয়, ব্যয়, অ্যাকাউন্ট, বাজেট, দেনা, বাজারের তালিকা ও নোট একটি JSON ফাইলে সংরক্ষণ করুন।</p>
      <button class="save-btn" type="button" id="createBackup">ব্যাকআপ তৈরি ও ডাউনলোড</button>
      <p id="backupStatus" role="status" style="font-size:12px;color:#68758c;margin-top:10px"></p>
    </section>

    <section class="entry-form" style="margin-top:14px">
      <div style="font-size:38px;text-align:center">♻️</div>
      <h2 style="text-align:center;color:#102b5c">ব্যাকআপ থেকে ফিরিয়ে আনুন</h2>
      <p style="color:#b45309;font-weight:700">সতর্কতা: Restore করলে বর্তমান অ্যাপের সব হিসাব নির্বাচিত ব্যাকআপের তথ্য দিয়ে প্রতিস্থাপিত হবে। আগে বর্তমান ডেটার একটি ব্যাকআপ রাখুন।</p>
      <label for="restoreFile">ব্যাকআপ ফাইল নির্বাচন করুন</label>
      <input id="restoreFile" type="file" accept=".json,application/json">
      <button class="save-btn" type="button" id="restoreBackup">ব্যাকআপ Restore করুন</button>
      <p id="restoreStatus" role="status" style="font-size:12px;color:#68758c;margin-top:10px"></p>
    </section>
    <p style="font-size:12px;color:#77849a;text-align:center;margin:14px 4px">
      ব্যাকআপ ফাইলটি ফোনের নিরাপদ জায়গায় রাখুন। অ্যাপ আনইনস্টল বা ফোন পরিবর্তনের আগে নতুন ব্যাকআপ নিন।
    </p>
  `, false);

  const root = document.getElementById('pageContent');
  if (!root) throw new Error('ব্যাকআপ পেজ পাওয়া যায়নি।');
  const backupButton = root.querySelector('#createBackup');
  const restoreButton = root.querySelector('#restoreBackup');
  const fileInput = root.querySelector('#restoreFile');
  const backupStatus = root.querySelector('#backupStatus');
  const restoreStatus = root.querySelector('#restoreStatus');

  backupButton.addEventListener('click', async () => {
    backupButton.disabled = true;
    backupStatus.textContent = 'ব্যাকআপ তৈরি হচ্ছে...';

    try {
      const tables = {};
      for (const table of BACKUP_TABLES) {
        const result = await db.query(`SELECT * FROM ${table} ORDER BY id`);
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
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      downloadJson(`family-expense-backup-${stamp}.json`, jsonText);
      backupStatus.textContent = 'ব্যাকআপ তৈরি হয়েছে। ডাউনলোড সম্পন্ন হয়েছে কি না ফোনের Downloads ফোল্ডারে যাচাই করুন।';
    } catch (error) {
      console.error('Backup failed:', error);
      backupStatus.textContent = `ব্যাকআপ তৈরি করা যায়নি: ${error.message}`;
    } finally {
      backupButton.disabled = false;
    }
  });

  restoreButton.addEventListener('click', async () => {
    const file = fileInput.files?.[0];
    if (!file) {
      restoreStatus.textContent = 'প্রথমে একটি JSON ব্যাকআপ ফাইল নির্বাচন করুন।';
      return;
    }

    if (!confirm('সতর্কতা: Restore করলে বর্তমান অ্যাপের সব ডেটা নির্বাচিত ব্যাকআপ দিয়ে প্রতিস্থাপিত হবে। আপনি কি নিশ্চিত?')) {
      return;
    }

    restoreButton.disabled = true;
    restoreStatus.textContent = 'ব্যাকআপ যাচাই করা হচ্ছে...';

    try {
      const text = await file.text();
      const backup = JSON.parse(text);

      if (
        backup?.app !== 'family-expense-manager' ||
        backup?.formatVersion !== 1 ||
        backup?.database !== 'family_expense_manager' ||
        !backup?.tables ||
        !BACKUP_TABLES.every(name => Array.isArray(backup.tables[name]))
      ) {
        throw new Error('এই ফাইলটি সঠিক Family Expense Manager ব্যাকআপ নয়।');
      }

      const allowedColumns = {
        family_members: ['id','name','relation','created_at'],
        accounts: ['id','name','account_type','opening_balance_paise','current_balance_paise','is_active','created_at'],
        categories: ['id','name','category_type','icon','is_active'],
        transactions: ['id','transaction_type','amount_paise','account_id','category_id','member_id','title','note','transaction_date','created_at','updated_at','is_deleted'],
        fund_transfers: ['id','from_account_id','to_account_id','amount_paise','note','transfer_date','created_at'],
        budgets: ['id','category_id','budget_amount_paise','month','year','created_at'],
        debts: ['id','person_name','debt_type','principal_paise','remaining_paise','due_date','note','created_at'],
        shopping_lists: ['id','name','list_date','is_completed'],
        shopping_items: ['id','list_id','item_name','quantity','unit','estimated_price_paise','actual_price_paise','is_purchased','expense_transaction_id','note'],
        app_notes: ['id','title','note','reminder_date','created_at'],
        recycle_bin: ['id','original_table','original_id','record_data','deleted_at']
      };

      for (const table of BACKUP_TABLES) {
        for (const row of backup.tables[table]) {
          if (!row || typeof row !== 'object' || Array.isArray(row)) {
            throw new Error(`${table} টেবিলের ডেটা সঠিক নয়।`);
          }
          const columns = Object.keys(row);
          if (!columns.length || columns.some(column => !allowedColumns[table].includes(column))) {
            throw new Error(`${table} টেবিলের কলাম সঠিক নয়।`);
          }
        }
      }

      const insertOrder = BACKUP_TABLES;
      const statements = [];

      for (const table of RESTORE_DELETE_ORDER) {
        statements.push({ statement: `DELETE FROM ${table}` });
      }

      for (const table of insertOrder) {
        for (const row of backup.tables[table]) {
          const columns = Object.keys(row);
          const placeholders = columns.map(() => '?').join(',');
          const columnSql = columns.map(column => `"${column}"`).join(',');
          statements.push({
            statement: `INSERT INTO ${table} (${columnSql}) VALUES (${placeholders})`,
            values: columns.map(column => row[column] ?? null)
          });
        }
      }

      await db.executeSet(statements, true);
      restoreStatus.textContent = 'Restore সফল হয়েছে। অ্যাপের তথ্য আপডেট করা হচ্ছে...';
      alert('ব্যাকআপ সফলভাবে Restore হয়েছে। অ্যাপটি এখন রিফ্রেশ হবে।');
      window.location.reload();
    } catch (error) {
      console.error('Restore failed:', error);
      restoreStatus.textContent = `Restore করা যায়নি: ${error.message}`;
    } finally {
      restoreButton.disabled = false;
    }
  });
}
