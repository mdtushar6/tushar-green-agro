import { useMemo, useState } from 'react';
import {
  calcDairySummary,
  calcEggSummary,
  calcFinanceSummary,
  formatBDT,
  todayDhaka,
} from '../data/farmCalculators';
import {
  exportJsonFile,
  exportLinesToPdf,
  exportRowsToCsv,
  exportWorkbookXlsx,
} from '../data/farmStore';
import type { FarmStateSnapshot } from '../data/farmTypes';
import { DualBarChart } from '../components/Charts';
import { QrCodeImage } from '../components/BarcodeSvg';
import { TgaProgressIndicator } from '../components/TgaBrandSystem';

type ReportKind =
  | 'complete'
  | 'animal'
  | 'health'
  | 'vaccination'
  | 'deworming'
  | 'quarantine'
  | 'biosecurity'
  | 'breeding'
  | 'growth'
  | 'feed'
  | 'fodder'
  | 'poultry'
  | 'egg'
  | 'dairy'
  | 'finance'
  | 'profit_loss'
  | 'sales'
  | 'inventory'
  | 'worker';

export function ReportsView({ state }: { state: FarmStateSnapshot }) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const activeFarm = state.farms.find((f) => f.id === farmId);

  const [kind, setKind] = useState<ReportKind>('complete');
  const [period, setPeriod] = useState<'all' | 'daily' | 'monthly' | 'annual' | 'custom'>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedAnimalId, setSelectedAnimalId] = useState('');
  const [previewMode, setPreviewMode] = useState<'table' | 'json'>('table');
  const [exportBusy, setExportBusy] = useState(false);

  const today = todayDhaka();
  const inRange = (date: string | undefined): boolean => {
    if (!date || period === 'all') return true;
    if (period === 'daily') return date === today;
    if (period === 'monthly') return date.startsWith(today.slice(0, 7));
    if (period === 'annual') return date.startsWith(today.slice(0, 4));
    if (fromDate && date < fromDate) return false;
    if (toDate && date > toDate) return false;
    return true;
  };

  const farmAnimals = state.animals.filter((a) => a.farmId === farmId);
  const farmHealth = state.health.filter((h) => h.farmId === farmId && inRange(h.startDate));
  const farmVaccinations = state.vaccinations.filter((v) => v.farmId === farmId && inRange(v.date));
  const farmDeworming = state.deworming.filter((d) => d.farmId === farmId && inRange(d.date));
  const farmQuarantine = state.health.filter(
    (h) => h.farmId === farmId && h.quarantine && inRange(h.startDate),
  );
  const farmBiosecurity = (state.biosecurityLogs || []).filter(
    (b) => b.farmId === farmId && inRange(b.date),
  );
  const farmBreeding = state.breeding.filter((b) => b.farmId === farmId && inRange(b.breedingDate));
  const farmWeights = state.weights.filter((w) => w.farmId === farmId && inRange(w.date));
  const farmFeed = state.feedLogs.filter((f) => f.farmId === farmId && inRange(f.date));
  const farmFodder = state.fodderOperations.filter((o) => o.farmId === farmId && inRange(o.date));
  const farmPoultry = state.poultryBatches.filter((p) => p.farmId === farmId && inRange(p.startDate));
  const farmEggs = state.eggLogs.filter((e) => e.farmId === farmId && inRange(e.date));
  const farmDairy = state.dairyLogs.filter((d) => d.farmId === farmId && inRange(d.date));
  const farmFinance = state.finance.filter((f) => f.farmId === farmId && inRange(f.date));
  const farmSales = state.sales.filter((s) => s.farmId === farmId && inRange(s.date));
  const farmInventory = state.inventory.filter((i) => i.farmId === farmId);
  const farmWorkers = state.workers.filter((w) => w.farmId === farmId);

  const finSum = useMemo(
    () => calcFinanceSummary(farmFinance, farmAnimals, farmInventory),
    [farmFinance, farmAnimals, farmInventory],
  );
  const eggSum = useMemo(() => calcEggSummary(farmEggs), [farmEggs]);
  const dairySum = useMemo(() => calcDairySummary(farmDairy), [farmDairy]);

  const activeRows = useMemo((): Array<Record<string, unknown>> => {
    switch (kind) {
      case 'animal':
        return (
          selectedAnimalId
            ? farmAnimals.filter((a) => a.id === selectedAnimalId)
            : farmAnimals
        ) as unknown as Array<Record<string, unknown>>;
      case 'health':
        return farmHealth as unknown as Array<Record<string, unknown>>;
      case 'vaccination':
        return farmVaccinations as unknown as Array<Record<string, unknown>>;
      case 'deworming':
        return farmDeworming as unknown as Array<Record<string, unknown>>;
      case 'quarantine':
        return farmQuarantine as unknown as Array<Record<string, unknown>>;
      case 'biosecurity':
        return farmBiosecurity as unknown as Array<Record<string, unknown>>;
      case 'breeding':
        return farmBreeding as unknown as Array<Record<string, unknown>>;
      case 'growth':
        return farmWeights as unknown as Array<Record<string, unknown>>;
      case 'feed':
        return farmFeed as unknown as Array<Record<string, unknown>>;
      case 'fodder':
        return farmFodder as unknown as Array<Record<string, unknown>>;
      case 'poultry':
        return farmPoultry as unknown as Array<Record<string, unknown>>;
      case 'egg':
        return farmEggs as unknown as Array<Record<string, unknown>>;
      case 'dairy':
        return farmDairy as unknown as Array<Record<string, unknown>>;
      case 'finance':
        return farmFinance as unknown as Array<Record<string, unknown>>;
      case 'profit_loss':
        return [
          {
            totalIncomeBDT: finSum.totalIncome,
            totalExpenseBDT: finSum.totalExpense,
            netProfitBDT: finSum.netProfit,
            roiPct: Number(finSum.roiPct.toFixed(2)),
            animalAssetsBDT: finSum.animalAssetValue,
            inventoryAssetsBDT: finSum.inventoryAssetValue,
            loansPendingBDT: finSum.totalLoansPending,
            receivablesPendingBDT: finSum.totalReceivablesPending,
          },
        ];
      case 'sales':
        return farmSales as unknown as Array<Record<string, unknown>>;
      case 'inventory':
        return farmInventory as unknown as Array<Record<string, unknown>>;
      case 'worker':
        return farmWorkers as unknown as Array<Record<string, unknown>>;
      case 'complete':
      default:
        return [
          {
            farm: activeFarm?.name,
            animals: farmAnimals.length,
            poultryBatches: farmPoultry.length,
            totalIncomeBDT: finSum.totalIncome,
            totalExpenseBDT: finSum.totalExpense,
            netProfitBDT: finSum.netProfit,
            totalMilkLiters: dairySum.totalLiters,
            goodEggs: eggSum.totalGood,
            inventoryValueBDT: finSum.inventoryAssetValue,
          },
        ];
    }
  }, [
    kind,
    selectedAnimalId,
    farmAnimals,
    farmHealth,
    farmVaccinations,
    farmDeworming,
    farmQuarantine,
    farmBiosecurity,
    farmBreeding,
    farmWeights,
    farmFeed,
    farmFodder,
    farmPoultry,
    farmEggs,
    farmDairy,
    farmFinance,
    farmSales,
    farmInventory,
    farmWorkers,
    activeFarm,
    finSum,
    dairySum,
    eggSum,
  ]);

  const chartData = useMemo(() => {
    const map = new Map<string, { inc: number; exp: number }>();
    for (const f of farmFinance) {
      if (f.kind !== 'income' && f.kind !== 'expense') continue;
      const k = f.date.slice(0, 7);
      const cur = map.get(k) ?? { inc: 0, exp: 0 };
      if (f.kind === 'income') cur.inc += f.amount;
      else cur.exp += f.amount;
      map.set(k, cur);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, v]) => ({ label, primary: v.inc, secondary: v.exp }));
  }, [farmFinance]);

  const cardAnimal = farmAnimals.find((a) => a.id === selectedAnimalId);
  const tableColumns = useMemo(() => {
    const first = activeRows[0];
    if (!first) return [];
    return Object.keys(first).slice(0, 8);
  }, [activeRows]);

  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-lg font-bold">
        {bn ? 'রিপোর্ট ও ডকুমেন্টস (PDF, Excel, CSV, JSON, Print)' : 'Reports & Analytics'}
      </h2>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as ReportKind)}
          className="rounded-xl border px-2.5 py-2"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <option value="complete">1. Complete Farm Report</option>
          <option value="animal">2. Individual Animal Report</option>
          <option value="health">3. Health Report</option>
          <option value="vaccination">4. Vaccination Report</option>
          <option value="deworming">5. Deworming Report</option>
          <option value="quarantine">6. Quarantine Report</option>
          <option value="biosecurity">7. Biosecurity Log Report</option>
          <option value="breeding">8. Breeding Report</option>
          <option value="growth">9. Growth Report</option>
          <option value="feed">10. Feed Report</option>
          <option value="fodder">11. Fodder Production Report</option>
          <option value="poultry">12. Poultry Report</option>
          <option value="egg">13. Egg Production Report</option>
          <option value="dairy">14. Dairy Report</option>
          <option value="finance">15. Finance Ledger Report</option>
          <option value="profit_loss">16. Profit & Loss + ROI Report</option>
          <option value="sales">17. Sales Report</option>
          <option value="inventory">18. Inventory Report</option>
          <option value="worker">19. Worker Report</option>
        </select>

        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value as typeof period)}
          className="rounded-xl border px-2.5 py-2"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <option value="all">{bn ? 'সব সময়' : 'All Time'}</option>
          <option value="daily">{bn ? 'দৈনিক (আজ)' : 'Daily (Today)'}</option>
          <option value="monthly">{bn ? 'মাসিক' : 'Monthly'}</option>
          <option value="annual">{bn ? 'বার্ষিক' : 'Annual'}</option>
          <option value="custom">{bn ? 'কাস্টম তারিখ' : 'Custom Range'}</option>
        </select>

        {period === 'custom' && (
          <>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
            />
          </>
        )}

        {kind === 'animal' && (
          <select
            value={selectedAnimalId}
            onChange={(e) => setSelectedAnimalId(e.target.value)}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="">{bn ? 'সব পশু / একটি নির্বাচন' : 'All / Select One'}</option>
            {farmAnimals.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.id})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Export & Share Buttons */}
      <div className="space-y-2">
        {exportBusy && (
          <TgaProgressIndicator
            variant="bar"
            label={bn ? 'রিপোর্ট ফাইল তৈরি হচ্ছে...' : 'Generating report...'}
          />
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={exportBusy}
            onClick={() => {
              setExportBusy(true);
              void exportLinesToPdf(
                `${activeFarm?.name || 'Tushar Green Agro'} — ${kind.toUpperCase()} Report`,
                activeRows.map((r) => JSON.stringify(r)),
                `tushar-agro-${kind}-report.pdf`,
                activeFarm?.logoDataUrl,
              ).finally(() => setExportBusy(false));
            }}
            className="px-3.5 py-2 rounded-xl font-semibold cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            PDF Export
          </button>
          <button
            type="button"
            disabled={exportBusy}
            onClick={() => {
              setExportBusy(true);
              void exportWorkbookXlsx(
                kind === 'complete'
                  ? [
                      { name: 'Summary', rows: activeRows },
                      { name: 'Animals', rows: farmAnimals as unknown as Array<Record<string, unknown>> },
                      { name: 'Finance', rows: farmFinance as unknown as Array<Record<string, unknown>> },
                      { name: 'Health', rows: farmHealth as unknown as Array<Record<string, unknown>> },
                      { name: 'Inventory', rows: farmInventory as unknown as Array<Record<string, unknown>> },
                    ]
                  : [{ name: kind, rows: activeRows }],
                `tushar-agro-${kind}-report.xlsx`,
              ).finally(() => setExportBusy(false));
            }}
            className="px-3.5 py-2 rounded-xl border font-medium cursor-pointer disabled:opacity-60"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            Excel XLSX Export
          </button>
        <button
          type="button"
          onClick={() =>
            exportRowsToCsv(activeRows, `tushar-agro-${kind}-report.csv`)
          }
          className="px-3.5 py-2 rounded-xl border font-medium cursor-pointer"
          style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
        >
          CSV Export
        </button>
        <button
          type="button"
          onClick={() =>
            exportJsonFile(activeRows, `tushar-agro-${kind}-report.json`)
          }
          className="px-3.5 py-2 rounded-xl border font-medium cursor-pointer"
          style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
        >
          JSON Export
        </button>
        <button
          type="button"
          onClick={() => {
            setPreviewMode('table');
            window.print();
          }}
          className="px-3.5 py-2 rounded-xl border font-medium cursor-pointer"
          style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
        >
          {bn ? 'প্রিন্ট / বাংলা PDF প্রিভিউ' : 'Print / Bengali PDF'}
        </button>
        <button
          type="button"
          onClick={() => setPreviewMode((m) => (m === 'table' ? 'json' : 'table'))}
          className="px-3.5 py-2 rounded-xl border font-medium cursor-pointer"
          style={{ borderColor: 'var(--m3-outline)' }}
        >
          {previewMode === 'table' ? 'JSON View' : 'Table View'}
        </button>
        <button
          type="button"
          onClick={async () => {
            const text = `${activeFarm?.name} (${kind})\n${JSON.stringify(activeRows.slice(0, 5), null, 2)}`;
            if (navigator.share) {
              try {
                await navigator.share({ text });
                return;
              } catch {
                // fallback
              }
            }
            await navigator.clipboard.writeText(text);
          }}
          className="px-3.5 py-2 rounded-xl border font-medium cursor-pointer"
          style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
        >
          {bn ? 'শেয়ার' : 'Share'}
        </button>
        </div>
      </div>

      {/* Printable Farm Header & Chart */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="flex items-center gap-3">
          {activeFarm?.logoDataUrl && (
            <img
              src={activeFarm.logoDataUrl}
              alt={activeFarm.name}
              className="w-12 h-12 rounded-xl object-cover border"
            />
          )}
          <div>
            <div className="text-base font-bold">{activeFarm?.name}</div>
            <div style={{ color: 'var(--m3-on-surface-variant)' }}>
              {activeFarm?.address} • {bn ? 'রিপোর্ট:' : 'Report:'} {kind.toUpperCase()} ({activeRows.length} rows)
            </div>
          </div>
        </div>

        <DualBarChart
          data={chartData}
          primaryLabel={bn ? 'আয় (৳)' : 'Income (৳)'}
          secondaryLabel={bn ? 'ব্যয় (৳)' : 'Expense (৳)'}
        />

        {cardAnimal && (
          <div className="border-t pt-3 flex items-center gap-4" style={{ borderColor: 'var(--m3-outline)' }}>
            <QrCodeImage value={cardAnimal.id} size={96} />
            <div>
              <div className="font-bold text-sm">
                QR Animal Card — {cardAnimal.name} ({cardAnimal.id})
              </div>
              <div>
                Breed: {cardAnimal.breed} | Weight: {cardAnimal.currentWeightKg} kg | Value:{' '}
                {formatBDT(cardAnimal.estimatedMarketValue)}
              </div>
            </div>
          </div>
        )}

        <div className="overflow-x-auto pt-2">
          {previewMode === 'table' ? (
            activeRows.length === 0 ? (
              <p style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'এই রিপোর্টে কোনো রেকর্ড নেই।' : 'No rows in this report.'}
              </p>
            ) : (
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr style={{ backgroundColor: 'var(--m3-background)' }}>
                    {tableColumns.map((col) => (
                      <th
                        key={col}
                        className="border px-2 py-1.5 font-semibold"
                        style={{ borderColor: 'var(--m3-outline)' }}
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {activeRows.slice(0, 50).map((row, idx) => (
                    <tr key={idx}>
                      {tableColumns.map((col) => (
                        <td
                          key={col}
                          className="border px-2 py-1"
                          style={{ borderColor: 'var(--m3-outline)' }}
                        >
                          {typeof row[col] === 'object'
                            ? JSON.stringify(row[col])
                            : String(row[col] ?? '-')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : (
            <pre
              className="text-[11px] rounded-xl border p-3 max-h-80 overflow-auto"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            >
              {JSON.stringify(activeRows, null, 2)}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
