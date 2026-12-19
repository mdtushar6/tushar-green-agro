import { useState } from 'react';
import { formatBDT, todayDhaka } from '../data/farmCalculators';
import { makeId } from '../data/farmStore';
import type {
  FarmStateSnapshot,
  InventoryItem,
  StockMovement,
} from '../data/farmTypes';
import {
  BarcodeSvg,
  UniversalCodeScannerModal,
} from '../components/BarcodeSvg';

interface InventoryViewProps {
  state: FarmStateSnapshot;
  onSaveItem: (item: InventoryItem, isEdit: boolean) => void;
  onStockMove: (item: InventoryItem, direction: 'in' | 'out', qty: number, reason: string, cost: number) => void;
  onDeleteItem: (item: InventoryItem) => void;
}

const CATEGORY_LABELS: Record<InventoryItem['category'], { bn: string; en: string }> = {
  feed: { bn: 'খাদ্য', en: 'Feed' },
  medicine: { bn: 'ওষুধ', en: 'Medicine' },
  vaccine: { bn: 'টিকা', en: 'Vaccine' },
  medical_supply: { bn: 'চিকিৎসা সামগ্রী', en: 'Medical Supply' },
  agro_supply: { bn: 'কৃষি উপকরণ', en: 'Agro Supply' },
  equipment: { bn: 'যন্ত্রপাতি', en: 'Equipment' },
};

export function InventoryView({
  state,
  onSaveItem,
  onStockMove,
  onDeleteItem,
}: InventoryViewProps) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const items = state.inventory.filter((i) => i.farmId === farmId);
  const movements: StockMovement[] = state.stockMovements.filter(
    (m) => m.farmId === farmId,
  );

  const [search, setSearch] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [form, setForm] = useState<InventoryItem>({
    id: makeId('INV'),
    farmId,
    category: 'feed',
    name: '',
    barcode: makeId('BC'),
    quantity: 0,
    unit: 'kg',
    minAlertQty: 10,
    unitCost: 0,
    expiryDate: '',
    supplierName: '',
    supplierPhone: '',
    purchaseDate: todayDhaka(),
    serviceDate: '',
    repairHistory: '',
  });
  const [moveQty, setMoveQty] = useState<Record<string, number>>({});
  const [moveReason, setMoveReason] = useState<Record<string, string>>({});
  const [moveMode, setMoveMode] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);

  const STOCK_MODES: Array<{
    id: string;
    bn: string;
    en: string;
    dir: 'in' | 'out';
  }> = [
    { id: 'purchase', bn: 'ক্রয় / যোগ (+)', en: 'Purchase/In (+)', dir: 'in' },
    { id: 'feed_use', bn: 'খাদ্যে ব্যবহার (-)', en: 'Feed Use (-)', dir: 'out' },
    { id: 'treatment_use', bn: 'চিকিৎসায় ব্যবহার (-)', en: 'Treatment Use (-)', dir: 'out' },
    { id: 'damage', bn: 'নষ্ট / ক্ষতি (-)', en: 'Damage/Loss (-)', dir: 'out' },
    { id: 'expired_dispose', bn: 'মেয়াদোত্তীর্ণ বিনষ্ট (-)', en: 'Expired Dispose (-)', dir: 'out' },
    { id: 'adjust', bn: 'স্টক সমন্বয় (+)', en: 'Manual Adjust (+)', dir: 'in' },
    { id: 'return', bn: 'ফেরত (+)', en: 'Return (+)', dir: 'in' },
  ];

  const resetForm = () => {
    setEditingId(null);
    setForm({
      id: makeId('INV'),
      farmId,
      category: 'feed',
      name: '',
      barcode: makeId('BC'),
      quantity: 0,
      unit: 'kg',
      minAlertQty: 10,
      unitCost: 0,
      expiryDate: '',
      supplierName: '',
      supplierPhone: '',
      purchaseDate: todayDhaka(),
      serviceDate: '',
      repairHistory: '',
    });
  };

  const totalValue = items.reduce(
    (s, i) => s + Math.max(0, i.quantity) * Math.max(0, i.unitCost),
    0,
  );
  const today = todayDhaka();
  const filtered = items.filter((i) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      i.name.toLowerCase().includes(q) ||
      i.barcode.toLowerCase().includes(q) ||
      i.supplierName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">
          {bn ? 'ইনভেন্টরি, স্টোর ও যন্ত্রপাতি (Barcode)' : 'Inventory & Store Management'}
        </h2>
        <div className="font-semibold text-sm">
          {bn ? 'মোট স্টক মূল্য:' : 'Total Stock Value:'} {formatBDT(totalValue)}
        </div>
      </div>

      {/* Search & Barcode Scanner */}
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={bn ? 'নাম, বারকোড বা সরবরাহকারী খুঁজুন...' : 'Search item or barcode...'}
          className="flex-1 min-w-0 w-full sm:w-auto sm:min-w-[200px] rounded-xl border px-3 py-2"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        />
        <button
          type="button"
          onClick={() => setScannerOpen(true)}
          className="px-3.5 py-2 rounded-xl border font-medium cursor-pointer"
          style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
        >
          {bn ? 'Barcode স্ক্যান' : 'Scan Barcode'}
        </button>
      </div>

      {/* Add / Edit Inventory Item */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="font-semibold text-sm">
            {editingId
              ? bn
                ? 'স্টক / যন্ত্রপাতি সম্পাদনা (PIN সুরক্ষিত)'
                : 'Edit Stock / Equipment Item (PIN Protected)'
              : bn
                ? 'নতুন স্টক / যন্ত্রপাতি যোগ'
                : 'Add Stock / Equipment Item'}
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-2.5 py-1 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--m3-outline)' }}
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select
            value={form.category}
            onChange={(e) =>
              setForm({
                ...form,
                category: e.target.value as InventoryItem['category'],
              })
            }
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            {(Object.keys(CATEGORY_LABELS) as InventoryItem['category'][]).map(
              (cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat][state.language]}
                </option>
              ),
            )}
          </select>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder={bn ? 'পণ্যের নাম *' : 'Item Name *'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={form.barcode}
            readOnly={Boolean(editingId)}
            onChange={(e) => {
              if (!editingId) setForm({ ...form, barcode: e.target.value });
            }}
            title={
              editingId
                ? bn
                  ? 'স্থায়ী বারকোড — সম্পাদনায় পরিবর্তন হয় না'
                  : 'Permanent barcode — locked during edit'
                : 'Barcode'
            }
            placeholder="Barcode"
            className="rounded-xl border px-2.5 py-2 font-mono"
            style={{
              backgroundColor: 'var(--m3-background)',
              borderColor: 'var(--m3-outline)',
              opacity: editingId ? 0.72 : 1,
            }}
          />
          <input
            type="number"
            value={form.quantity}
            onChange={(e) =>
              setForm({ ...form, quantity: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'পরিমাণ' : 'Quantity'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={form.unit}
            onChange={(e) => setForm({ ...form, unit: e.target.value })}
            placeholder={bn ? 'একক (kg/pcs/ml)' : 'Unit'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={form.minAlertQty}
            onChange={(e) =>
              setForm({ ...form, minAlertQty: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'সর্বনিম্ন সতর্কতা সীমা' : 'Min Alert Qty'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={form.unitCost}
            onChange={(e) =>
              setForm({ ...form, unitCost: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'একক মূল্য (৳)' : 'Unit Cost (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="date"
            value={form.expiryDate}
            onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
            title={bn ? 'মেয়াদ উত্তীর্ণ তারিখ' : 'Expiry Date'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={form.supplierName}
            onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
            placeholder={bn ? 'সরবরাহকারী' : 'Supplier'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="date"
            value={form.serviceDate}
            onChange={(e) => setForm({ ...form, serviceDate: e.target.value })}
            title={bn ? 'যন্ত্রপাতি সার্ভিস তারিখ' : 'Service Date'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={form.repairHistory}
            onChange={(e) => setForm({ ...form, repairHistory: e.target.value })}
            placeholder={bn ? 'মেরামত / নোট' : 'Repair / Notes'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <button
            type="button"
            onClick={() => {
              if (!form.name.trim()) return;
              const existingItem = editingId
                ? items.find((it) => it.id === editingId)
                : undefined;
              onSaveItem(
                {
                  ...form,
                  id: existingItem ? existingItem.id : makeId('INV'),
                  barcode: existingItem?.barcode || form.barcode.trim() || makeId('BC'),
                  farmId,
                },
                Boolean(editingId),
              );
              resetForm();
            }}
            className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            {editingId
              ? bn
                ? 'আপডেট সংরক্ষণ (PIN)'
                : 'Save Edit (PIN)'
              : bn
                ? 'স্টকে যোগ করুন'
                : 'Add Item'}
          </button>
        </div>
      </div>

      {/* Item Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.map((item) => {
          const low = item.quantity <= item.minAlertQty;
          const expired = Boolean(item.expiryDate && item.expiryDate <= today);
          const selectedModeId = moveMode[item.id] || 'purchase';
          const selectedMode =
            STOCK_MODES.find((m) => m.id === selectedModeId) || STOCK_MODES[0];
          const isBlockedUse =
            expired &&
            (selectedMode.id === 'feed_use' || selectedMode.id === 'treatment_use');
          return (
            <div
              key={item.id}
              className="rounded-2xl border p-4 space-y-2"
              style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
            >
              <div className="flex justify-between items-start gap-2">
                <div>
                  <div className="text-sm font-bold">{item.name}</div>
                  <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {CATEGORY_LABELS[item.category][state.language]} •{' '}
                    {formatBDT(item.unitCost)}/{item.unit}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-base font-bold">
                    {item.quantity} {item.unit}
                  </div>
                  {low && (
                    <span className="font-semibold" style={{ color: 'var(--m3-error)' }}>
                      {bn ? 'স্টক কম!' : 'Low Stock!'}
                    </span>
                  )}
                  {expired && (
                    <div className="font-semibold" style={{ color: 'var(--m3-error)' }}>
                      {bn ? 'মেয়াদ শেষ!' : 'Expired!'}
                    </div>
                  )}
                </div>
              </div>

              <BarcodeSvg value={item.barcode} height={32} />

              <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                {item.supplierName && `${bn ? 'সরবরাহকারী:' : 'Supplier:'} ${item.supplierName} | `}
                {item.expiryDate && `${bn ? 'মেয়াদ:' : 'Exp:'} ${item.expiryDate} | `}
                {item.serviceDate && `${bn ? 'সার্ভিস:' : 'Service:'} ${item.serviceDate}`}
              </div>

              {expired && (
                <div
                  className="rounded-lg px-2 py-1 text-[11px] font-medium"
                  style={{ backgroundColor: '#fef2f2', color: '#b91c1c' }}
                >
                  {bn
                    ? 'সতর্কতা: মেয়াদ শেষ! খাদ্য/চিকিৎসায় ব্যবহার ব্লক করা হয়েছে — শুধুমাত্র "মেয়াদোত্তীর্ণ বিনষ্ট" মোড ব্যবহার করুন।'
                    : 'Expired item: Feed/Treatment use blocked — use "Expired Dispose".'}
                </div>
              )}

              {/* 7 Stock Operations + Edit/Delete */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <select
                  value={selectedModeId}
                  onChange={(e) =>
                    setMoveMode({ ...moveMode, [item.id]: e.target.value })
                  }
                  className="rounded-lg border px-2 py-1"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                >
                  {STOCK_MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {bn ? m.bn : m.en}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={moveQty[item.id] ?? 1}
                  onChange={(e) =>
                    setMoveQty({ ...moveQty, [item.id]: Number(e.target.value) || 0 })
                  }
                  className="w-16 rounded-lg border px-2 py-1"
                  style={{ borderColor: 'var(--m3-outline)' }}
                />
                <input
                  type="text"
                  value={moveReason[item.id] ?? ''}
                  onChange={(e) =>
                    setMoveReason({ ...moveReason, [item.id]: e.target.value })
                  }
                  placeholder={bn ? 'কারণ' : 'Reason'}
                  className="w-24 rounded-lg border px-2 py-1"
                  style={{ borderColor: 'var(--m3-outline)' }}
                />
                <button
                  type="button"
                  disabled={isBlockedUse}
                  onClick={() => {
                    const q = moveQty[item.id] ?? 1;
                    if (q <= 0 || isBlockedUse) return;
                    const modeLabel = bn ? selectedMode.bn : selectedMode.en;
                    const reasonText = moveReason[item.id]
                      ? `${modeLabel}: ${moveReason[item.id]}`
                      : modeLabel;
                    onStockMove(
                      item,
                      selectedMode.dir,
                      q,
                      reasonText,
                      selectedMode.id === 'purchase' ? q * item.unitCost : 0,
                    );
                  }}
                  className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer disabled:opacity-40"
                  style={{
                    backgroundColor:
                      selectedMode.dir === 'in'
                        ? 'var(--m3-primary-container)'
                        : '#fee2e2',
                    color:
                      selectedMode.dir === 'in'
                        ? 'var(--m3-on-primary-container)'
                        : '#991b1b',
                  }}
                >
                  {selectedMode.dir === 'in' ? '+ Apply' : '- Apply'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(item.id);
                    setForm(item);
                  }}
                  className="ml-auto font-semibold cursor-pointer"
                  style={{ color: 'var(--m3-primary)' }}
                >
                  {bn ? 'সম্পাদনা' : 'Edit'}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteItem(item)}
                  className="font-semibold cursor-pointer"
                  style={{ color: 'var(--m3-error)' }}
                >
                  {bn ? 'মুছুন' : 'Delete'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Stock Movement History */}
      {movements.length > 0 && (
        <div
          className="rounded-2xl border p-4 space-y-1.5"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="font-semibold text-sm">
            {bn ? 'স্টক পরিবর্তনের ইতিহাস' : 'Stock Movement History'}
          </div>
          {movements.slice(0, 20).map((m) => (
            <div key={m.id} className="flex justify-between border-b py-1" style={{ borderColor: 'var(--m3-outline)' }}>
              <span>
                {m.date} • {m.itemName} ({m.direction === 'in' ? '+' : '-'}
                {m.quantity}) — {m.reason}
              </span>
              <span>{m.totalCost > 0 ? formatBDT(m.totalCost) : '-'}</span>
            </div>
          ))}
        </div>
      )}

      <UniversalCodeScannerModal
        open={scannerOpen}
        title={bn ? 'স্টক Barcode স্ক্যান' : 'Scan Inventory Barcode'}
        onDetected={(code) => {
          setScannerOpen(false);
          setSearch(code.trim());
        }}
        onClose={() => setScannerOpen(false)}
      />
    </div>
  );
}
