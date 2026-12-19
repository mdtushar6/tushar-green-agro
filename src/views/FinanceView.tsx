import { useEffect, useMemo, useState } from 'react';
import {
  calcFinanceSummary,
  formatBDT,
  todayDhaka,
} from '../data/farmCalculators';
import { makeId } from '../data/farmStore';
import type {
  BudgetItem,
  FarmStateSnapshot,
  FinanceTx,
} from '../data/farmTypes';
import { DualBarChart } from '../components/Charts';

interface FinanceViewProps {
  state: FarmStateSnapshot;
  initialKindFilter?: FinanceTx['kind'] | 'all' | null;
  onClearInitialKindFilter?: () => void;
  onSaveTx: (tx: FinanceTx, isEdit: boolean) => void;
  onDeleteTx: (tx: FinanceTx) => void;
  onSaveBudget: (b: BudgetItem) => void;
}

const EXPENSE_CATEGORIES = [
  'পশু ক্রয়',
  'খাদ্য খরচ',
  'ওষুধ ও চিকিৎসা',
  'কর্মচারীর বেতন',
  'ঘাস চাষ',
  'বিদ্যুৎ ও পানি বিল',
  'যন্ত্রপাতি',
  'পরিবহন',
  'অন্যান্য খরচ',
];

const INCOME_CATEGORIES = [
  'পশু বিক্রি',
  'দুধ বিক্রি',
  'ডিম বিক্রি',
  'ঘাস বিক্রি',
  'পোলট্রি বিক্রি',
  'অন্যান্য আয়',
];

export function FinanceView({
  state,
  initialKindFilter,
  onClearInitialKindFilter,
  onSaveTx,
  onDeleteTx,
  onSaveBudget,
}: FinanceViewProps) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const txs = state.finance.filter((f) => f.farmId === farmId);
  const animals = state.animals.filter((a) => a.farmId === farmId);
  const inventory = state.inventory.filter((i) => i.farmId === farmId);
  const budgets = state.budgets.filter((b) => b.farmId === farmId);

  const summary = useMemo(
    () => calcFinanceSummary(txs, animals, inventory),
    [txs, animals, inventory],
  );

  const [kindFilter, setKindFilter] = useState<FinanceTx['kind'] | 'all'>(
    initialKindFilter || 'all',
  );
  const [txLimit, setTxLimit] = useState(60);
  useEffect(() => {
    if (initialKindFilter) {
      setKindFilter(initialKindFilter);
      onClearInitialKindFilter?.();
    }
  }, [initialKindFilter, onClearInitialKindFilter]);

  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [customCategory, setCustomCategory] = useState('');
  const [form, setForm] = useState<FinanceTx>({
    id: makeId('FIN'),
    farmId,
    kind: 'expense',
    category: EXPENSE_CATEGORIES[1],
    description: '',
    amount: 0,
    paidAmount: 0,
    date: todayDhaka(),
    dueDate: '',
    party: '',
    status: 'paid',
    accountType: 'cash',
  });

  const resetTxForm = () => {
    setEditingTxId(null);
    setCustomCategory('');
    setForm({
      id: makeId('FIN'),
      farmId,
      kind: 'expense',
      category: EXPENSE_CATEGORIES[1],
      description: '',
      amount: 0,
      paidAmount: 0,
      date: todayDhaka(),
      dueDate: '',
      party: '',
      status: 'paid',
      accountType: 'cash',
    });
  };

  const [budgetForm, setBudgetForm] = useState<BudgetItem>({
    id: makeId('BDG'),
    farmId,
    month: todayDhaka().slice(0, 7),
    category: EXPENSE_CATEGORIES[1],
    plannedAmount: 0,
  });

  const accountBalances = useMemo(() => {
    const acc = { cash: 0, bank: 0, mobile: 0 };
    for (const t of txs) {
      const bucket = t.accountType || 'cash';
      const paid = t.paidAmount ?? t.amount;
      if (t.kind === 'income') acc[bucket] += paid;
      else if (t.kind === 'expense') acc[bucket] -= paid;
    }
    return acc;
  }, [txs]);

  const monthlyChart = useMemo(() => {
    const map = new Map<string, { inc: number; exp: number }>();
    for (const t of txs) {
      if (t.kind !== 'income' && t.kind !== 'expense') continue;
      const m = t.date.slice(0, 7) || 'N/A';
      const cur = map.get(m) ?? { inc: 0, exp: 0 };
      if (t.kind === 'income') cur.inc += t.amount;
      else cur.exp += t.amount;
      map.set(m, cur);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, v]) => ({ label, primary: v.inc, secondary: v.exp }));
  }, [txs]);

  // Budget vs Actual comparison (pre-bucketed O(T + B))
  const budgetComparison = useMemo(() => {
    const expMap = new Map<string, number>();
    for (const t of txs) {
      if (t.kind !== 'expense') continue;
      const key = `${t.date.slice(0, 7)}|${t.category}`;
      expMap.set(key, (expMap.get(key) || 0) + t.amount);
    }
    return budgets.map((b) => ({
      ...b,
      actual: expMap.get(`${b.month}|${b.category}`) || 0,
    }));
  }, [budgets, txs]);

  // Animal-wise P&L (pre-bucketed O(T + A))
  const animalPnl = useMemo(() => {
    const totals = new Map<string, { inc: number; exp: number }>();
    for (const t of txs) {
      if (!t.linkedAnimalId) continue;
      const cur = totals.get(t.linkedAnimalId) ?? { inc: 0, exp: 0 };
      if (t.kind === 'income') cur.inc += t.amount;
      else if (t.kind === 'expense') cur.exp += t.amount;
      totals.set(t.linkedAnimalId, cur);
    }
    return animals.slice(0, 15).map((a) => {
      const linked = totals.get(a.id);
      const inc = (a.salePrice || 0) + (linked?.inc || 0);
      const exp = a.purchasePrice + (linked?.exp || 0);
      return { animal: a, inc, exp, net: inc - exp };
    });
  }, [animals, txs]);

  const visibleTxs = useMemo(
    () => txs.filter((t) => kindFilter === 'all' || t.kind === kindFilter),
    [txs, kindFilter],
  );

  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-lg font-bold">
        {bn ? 'হিসাব ও অর্থ ব্যবস্থাপনা (P&L, Cash Flow, ROI)' : 'Finance & Accounting'}
      </h2>

      {/* P&L / Assets / ROI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'মোট আয় / ব্যয়' : 'Total Income / Expense'}
          </div>
          <div className="font-bold text-sm mt-1">
            {formatBDT(summary.totalIncome)} / {formatBDT(summary.totalExpense)}
          </div>
        </div>
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'নিট লাভ-লোকসান (P&L)' : 'Net Profit / Loss'}
          </div>
          <div className="font-bold text-lg mt-1">{formatBDT(summary.netProfit)}</div>
        </div>
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'সম্পদ বনাম দায় (ঋণ)' : 'Assets vs Liabilities'}
          </div>
          <div className="font-bold text-sm mt-1">
            {formatBDT(summary.totalFarmAssets)} / {formatBDT(summary.totalLoansPending)}
          </div>
        </div>
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'ROI ও পাওনা' : 'ROI & Receivables'}
          </div>
          <div className="font-bold text-sm mt-1">
            {summary.roiPct.toFixed(1)}% | {formatBDT(summary.totalReceivablesPending)}
          </div>
        </div>
      </div>

      {/* Account Balance Cards (Cash / Bank / Mobile Banking) */}
      <div className="grid grid-cols-3 gap-3">
        {(
          [
            ['cash', bn ? 'নগদ (Cash)' : 'Cash Account', accountBalances.cash],
            ['bank', bn ? 'ব্যাংক (Bank)' : 'Bank Account', accountBalances.bank],
            ['mobile', bn ? 'মোবাইল ব্যাংকিং (bKash/Nagad)' : 'Mobile Banking', accountBalances.mobile],
          ] as const
        ).map(([k, lbl, val]) => (
          <div
            key={k}
            className="rounded-2xl border p-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div style={{ color: 'var(--m3-on-surface-variant)' }}>{lbl}</div>
            <div className="font-bold text-sm mt-0.5">{formatBDT(val)}</div>
          </div>
        ))}
      </div>

      {/* Add / Edit Transaction */}
      <div className="rounded-2xl border p-4 space-y-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
        <div className="flex items-center justify-between gap-2">
          <div className="font-semibold text-sm">
            {editingTxId
              ? bn
                ? 'লেনদেন সম্পাদনা (PIN সুরক্ষিত)'
                : 'Edit Transaction (PIN Protected)'
              : bn
                ? 'নতুন আয়, ব্যয়, ঋণ বা পাওনা যোগ'
                : 'New Finance Transaction'}
          </div>
          {editingTxId && (
            <button
              type="button"
              onClick={resetTxForm}
              className="px-2.5 py-1 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--m3-outline)' }}
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select
            value={form.kind}
            onChange={(e) => {
              const kind = e.target.value as FinanceTx['kind'];
              setForm({
                ...form,
                kind,
                category:
                  kind === 'income'
                    ? INCOME_CATEGORIES[0]
                    : kind === 'expense'
                      ? EXPENSE_CATEGORIES[1]
                      : kind === 'loan'
                        ? 'ঋণ'
                        : 'পাওনা',
              });
            }}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="income">{bn ? 'আয়' : 'Income'}</option>
            <option value="expense">{bn ? 'ব্যয়' : 'Expense'}</option>
            <option value="loan">{bn ? 'ঋণ (দায়)' : 'Loan (Liability)'}</option>
            <option value="receivable">{bn ? 'পাওনা (বকেয়া)' : 'Receivable'}</option>
          </select>
          <select
            value={
              [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES, 'ঋণ', 'পাওনা'].includes(
                form.category,
              )
                ? form.category
                : '__custom__'
            }
            onChange={(e) => {
              if (e.target.value === '__custom__') {
                setForm({ ...form, category: customCategory || '' });
              } else {
                setCustomCategory('');
                setForm({ ...form, category: e.target.value });
              }
            }}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            {(form.kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map(
              (c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ),
            )}
            <option value="ঋণ">ঋণ</option>
            <option value="পাওনা">পাওনা</option>
            <option value="__custom__">{bn ? '+ কাস্টম খাত' : '+ Custom Category'}</option>
          </select>
          {![...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES, 'ঋণ', 'পাওনা'].includes(
            form.category,
          ) && (
            <input
              type="text"
              value={form.category}
              onChange={(e) => {
                setCustomCategory(e.target.value);
                setForm({ ...form, category: e.target.value });
              }}
              placeholder={bn ? 'কাস্টম খাতের নাম লিখুন *' : 'Custom category *'}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
          )}
          <select
            value={form.accountType || 'cash'}
            onChange={(e) =>
              setForm({
                ...form,
                accountType: e.target.value as NonNullable<FinanceTx['accountType']>,
              })
            }
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="cash">{bn ? 'অ্যাকাউন্ট: নগদ (Cash)' : 'Account: Cash'}</option>
            <option value="bank">{bn ? 'অ্যাকাউন্ট: ব্যাংক' : 'Account: Bank'}</option>
            <option value="mobile">{bn ? 'অ্যাকাউন্ট: bKash/Nagad' : 'Account: Mobile'}</option>
          </select>
          <input
            type="text"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder={bn ? 'বিবরণ *' : 'Description *'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={form.amount}
            onChange={(e) => {
              const amt = Number(e.target.value) || 0;
              setForm({
                ...form,
                amount: amt,
                paidAmount: form.kind === 'income' || form.kind === 'expense' ? amt : form.paidAmount,
              });
            }}
            placeholder={bn ? 'মোট টাকা (৳) *' : 'Amount (৳) *'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={form.party}
            onChange={(e) => setForm({ ...form, party: e.target.value })}
            placeholder={bn ? 'পক্ষ / ব্যক্তি' : 'Party'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <select
            value={form.linkedAnimalId || ''}
            onChange={(e) =>
              setForm({ ...form, linkedAnimalId: e.target.value || undefined })
            }
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="">{bn ? 'পশুর সাথে যুক্ত (ঐচ্ছিক)' : 'Link Animal (opt)'}</option>
            {animals.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.id})
              </option>
            ))}
          </select>
          <input
            type="date"
            value={form.dueDate || ''}
            onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
            title={bn ? 'পরিশোধের শেষ তারিখ' : 'Due Date'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            if (form.amount <= 0) return;
            const paid =
              form.kind === 'loan' || form.kind === 'receivable'
                ? form.paidAmount
                : form.amount;
            onSaveTx(
              {
                ...form,
                id: editingTxId || makeId('FIN'),
                farmId,
                category: form.category.trim() || (form.kind === 'income' ? 'অন্যান্য আয়' : 'অন্যান্য খরচ'),
                paidAmount: paid,
                status: paid >= form.amount ? 'paid' : paid > 0 ? 'partial' : 'pending',
              },
              Boolean(editingTxId),
            );
            resetTxForm();
          }}
          className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
        >
          {editingTxId
            ? bn
              ? 'আপডেট সংরক্ষণ (PIN)'
              : 'Save Edit (PIN)'
            : bn
              ? 'লেনদেন সংরক্ষণ'
              : 'Save Transaction'}
        </button>
      </div>

      {/* Chart + Budget Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div className="font-semibold text-sm">
            {bn ? 'মাসিক আয়-ব্যয়ের গ্রাফ' : 'Monthly Cash Flow Chart'}
          </div>
          <DualBarChart
            data={monthlyChart}
            primaryLabel={bn ? 'আয় (৳)' : 'Income (৳)'}
            secondaryLabel={bn ? 'ব্যয় (৳)' : 'Expense (৳)'}
          />
        </div>

        <div className="rounded-2xl border p-4 space-y-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div className="font-semibold text-sm">
            {bn ? 'বাজেট পরিকল্পনা ও বাস্তব খরচের তুলনা' : 'Budget vs Actual Comparison'}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="month"
              value={budgetForm.month}
              onChange={(e) => setBudgetForm({ ...budgetForm, month: e.target.value })}
              className="rounded-xl border px-2 py-1.5"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <select
              value={budgetForm.category}
              onChange={(e) =>
                setBudgetForm({ ...budgetForm, category: e.target.value })
              }
              className="rounded-xl border px-2 py-1.5"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={budgetForm.plannedAmount}
              onChange={(e) =>
                setBudgetForm({
                  ...budgetForm,
                  plannedAmount: Number(e.target.value) || 0,
                })
              }
              placeholder={bn ? 'বাজেট (৳)' : 'Planned (৳)'}
              className="rounded-xl border px-2 py-1.5"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (budgetForm.plannedAmount <= 0) return;
              onSaveBudget({ ...budgetForm, id: makeId('BDG'), farmId });
              setBudgetForm({ ...budgetForm, id: makeId('BDG'), plannedAmount: 0 });
            }}
            className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            {bn ? 'বাজেট যোগ' : 'Set Budget'}
          </button>
          {budgetComparison.map((b) => (
            <div key={b.id} className="flex justify-between border-t pt-1.5" style={{ borderColor: 'var(--m3-outline)' }}>
              <span>{b.month} • {b.category}</span>
              <span>
                {bn ? 'পরিকল্পিত:' : 'Plan:'} {formatBDT(b.plannedAmount)} |{' '}
                <b style={{ color: b.actual > b.plannedAmount ? 'var(--m3-error)' : 'var(--m3-primary)' }}>
                  {bn ? 'বাস্তব:' : 'Actual:'} {formatBDT(b.actual)}
                </b>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Animal P&L */}
      {animalPnl.length > 0 && (
        <div className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div className="font-semibold text-sm">
            {bn ? 'পশুভিত্তিক লাভ-লোকসান' : 'Animal-wise Profit & Loss'}
          </div>
          {animalPnl.map((row) => (
            <div key={row.animal.id} className="flex justify-between border-b py-1" style={{ borderColor: 'var(--m3-outline)' }}>
              <span>{row.animal.name} ({row.animal.id})</span>
              <span>
                {bn ? 'আয়:' : 'In:'} {formatBDT(row.inc)} | {bn ? 'ব্যয়:' : 'Out:'}{' '}
                {formatBDT(row.exp)} | <b>{formatBDT(row.net)}</b>
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Filter Tabs + Transactions List */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', bn ? 'সব লেনদেন' : 'All'],
            ['income', bn ? 'আয়' : 'Income'],
            ['expense', bn ? 'ব্যয়' : 'Expense'],
            ['loan', bn ? 'ঋণ' : 'Loan'],
            ['receivable', bn ? 'পাওনা' : 'Receivable'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setKindFilter(k)}
            className="px-3 py-1 rounded-xl border font-medium cursor-pointer"
            style={{
              borderColor: 'var(--m3-outline)',
              backgroundColor:
                kindFilter === k ? 'var(--m3-primary)' : 'var(--m3-surface)',
              color: kindFilter === k ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
            }}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        {visibleTxs.slice(0, txLimit).map((t) => (
          <div
            key={t.id}
            className="rounded-xl border p-2.5 flex flex-wrap justify-between items-center gap-2"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div>
              <b>[{t.kind.toUpperCase()}]</b> {t.date} • {t.category} — {t.description}{' '}
              {t.party ? `(${t.party})` : ''}{' '}
              <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                [{t.accountType || 'cash'}]
              </span>{' '}
              {t.sourceModule && (
                <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                  [Synced: {t.sourceModule}]
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold">{formatBDT(t.amount)}</span>
              {(t.kind === 'loan' || t.kind === 'receivable') && t.status !== 'paid' && (
                <button
                  type="button"
                  onClick={() =>
                    onSaveTx(
                      { ...t, paidAmount: t.amount, status: 'paid' },
                      true,
                    )
                  }
                  className="px-2 py-0.5 rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                >
                  {bn ? 'পরিশোধ চিহ্নিত' : 'Mark Paid'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingTxId(t.id);
                  setForm({ ...t, accountType: t.accountType || 'cash' });
                }}
                className="font-semibold cursor-pointer"
                style={{ color: 'var(--m3-primary)' }}
              >
                {bn ? 'সম্পাদনা' : 'Edit'}
              </button>
              <button
                type="button"
                onClick={() => onDeleteTx(t)}
                className="font-semibold cursor-pointer"
                style={{ color: 'var(--m3-error)' }}
              >
                {bn ? 'মুছুন' : 'Delete'}
              </button>
            </div>
          </div>
        ))}
        {visibleTxs.length > txLimit && (
          <button
            type="button"
            onClick={() => setTxLimit((n) => n + 60)}
            className="w-full py-2 rounded-xl border font-semibold cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            {bn ? `আরও লেনদেন দেখুন (${visibleTxs.length - txLimit}টি বাকি)` : `Show More (${visibleTxs.length - txLimit} remaining)`}
          </button>
        )}
      </div>
    </div>
  );
}
