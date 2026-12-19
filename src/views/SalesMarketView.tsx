import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Gavel,
  MessageCircle,
  Plus,
  ShoppingBag,
  Trash2,
  Users,
} from 'lucide-react';
import {
  calcAgeLabel,
  formatBDT,
  formatDateLocalized,
  getActiveWithdrawalWarnings,
  todayDhaka,
} from '../data/farmCalculators';
import { exportLinesToPdf, makeId } from '../data/farmStore';
import type {
  AuctionListing,
  CustomerProfile,
  FarmStateSnapshot,
  MarketPriceRecord,
  SaleRecord,
} from '../data/farmTypes';

interface SalesMarketViewProps {
  state: FarmStateSnapshot;
  onSaveSale: (sale: SaleRecord) => void;
  onSaveMarketPrice: (mp: MarketPriceRecord) => void;
  onToggleQurbani?: (animalId: string, ready: boolean) => void;
  onSaveCustomer?: (customer: CustomerProfile) => void;
  onDeleteCustomer?: (customer: CustomerProfile) => void;
  onSaveAuction?: (auction: AuctionListing) => void;
  onDeleteAuction?: (auction: AuctionListing) => void;
}

export function SalesMarketView({
  state,
  onSaveSale,
  onSaveMarketPrice,
  onToggleQurbani,
  onSaveCustomer,
  onDeleteCustomer,
  onSaveAuction,
  onDeleteAuction,
}: SalesMarketViewProps) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const activeFarm = state.farms.find((f) => f.id === farmId);
  const saleableAnimals = state.animals.filter(
    (a) => a.farmId === farmId && !a.archived && a.status !== 'sold' && a.status !== 'deceased',
  );
  const sales = state.sales.filter((s) => s.farmId === farmId);
  const prices = state.marketPrices.filter((m) => m.farmId === farmId);
  const customers = (state.customers || []).filter((c) => c.farmId === farmId);
  const auctions = (state.auctions || []).filter((a) => a.farmId === farmId);

  const [subTab, setSubTab] = useState<'sales' | 'customers' | 'auctions' | 'market' | 'qurbani'>('sales');
  const [confirmPendingSale, setConfirmPendingSale] = useState<SaleRecord | null>(null);
  const [confirmAuctionId, setConfirmAuctionId] = useState<string | null>(null);

  const [form, setForm] = useState<SaleRecord>({
    id: makeId('SAL'),
    farmId,
    itemType: 'animal',
    linkedId: '',
    title: '',
    buyerName: '',
    buyerPhone: '',
    sellerName: activeFarm?.ownerName || 'Tushar',
    date: todayDhaka(),
    price: 0,
    paidAmount: 0,
    notes: '',
  });

  const [custForm, setCustForm] = useState<CustomerProfile>({
    id: makeId('CUS'),
    farmId,
    name: '',
    phone: '',
    address: '',
    type: 'qurbani',
    notes: '',
  });
  const [custQuery, setCustQuery] = useState('');

  const [auctionForm, setAuctionForm] = useState({
    animalId: '',
    title: '',
    startDate: todayDhaka(),
    endDate: todayDhaka(),
    startingBid: 0,
    reservePrice: 0,
  });
  const [bidDraft, setBidDraft] = useState<Record<string, { name: string; phone: string; amount: string }>>({});

  const [mpForm, setMpForm] = useState<MarketPriceRecord>({
    id: makeId('MKT'),
    farmId,
    speciesName: 'ছাগল / Goat',
    marketName: '',
    date: todayDhaka(),
    pricePerUnit: 0,
    unit: 'কেজি লাইভ',
  });

  const [adAnimalId, setAdAnimalId] = useState('');
  const [notice, setNotice] = useState('');

  const buyerLedger = useMemo(() => {
    const map = new Map<string, { phone: string; total: number; paid: number }>();
    for (const s of sales) {
      if (!s.buyerName.trim()) continue;
      const cur = map.get(s.buyerName) ?? { phone: s.buyerPhone || '', total: 0, paid: 0 };
      if (s.buyerPhone && !cur.phone) cur.phone = s.buyerPhone;
      cur.total += s.price;
      cur.paid += s.paidAmount;
      map.set(s.buyerName, cur);
    }
    for (const d of state.dairyLogs.filter((x) => x.farmId === farmId)) {
      if (!d.buyerName.trim()) continue;
      const billed = d.soldLiters * d.pricePerLiter;
      const cur = map.get(d.buyerName) ?? { phone: '', total: 0, paid: 0 };
      cur.total += billed;
      cur.paid += d.paidAmount;
      map.set(d.buyerName, cur);
    }
    return Array.from(map.entries());
  }, [sales, state.dairyLogs, farmId]);

  const supplierLedger = useMemo(() => {
    const map = new Map<string, { phone: string; items: number; stockValue: number }>();
    for (const i of state.inventory.filter((x) => x.farmId === farmId)) {
      const name = i.supplierName.trim();
      if (!name) continue;
      const cur = map.get(name) ?? { phone: i.supplierPhone || '', items: 0, stockValue: 0 };
      if (i.supplierPhone && !cur.phone) cur.phone = i.supplierPhone;
      cur.items += 1;
      cur.stockValue += Math.max(0, i.quantity) * Math.max(0, i.unitCost);
      map.set(name, cur);
    }
    return Array.from(map.entries());
  }, [state.inventory, farmId]);

  const filteredCustomers = useMemo(() => {
    const q = custQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q),
    );
  }, [customers, custQuery]);

  const adAnimal = saleableAnimals.find((a) => a.id === adAnimalId);
  const adText = adAnimal
    ? [
        `${activeFarm?.name || 'Tushar Green Agro'} — ${bn ? 'বিক্রয়ের বিজ্ঞাপন' : 'Livestock For Sale'}`,
        `${bn ? 'নাম / আইডি' : 'Name / ID'}: ${adAnimal.name} (${adAnimal.id})`,
        `${bn ? 'জাত' : 'Breed'}: ${adAnimal.breed || adAnimal.speciesId} · ${bn ? 'লিঙ্গ' : 'Gender'}: ${adAnimal.gender}`,
        `${bn ? 'বর্তমান ওজন' : 'Weight'}: ${adAnimal.currentWeightKg} kg`,
        `${bn ? 'সম্ভাব্য মূল্য' : 'Asking Price'}: ${formatBDT(adAnimal.estimatedMarketValue || adAnimal.purchasePrice)}`,
        `${bn ? 'যোগাযোগ ও ঠিকানা' : 'Contact & Address'}: ${activeFarm?.phone || ''} ${activeFarm?.address || ''}`.trim(),
      ].join('\n')
    : '';

  const downloadAdPng = async () => {
    if (!adAnimal) return;
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 560;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#075E45';
    ctx.fillRect(0, 0, 900, 110);
    ctx.fillStyle = '#F5F8F7';
    ctx.fillRect(0, 110, 900, 450);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(activeFarm?.name || 'Tushar Green Agro', 36, 56);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#D1FAE5';
    ctx.fillText('Smart Livestock & Agro Management · Sale Card', 36, 88);

    const imgSrc = adAnimal.media.find((m) => m.type === 'image')?.dataUrl;
    if (imgSrc) {
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('img'));
          el.src = imgSrc;
        });
        ctx.drawImage(img, 36, 140, 320, 340);
      } catch {
        ctx.fillStyle = '#E2ECE5';
        ctx.fillRect(36, 140, 320, 340);
      }
    } else {
      ctx.fillStyle = '#E2ECE5';
      ctx.fillRect(36, 140, 320, 340);
      ctx.fillStyle = '#075E45';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(adAnimal.id, 115, 315);
    }

    const txX = 390;
    ctx.fillStyle = '#111C18';
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText(adAnimal.name, txX, 185);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#4A5D50';
    ctx.fillText(`ID: ${adAnimal.id}`, txX, 225);
    ctx.fillText(`Breed: ${adAnimal.breed || adAnimal.speciesId} · ${adAnimal.gender}`, txX, 265);
    ctx.fillText(`Weight: ${adAnimal.currentWeightKg} kg`, txX, 305);
    ctx.fillStyle = '#075E45';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(
      `Price: BDT ${(adAnimal.estimatedMarketValue || adAnimal.purchasePrice).toLocaleString()}`,
      txX,
      365,
    );
    ctx.fillStyle = '#4A5D50';
    ctx.font = '18px sans-serif';
    ctx.fillText(`${activeFarm?.phone || ''} ${activeFarm?.address || ''}`.trim(), txX, 420);

    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `sale-ad-${adAnimal.id}.png`;
    link.click();
    setNotice(bn ? 'বিক্রয় বিজ্ঞাপন PNG ডাউনলোড হয়েছে' : 'Sale Ad PNG downloaded');
  };

  const finalizeConfirmedSale = () => {
    if (!confirmPendingSale) return;
    onSaveSale(confirmPendingSale);
    if (confirmAuctionId && onSaveAuction) {
      const a = auctions.find((x) => x.id === confirmAuctionId);
      if (a) {
        onSaveAuction({ ...a, status: 'sold' });
      }
    }
    setConfirmPendingSale(null);
    setConfirmAuctionId(null);
    setForm({
      ...form,
      id: makeId('SAL'),
      linkedId: '',
      title: '',
      buyerName: '',
      buyerPhone: '',
      price: 0,
      paidAmount: 0,
    });
    setNotice(bn ? 'বিক্রি নিশ্চিত ও হিসাব হালনাগাদ হয়েছে' : 'Sale confirmed and recorded');
  };

  return (
    <div className="space-y-4 text-xs tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">
            {bn ? 'বিক্রি, ক্রেতা CRM, নিলাম ও বাজারদর' : 'Sales, Customer CRM, Auctions & Market'}
          </h2>
          <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn
              ? 'ইউনিকোড বাংলা PDF রসিদ · ক্রেতা প্রোফাইল ও বকেয়া · পশু নিলাম ও রিজার্ভ মূল্য · কোরবানি ক্যাটালগ'
              : 'Unicode Bengali PDF invoices · CRM · Auctions & reserve price · Qurbani catalogue'}
          </div>
        </div>
      </div>

      {notice && (
        <div
          className="rounded-xl border px-3 py-2 font-medium flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--m3-primary-container)',
            borderColor: 'var(--m3-primary)',
            color: 'var(--m3-on-primary-container)',
          }}
        >
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="font-bold cursor-pointer">
            ×
          </button>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-1.5 border-b pb-2" style={{ borderColor: 'var(--m3-outline)' }}>
        {(
          [
            { id: 'sales', bn: `বিক্রি ও রসিদ (${sales.length})`, en: `Sales & Invoices (${sales.length})`, icon: ShoppingBag },
            { id: 'customers', bn: `ক্রেতা CRM (${customers.length})`, en: `Customer CRM (${customers.length})`, icon: Users },
            { id: 'auctions', bn: `নিলাম ও বিড (${auctions.length})`, en: `Auctions & Bids (${auctions.length})`, icon: Gavel },
            { id: 'market', bn: 'বিজ্ঞাপন ও বাজারদর', en: 'Ads & Market Prices', icon: MessageCircle },
            { id: 'qurbani', bn: 'কোরবানি স্পেশাল', en: 'Qurbani Special', icon: CheckCircle2 },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className="px-3 py-1.5 rounded-xl font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--m3-primary)' : 'var(--m3-surface)',
                color: active ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
                border: `1px solid ${active ? 'var(--m3-primary)' : 'var(--m3-outline)'}`,
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              {bn ? t.bn : t.en}
            </button>
          );
        })}
      </div>

      {/* TAB 1: SALES & INVOICES */}
      {subTab === 'sales' && (
        <div className="space-y-4">
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-semibold text-sm">
              {bn ? 'নতুন বিক্রি ও ডিজিটাল রসিদ / PDF ইনভয়েস' : 'Record Sale & Invoice'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select
                value={form.itemType}
                onChange={(e) => setForm({ ...form, itemType: e.target.value as SaleRecord['itemType'] })}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="animal">{bn ? 'পশু' : 'Animal'}</option>
                <option value="poultry">{bn ? 'পোলট্রি ব্যাচ' : 'Poultry'}</option>
                <option value="milk">{bn ? 'দুধ' : 'Milk'}</option>
                <option value="egg">{bn ? 'ডিম' : 'Eggs'}</option>
                <option value="fodder">{bn ? 'ঘাস' : 'Fodder'}</option>
                <option value="other">{bn ? 'অন্যান্য' : 'Other'}</option>
              </select>

              {form.itemType === 'animal' ? (
                <select
                  value={form.linkedId}
                  onChange={(e) => {
                    const a = saleableAnimals.find((x) => x.id === e.target.value);
                    setForm({
                      ...form,
                      linkedId: e.target.value,
                      title: a ? `${a.name} (${a.id})` : form.title,
                      price: a?.estimatedMarketValue || form.price,
                      paidAmount: a?.estimatedMarketValue || form.paidAmount,
                    });
                  }}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                >
                  <option value="">{bn ? 'বিক্রয়যোগ্য পশু নির্বাচন' : 'Select Animal'}</option>
                  {saleableAnimals.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.id}) — {formatBDT(a.estimatedMarketValue)}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder={bn ? 'পণ্যের বিবরণ *' : 'Item Title *'}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
              )}

              {form.itemType === 'animal' &&
                form.linkedId &&
                (() => {
                  const selectedSaleWithdrawals = getActiveWithdrawalWarnings(
                    form.linkedId,
                    state.health,
                    state.vaccinations,
                  );
                  if (selectedSaleWithdrawals.length === 0) return null;
                  return (
                    <div
                      className="sm:col-span-4 rounded-xl border px-3 py-2 text-[11px] font-semibold flex items-center gap-2"
                      style={{
                        backgroundColor: 'var(--m3-error-container)',
                        borderColor: 'var(--m3-error)',
                        color: 'var(--m3-error)',
                      }}
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        {bn
                          ? `খাদ্য নিরাপত্তা সতর্কতা: এই পশুর ওষুধ/টিকার প্রত্যাহারকাল এখনো শেষ হয়নি (${selectedSaleWithdrawals
                              .map((w) => `${w.name}: নিরাপদ ${formatDateLocalized(w.safeAfterDate, state.language)}, বাকি ${w.daysRemaining} দিন`)
                              .join(', ')})।`
                          : `Food Safety Warning: Active withdrawal period (${selectedSaleWithdrawals
                              .map((w) => `${w.name}: Safe ${w.safeAfterDate}, ${w.daysRemaining}d left`)
                              .join(', ')}).`}
                      </span>
                    </div>
                  );
                })()}

              {customers.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    const c = customers.find((x) => x.id === e.target.value);
                    if (c) {
                      setForm({ ...form, buyerName: c.name, buyerPhone: c.phone });
                    }
                  }}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                >
                  <option value="">{bn ? 'ক্রেতা CRM থেকে নিন' : 'Pick from CRM'}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone})
                    </option>
                  ))}
                </select>
              )}

              <input
                type="text"
                value={form.buyerName}
                onChange={(e) => setForm({ ...form, buyerName: e.target.value })}
                placeholder={bn ? 'ক্রেতার নাম *' : 'Buyer Name *'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="text"
                value={form.buyerPhone}
                onChange={(e) => setForm({ ...form, buyerPhone: e.target.value })}
                placeholder={bn ? 'ক্রেতার ফোন' : 'Buyer Phone'}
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
                type="number"
                value={form.price}
                onChange={(e) => {
                  const p = Number(e.target.value) || 0;
                  setForm({ ...form, price: p, paidAmount: p });
                }}
                placeholder={bn ? 'বিক্রি মূল্য (৳) *' : 'Sale Price (৳) *'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={form.paidAmount}
                onChange={(e) => setForm({ ...form, paidAmount: Number(e.target.value) || 0 })}
                placeholder={bn ? 'পরিশোধিত টাকা (৳)' : 'Paid Amount (৳)'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <button
                type="button"
                onClick={() => {
                  if (!form.buyerName.trim() || form.price <= 0) return;
                  setConfirmAuctionId(null);
                  setConfirmPendingSale({ ...form, id: makeId('SAL'), farmId });
                }}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'বিক্রি সংরক্ষণ' : 'Review & Confirm Sale'}
              </button>
            </div>
          </div>

          {/* Buyer & Supplier Ledger */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div
              className="rounded-2xl border p-4 space-y-1.5"
              style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
            >
              <div className="font-semibold text-sm">
                {bn ? 'ক্রেতা খাতা ও বকেয়া (Buyer Ledger)' : 'Buyer Ledger (Sales & Dairy)'}
              </div>
              {buyerLedger.length === 0 ? (
                <p style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'এখনো কোনো ক্রেতার হিসাব নেই।' : 'No buyers recorded yet.'}
                </p>
              ) : (
                buyerLedger.map(([b, st]) => (
                  <div key={b} className="flex justify-between border-t pt-1" style={{ borderColor: 'var(--m3-outline)' }}>
                    <span>
                      <b>{b}</b> {st.phone ? `(${st.phone})` : ''}
                    </span>
                    <span>
                      {bn ? 'মোট:' : 'Billed:'} {formatBDT(st.total)} · {bn ? 'জমা:' : 'Paid:'} {formatBDT(st.paid)} ·{' '}
                      <b style={{ color: st.total - st.paid > 0 ? 'var(--m3-error)' : 'var(--m3-primary)' }}>
                        {bn ? 'বাকি:' : 'Due:'} {formatBDT(Math.max(0, st.total - st.paid))}
                      </b>
                    </span>
                  </div>
                ))
              )}
            </div>

            <div
              className="rounded-2xl border p-4 space-y-1.5"
              style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
            >
              <div className="font-semibold text-sm">
                {bn ? 'সরবরাহকারী খাতা (Supplier Ledger)' : 'Supplier Ledger (Inventory)'}
              </div>
              {supplierLedger.length === 0 ? (
                <p style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'ইনভেন্টরিতে সরবরাহকারী যোগ করলে এখানে দেখাবে।' : 'Add suppliers in Inventory to track here.'}
                </p>
              ) : (
                supplierLedger.map(([name, st]) => (
                  <div key={name} className="flex justify-between border-t pt-1" style={{ borderColor: 'var(--m3-outline)' }}>
                    <span>
                      <b>{name}</b> {st.phone ? `(${st.phone})` : ''}
                    </span>
                    <span>
                      {st.items} {bn ? 'আইটেম' : 'items'} · {formatBDT(st.stockValue)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-2">
            {sales.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border p-3 flex flex-wrap justify-between items-center gap-2"
                style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
              >
                <div>
                  <div className="font-semibold">
                    {s.title || s.itemType} → {s.buyerName} ({s.buyerPhone || '-'})
                  </div>
                  <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {formatDateLocalized(s.date, state.language)} · {bn ? 'মূল্য:' : 'Price:'} {formatBDT(s.price)} ·{' '}
                    {bn ? 'পরিশোধ:' : 'Paid:'} {formatBDT(s.paidAmount)} ·{' '}
                    {bn ? 'বাকি:' : 'Due:'} {formatBDT(Math.max(0, s.price - s.paidAmount))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    exportLinesToPdf(
                      `${activeFarm?.name || 'Tushar Green Agro'} — রসিদ / Invoice ${s.id}`,
                      [
                        `খামার / Farm: ${activeFarm?.name || 'Tushar Green Agro'}`,
                        `ইনভয়েস নং / Invoice: ${s.id}`,
                        `তারিখ / Date: ${formatDateLocalized(s.date, state.language)}`,
                        `বিক্রেতা / Seller: ${s.sellerName} (${activeFarm?.address || ''})`,
                        `ক্রেতা / Buyer: ${s.buyerName} (${s.buyerPhone || '-'})`,
                        `বিবরণ / Item: ${s.title || s.itemType} (${s.linkedId || '-'})`,
                        `মোট মূল্য / Total Price: BDT ${s.price}`,
                        `পরিশোধ / Paid Amount: BDT ${s.paidAmount}`,
                        `বাকি / Due Balance: BDT ${Math.max(0, s.price - s.paidAmount)}`,
                      ],
                      `invoice-${s.id}.pdf`,
                      activeFarm?.logoDataUrl,
                    )
                  }
                  className="px-3 py-1.5 rounded-xl border font-medium cursor-pointer"
                  style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                >
                  {bn ? 'বাংলা PDF ইনভয়েস' : 'PDF Invoice'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: CUSTOMER CRM */}
      {subTab === 'customers' && (
        <div className="space-y-4">
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-semibold text-sm">
              {bn ? 'ক্রেতা ও পাইকার CRM প্রোফাইল যোগ করুন' : 'Add Buyer / Customer CRM Profile'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={custForm.name}
                onChange={(e) => setCustForm({ ...custForm, name: e.target.value })}
                placeholder={bn ? 'ক্রেতার নাম *' : 'Customer Name *'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="text"
                value={custForm.phone}
                onChange={(e) => setCustForm({ ...custForm, phone: e.target.value })}
                placeholder={bn ? 'মোবাইল নম্বর (WhatsApp) *' : 'Phone (WhatsApp) *'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <select
                value={custForm.type}
                onChange={(e) => setCustForm({ ...custForm, type: e.target.value as CustomerProfile['type'] })}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="qurbani">{bn ? 'কোরবানি ক্রেতা' : 'Qurbani Buyer'}</option>
                <option value="wholesale">{bn ? 'পাইকার / বেপারী' : 'Wholesale / Trader'}</option>
                <option value="dairy_regular">{bn ? 'নিয়মিত দুধ ক্রেতা' : 'Regular Dairy'}</option>
                <option value="breeder">{bn ? 'খামারি / ব্রিডার' : 'Breeder'}</option>
                <option value="other">{bn ? 'অন্যান্য' : 'Other'}</option>
              </select>
              <input
                type="text"
                value={custForm.address}
                onChange={(e) => setCustForm({ ...custForm, address: e.target.value })}
                placeholder={bn ? 'ঠিকানা / এলাকা' : 'Address'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="text"
                value={custForm.notes}
                onChange={(e) => setCustForm({ ...custForm, notes: e.target.value })}
                placeholder={bn ? 'পছন্দ / নোট' : 'Preferences / Notes'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <button
                type="button"
                onClick={() => {
                  if (!custForm.name.trim() || !onSaveCustomer) return;
                  onSaveCustomer({ ...custForm, id: makeId('CUS'), farmId });
                  setCustForm({
                    id: makeId('CUS'),
                    farmId,
                    name: '',
                    phone: '',
                    address: '',
                    type: 'qurbani',
                    notes: '',
                  });
                  setNotice(bn ? 'ক্রেতা প্রোফাইল সংরক্ষিত হয়েছে।' : 'Customer profile saved.');
                }}
                className="px-4 py-2 rounded-xl font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                <Plus className="w-4 h-4" />
                {bn ? 'ক্রেতা সংরক্ষণ' : 'Save Customer'}
              </button>
            </div>
          </div>

          <input
            type="text"
            value={custQuery}
            onChange={(e) => setCustQuery(e.target.value)}
            placeholder={bn ? 'নাম, ফোন বা ঠিকানা দিয়ে খুঁজুন...' : 'Search customers by name, phone, address...'}
            className="w-full rounded-xl border px-3 py-2"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredCustomers.length === 0 ? (
              <div
                className="md:col-span-2 rounded-2xl border p-6 text-center"
                style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)', color: 'var(--m3-on-surface-variant)' }}
              >
                {bn ? 'এখনো কোনো CRM ক্রেতা যোগ করা হয়নি।' : 'No CRM customer profiles added yet.'}
              </div>
            ) : (
              filteredCustomers.map((c) => {
                const ledgerEntry = buyerLedger.find(([name]) => name.toLowerCase() === c.name.toLowerCase())?.[1];
                const cleanPhone = c.phone.replace(/[^\d+]/g, '');
                return (
                  <div
                    key={c.id}
                    className="rounded-2xl border p-3.5 space-y-2"
                    style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <div className="font-bold text-sm">{c.name}</div>
                        <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                          {c.phone} · {c.type} {c.address ? `· ${c.address}` : ''}
                        </div>
                      </div>
                      {onDeleteCustomer && (
                        <button
                          type="button"
                          onClick={() => onDeleteCustomer(c)}
                          className="p-1 cursor-pointer"
                          style={{ color: 'var(--m3-error)' }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {ledgerEntry && (
                      <div className="text-[11px]">
                        {bn ? 'মোট কেনা:' : 'Total:'} {formatBDT(ledgerEntry.total)} · {bn ? 'বকেয়া:' : 'Due:'}{' '}
                        <b style={{ color: ledgerEntry.total - ledgerEntry.paid > 0 ? 'var(--m3-error)' : 'var(--m3-primary)' }}>
                          {formatBDT(Math.max(0, ledgerEntry.total - ledgerEntry.paid))}
                        </b>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setForm({ ...form, buyerName: c.name, buyerPhone: c.phone });
                          setSubTab('sales');
                        }}
                        className="px-2.5 py-1 rounded-lg border font-semibold cursor-pointer"
                        style={{ borderColor: 'var(--m3-primary)', color: 'var(--m3-primary)' }}
                      >
                        {bn ? 'বিক্রি ফর্মে নিন' : 'Use in Sale'}
                      </button>
                      {cleanPhone && (
                        <a
                          href={`https://wa.me/${cleanPhone.startsWith('01') ? `88${cleanPhone}` : cleanPhone}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-lg font-semibold text-white bg-emerald-700"
                        >
                          WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: AUCTIONS & BIDS */}
      {subTab === 'auctions' && (
        <div className="space-y-4">
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-semibold text-sm">
              {bn ? 'নতুন নিলাম / বিড তালিকা শুরু করুন' : 'Create Animal Auction Listing'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={auctionForm.animalId}
                onChange={(e) => {
                  const a = saleableAnimals.find((x) => x.id === e.target.value);
                  setAuctionForm({
                    ...auctionForm,
                    animalId: e.target.value,
                    title: a ? `${a.name} (${a.id})` : '',
                    startingBid: a?.estimatedMarketValue ? Math.round(a.estimatedMarketValue * 0.85) : 0,
                    reservePrice: a?.estimatedMarketValue || 0,
                  });
                }}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="">{bn ? 'পশু নির্বাচন *' : 'Select Animal *'}</option>
                {saleableAnimals.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.id}) — {a.currentWeightKg} kg
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={auctionForm.title}
                onChange={(e) => setAuctionForm({ ...auctionForm, title: e.target.value })}
                placeholder={bn ? 'নিলামের শিরোনাম *' : 'Auction Title *'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={auctionForm.startingBid}
                onChange={(e) => setAuctionForm({ ...auctionForm, startingBid: Number(e.target.value) || 0 })}
                placeholder={bn ? 'শুরুর বিড (৳)' : 'Starting Bid (৳)'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={auctionForm.reservePrice}
                onChange={(e) => setAuctionForm({ ...auctionForm, reservePrice: Number(e.target.value) || 0 })}
                placeholder={bn ? 'ন্যূনতম রিজার্ভ মূল্য (৳)' : 'Reserve Price (৳)'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="date"
                value={auctionForm.endDate}
                onChange={(e) => setAuctionForm({ ...auctionForm, endDate: e.target.value })}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <button
                type="button"
                onClick={() => {
                  if (!auctionForm.animalId || !auctionForm.title.trim() || !onSaveAuction) return;
                  onSaveAuction({
                    id: makeId('AUC'),
                    farmId,
                    animalId: auctionForm.animalId,
                    title: auctionForm.title.trim(),
                    startDate: auctionForm.startDate,
                    endDate: auctionForm.endDate,
                    startingBid: auctionForm.startingBid,
                    reservePrice: auctionForm.reservePrice,
                    highestBid: auctionForm.startingBid,
                    highestBidderName: '',
                    highestBidderPhone: '',
                    status: 'open',
                    bids: [],
                  });
                  setAuctionForm({
                    animalId: '',
                    title: '',
                    startDate: todayDhaka(),
                    endDate: todayDhaka(),
                    startingBid: 0,
                    reservePrice: 0,
                  });
                  setNotice(bn ? 'নিলাম তালিকা তৈরি হয়েছে।' : 'Auction listing created.');
                }}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'নিলাম শুরু করুন' : 'Start Auction'}
              </button>
            </div>
          </div>

          {auctions.length === 0 ? (
            <div
              className="rounded-2xl border p-6 text-center"
              style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)', color: 'var(--m3-on-surface-variant)' }}
            >
              {bn ? 'কোনো সক্রিয় নিলাম তালিকা নেই।' : 'No auction listings yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {auctions.map((auc) => {
                const draft = bidDraft[auc.id] || { name: '', phone: '', amount: String(auc.highestBid + 500) };
                const reserveMet = auc.highestBidderName && auc.highestBid >= auc.reservePrice;
                return (
                  <div
                    key={auc.id}
                    className="rounded-2xl border p-4 space-y-2.5"
                    style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                  >
                    <div className="flex flex-wrap justify-between items-start gap-2">
                      <div>
                        <div className="font-bold text-sm">{auc.title}</div>
                        <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                          {bn ? 'শুরুর বিড:' : 'Start:'} {formatBDT(auc.startingBid)} ·{' '}
                          {bn ? 'রিজার্ভ:' : 'Reserve:'} {formatBDT(auc.reservePrice)} ·{' '}
                          {bn ? 'সর্বোচ্চ বিড:' : 'Highest:'} <b style={{ color: 'var(--m3-primary)' }}>{formatBDT(auc.highestBid)}</b>
                          {auc.highestBidderName ? ` (${auc.highestBidderName})` : ''} ·{' '}
                          <b style={{ color: reserveMet ? '#075E45' : '#b45309' }}>
                            {auc.status === 'sold'
                              ? bn
                                ? 'বিক্রিত'
                                : 'Sold'
                              : reserveMet
                                ? bn
                                  ? 'রিজার্ভ পূরণ হয়েছে'
                                  : 'Reserve Met'
                                : bn
                                  ? 'চলমান'
                                  : 'Open'}
                          </b>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {auc.status !== 'sold' && auc.highestBidderName && (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmAuctionId(auc.id);
                              setConfirmPendingSale({
                                id: makeId('SAL'),
                                farmId,
                                itemType: 'animal',
                                linkedId: auc.animalId,
                                title: auc.title,
                                buyerName: auc.highestBidderName,
                                buyerPhone: auc.highestBidderPhone,
                                sellerName: activeFarm?.ownerName || 'Tushar',
                                date: todayDhaka(),
                                price: auc.highestBid,
                                paidAmount: auc.highestBid,
                                notes: `Auction ${auc.id}`,
                              });
                            }}
                            className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
                            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                          >
                            {bn ? 'সর্বোচ্চ বিডে বিক্রি নিশ্চিত করুন' : 'Finalize Sale'}
                          </button>
                        )}
                        {onDeleteAuction && (
                          <button
                            type="button"
                            onClick={() => onDeleteAuction(auc)}
                            className="p-1.5 cursor-pointer"
                            style={{ color: 'var(--m3-error)' }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {auc.status !== 'sold' && onSaveAuction && (
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) =>
                            setBidDraft((p) => ({ ...p, [auc.id]: { ...draft, name: e.target.value } }))
                          }
                          placeholder={bn ? 'বিডারের নাম *' : 'Bidder Name *'}
                          className="rounded-lg border px-2 py-1.5"
                          style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                        />
                        <input
                          type="text"
                          value={draft.phone}
                          onChange={(e) =>
                            setBidDraft((p) => ({ ...p, [auc.id]: { ...draft, phone: e.target.value } }))
                          }
                          placeholder={bn ? 'ফোন' : 'Phone'}
                          className="rounded-lg border px-2 py-1.5"
                          style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                        />
                        <input
                          type="number"
                          value={draft.amount}
                          onChange={(e) =>
                            setBidDraft((p) => ({ ...p, [auc.id]: { ...draft, amount: e.target.value } }))
                          }
                          placeholder={bn ? 'বিড (৳) *' : 'Bid (৳) *'}
                          className="rounded-lg border px-2 py-1.5"
                          style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const amt = Number(draft.amount) || 0;
                            if (!draft.name.trim() || amt <= 0) return;
                            const isHigher = amt > auc.highestBid || !auc.highestBidderName;
                            const nextHighest = isHigher ? amt : auc.highestBid;
                            onSaveAuction({
                              ...auc,
                              highestBid: nextHighest,
                              highestBidderName: isHigher ? draft.name.trim() : auc.highestBidderName,
                              highestBidderPhone: isHigher ? draft.phone.trim() : auc.highestBidderPhone,
                              status: nextHighest >= auc.reservePrice ? 'reserved_met' : 'open',
                              bids: [
                                {
                                  id: makeId('BID'),
                                  bidderName: draft.name.trim(),
                                  bidderPhone: draft.phone.trim(),
                                  amount: amt,
                                  timestamp: todayDhaka(),
                                },
                                ...auc.bids,
                              ],
                            });
                            setBidDraft((p) => ({ ...p, [auc.id]: { name: '', phone: '', amount: '' } }));
                          }}
                          className="px-3 py-1.5 rounded-lg font-semibold border cursor-pointer"
                          style={{ borderColor: 'var(--m3-primary)', color: 'var(--m3-primary)' }}
                        >
                          {bn ? '+ বিড যোগ করুন' : '+ Place Bid'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SALE AD GENERATOR & MARKET PRICES */}
      {subTab === 'market' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div
            className="rounded-2xl border p-4 space-y-2"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-semibold text-sm">
              {bn ? 'পশুর ছবি দিয়ে বিক্রির বিজ্ঞাপন ও শেয়ার' : 'Sale Ad Generator'}
            </div>
            <select
              value={adAnimalId}
              onChange={(e) => setAdAnimalId(e.target.value)}
              className="w-full rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            >
              <option value="">{bn ? 'বিজ্ঞাপনের জন্য পশু নির্বাচন' : 'Select Animal for Ad'}</option>
              {saleableAnimals.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.id})
                </option>
              ))}
            </select>
            {adAnimal && (
              <div className="space-y-2">
                {adAnimal.media.find((m) => m.type === 'image') && (
                  <img
                    src={adAnimal.media.find((m) => m.type === 'image')?.dataUrl}
                    alt={adAnimal.name}
                    className="h-32 rounded-xl object-cover border"
                  />
                )}
                <pre
                  className="rounded-xl border p-2.5 whitespace-pre-wrap text-[11px]"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                >
                  {adText}
                </pre>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(adText)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-xl font-semibold text-white bg-emerald-700"
                  >
                    WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => void downloadAdPng()}
                    className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                  >
                    {bn ? 'PNG কার্ড' : 'PNG Card'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportLinesToPdf(
                        `${activeFarm?.name || 'Tushar Green Agro'} - Sale Ad`,
                        adText.split('\n'),
                        `sale-ad-${adAnimal.id}.pdf`,
                        activeFarm?.logoDataUrl,
                      )
                    }
                    className="px-3 py-1.5 rounded-xl border cursor-pointer"
                    style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                  >
                    {bn ? 'PDF কার্ড' : 'PDF Card'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(adText);
                      setNotice(bn ? 'বিজ্ঞাপন কপি হয়েছে' : 'Ad copied');
                    }}
                    className="px-3 py-1.5 rounded-xl border cursor-pointer"
                    style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                  >
                    {bn ? 'কপি' : 'Copy'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-semibold text-sm">
              {bn ? 'বাজারদরের রেকর্ড ও তুলনা' : 'Market Price Tracker'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={mpForm.speciesName}
                onChange={(e) => setMpForm({ ...mpForm, speciesName: e.target.value })}
                placeholder={bn ? 'প্রজাতি/পণ্য' : 'Species/Product'}
                className="rounded-xl border px-2 py-1.5"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="text"
                value={mpForm.marketName}
                onChange={(e) => setMpForm({ ...mpForm, marketName: e.target.value })}
                placeholder={bn ? 'বাজারের নাম *' : 'Market Name *'}
                className="rounded-xl border px-2 py-1.5"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={mpForm.pricePerUnit}
                onChange={(e) => setMpForm({ ...mpForm, pricePerUnit: Number(e.target.value) || 0 })}
                placeholder={bn ? 'দর (৳)' : 'Price (৳)'}
                className="rounded-xl border px-2 py-1.5"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="text"
                value={mpForm.unit}
                onChange={(e) => setMpForm({ ...mpForm, unit: e.target.value })}
                placeholder={bn ? 'একক (কেজি/পিস)' : 'Unit'}
                className="rounded-xl border px-2 py-1.5"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (!mpForm.marketName.trim()) return;
                onSaveMarketPrice({ ...mpForm, id: makeId('MKT'), farmId });
                setMpForm({ ...mpForm, id: makeId('MKT'), marketName: '', pricePerUnit: 0 });
              }}
              className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
            >
              {bn ? 'বাজারদর যোগ' : 'Add Price'}
            </button>
            <div className="space-y-1">
              {prices.map((p) => (
                <div key={p.id} className="flex justify-between border-t pt-1" style={{ borderColor: 'var(--m3-outline)' }}>
                  <span>
                    {formatDateLocalized(p.date, state.language)} · {p.speciesName} ({p.marketName})
                  </span>
                  <b>
                    {formatBDT(p.pricePerUnit)} / {p.unit}
                  </b>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: QURBANI SPECIAL */}
      {subTab === 'qurbani' && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-semibold text-sm">
                {bn ? 'কোরবানি স্পেশাল ও প্রি-বুকিং তালিকা' : 'Qurbani Livestock Catalogue & Bookings'}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn
                  ? 'কোরবানির জন্য প্রস্তুত পশু ট্যাগ করুন এবং প্রি-বুকিং মূল্য হিসাব করুন।'
                  : 'Tag Qurbani-ready animals and track valuations.'}
              </div>
            </div>
            <span className="font-bold" style={{ color: 'var(--m3-primary)' }}>
              {bn ? 'প্রস্তুত পশু:' : 'Ready:'} {saleableAnimals.filter((a) => a.isQurbaniReady).length}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-96 overflow-y-auto scroll-touch">
            {saleableAnimals
              .filter((a) => ['cattle', 'buffalo', 'goat', 'sheep'].includes(a.speciesId))
              .map((a) => {
                const liveVal = a.estimatedMarketValue || Math.round((a.currentWeightKg || 0) * 650);
                return (
                  <div
                    key={a.id}
                    className="rounded-xl border p-2.5 flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--m3-background)',
                      borderColor: a.isQurbaniReady ? 'var(--m3-primary)' : 'var(--m3-outline)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="font-bold truncate">
                        {a.name} ({a.id})
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {a.breed || a.speciesId} · {a.currentWeightKg} kg · {calcAgeLabel(a.dob, state.language)} ·{' '}
                        {formatBDT(liveVal)}
                      </div>
                    </div>
                    {onToggleQurbani && (
                      <button
                        type="button"
                        onClick={() => onToggleQurbani(a.id, !a.isQurbaniReady)}
                        className="px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer shrink-0"
                        style={{
                          backgroundColor: a.isQurbaniReady ? 'var(--m3-primary)' : 'transparent',
                          color: a.isQurbaniReady ? 'var(--m3-on-primary)' : 'var(--m3-primary)',
                          borderColor: 'var(--m3-primary)',
                        }}
                      >
                        {a.isQurbaniReady
                          ? bn
                            ? 'কোরবানি প্রস্তুত ✓'
                            : 'Qurbani Ready ✓'
                          : bn
                            ? '+ কোরবানি ট্যাগ'
                            : '+ Tag Qurbani'}
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Explicit Sale Confirmation Modal */}
      {confirmPendingSale && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div
            className="w-full max-w-md rounded-2xl border p-5 space-y-3 shadow-xl"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-bold text-base">
              {bn ? 'বিক্রি ও স্থিতাবস্থা পরিবর্তনের চূড়ান্ত নিশ্চিতকরণ' : 'Confirm Final Sale Transaction'}
            </div>
            <div className="space-y-1 text-xs" style={{ color: 'var(--m3-on-surface-variant)' }}>
              <div>
                <b>{bn ? 'পণ্য / পশু:' : 'Item:'}</b> {confirmPendingSale.title || confirmPendingSale.itemType}
              </div>
              <div>
                <b>{bn ? 'ক্রেতা:' : 'Buyer:'}</b> {confirmPendingSale.buyerName} ({confirmPendingSale.buyerPhone || '-'})
              </div>
              <div>
                <b>{bn ? 'মোট মূল্য:' : 'Sale Price:'}</b> {formatBDT(confirmPendingSale.price)} ·{' '}
                <b>{bn ? 'পরিশোধ:' : 'Paid:'}</b> {formatBDT(confirmPendingSale.paidAmount)} ·{' '}
                <b>{bn ? 'বাকি:' : 'Due:'}</b>{' '}
                {formatBDT(Math.max(0, confirmPendingSale.price - confirmPendingSale.paidAmount))}
              </div>
            </div>
            {confirmPendingSale.itemType === 'animal' && (
              <div
                className="rounded-xl border p-2.5 text-[11px]"
                style={{
                  backgroundColor: 'rgba(217, 119, 6, 0.08)',
                  borderColor: '#d97706',
                  color: '#92400e',
                }}
              >
                {bn
                  ? 'নিশ্চিত করলে এই পশুটির স্ট্যাটাস "বিক্রিত (Sold)" হিসেবে চিহ্নিত হবে এবং স্থায়ী আয়/বকেয়া লেজারে যুক্ত হবে।'
                  : 'Confirming marks this animal as "Sold" and posts the sale to the finance & buyer ledger.'}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmPendingSale(null);
                  setConfirmAuctionId(null);
                }}
                className="px-4 py-2 rounded-xl border font-semibold cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={finalizeConfirmedSale}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'হ্যাঁ, বিক্রি নিশ্চিত করুন' : 'Confirm Sale'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
