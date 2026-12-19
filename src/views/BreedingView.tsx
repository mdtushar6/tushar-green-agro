import { useEffect, useMemo, useState } from 'react';
import {
  addDays,
  calcBreedingSuccessRate,
  calcExpectedDelivery,
  detectInbreedingRisk,
  todayDhaka,
} from '../data/farmCalculators';
import { makeId } from '../data/farmStore';
import type { BreedingRecord, FarmStateSnapshot } from '../data/farmTypes';

interface BreedingViewProps {
  state: FarmStateSnapshot;
  initialSubAction?: string | null;
  onClearInitialSubAction?: () => void;
  onSaveBreeding: (rec: BreedingRecord, isEdit: boolean) => void;
  onDeleteBreeding: (rec: BreedingRecord) => void;
  onCreateOffspring?: (
    breedingId: string,
    babies: Array<{ name: string; gender: 'male' | 'female'; birthWeightKg: number }>,
  ) => void;
}

export function BreedingView({
  state,
  initialSubAction,
  onClearInitialSubAction,
  onSaveBreeding,
  onDeleteBreeding,
  onCreateOffspring,
}: BreedingViewProps) {
  const bn = state.language === 'bn';
  const animals = state.animals.filter((a) => a.farmId === state.activeFarmId);
  const records = state.breeding.filter((b) => b.farmId === state.activeFarmId);
  const animalMap = useMemo(
    () => new Map(animals.map((a) => [a.id, a])),
    [animals],
  );

  const [editing, setEditing] = useState<BreedingRecord | null>(null);
  const [form, setForm] = useState<BreedingRecord>(() =>
    emptyBreeding(state.activeFarmId, state.speciesCatalog[0]?.id || 'goat'),
  );
  const [treeAnimalId, setTreeAnimalId] = useState('');

  useEffect(() => {
    if (!initialSubAction) return;
    if (initialSubAction === 'birth') {
      setEditing(null);
      setForm((prev) => ({
        ...emptyBreeding(state.activeFarmId, prev.speciesId || 'goat'),
        outcome: 'success',
        birthDate: todayDhaka(),
        offspringCount: 1,
      }));
    }
    onClearInitialSubAction?.();
  }, [initialSubAction, state.activeFarmId, onClearInitialSubAction]);

  const inbreeding = detectInbreedingRisk(form.damId, form.sireId, animals);
  const successRate = calcBreedingSuccessRate(records);

  const handleBreedingDateChange = (date: string, speciesId: string) => {
    const expected = date
      ? calcExpectedDelivery(date, speciesId, state.speciesCatalog)
      : '';
    setForm((prev) => ({
      ...prev,
      breedingDate: date,
      speciesId,
      expectedDeliveryDate: expected,
    }));
  };

  const handleHeatDateChange = (heatDate: string) => {
    setForm((prev) => ({
      ...prev,
      heatDate,
      nextHeatDate: heatDate ? addDays(heatDate, 21) : '',
    }));
  };

  const handleSubmit = () => {
    if (!form.damId.trim()) return;
    onSaveBreeding({ ...form, farmId: state.activeFarmId }, Boolean(editing));
    setEditing(null);
    setForm(
      emptyBreeding(state.activeFarmId, state.speciesCatalog[0]?.id || 'goat'),
    );
  };

  const selectedTreeAnimal = animalMap.get(treeAnimalId);
  const mother = selectedTreeAnimal?.motherId
    ? animalMap.get(selectedTreeAnimal.motherId)
    : undefined;
  const father = selectedTreeAnimal?.fatherId
    ? animalMap.get(selectedTreeAnimal.fatherId)
    : undefined;
  const offspringList = selectedTreeAnimal
    ? animals.filter(
        (x) =>
          x.motherId === selectedTreeAnimal.id ||
          x.fatherId === selectedTreeAnimal.id,
      )
    : [];
  const siblingsList = selectedTreeAnimal
    ? animals.filter(
        (x) =>
          x.id !== selectedTreeAnimal.id &&
          ((selectedTreeAnimal.motherId && x.motherId === selectedTreeAnimal.motherId) ||
            (selectedTreeAnimal.fatherId && x.fatherId === selectedTreeAnimal.fatherId)),
      )
    : [];

  const renderTreeNodeBtn = (id: string | undefined, fallbackLabel: string) => {
    if (!id) return <span>-</span>;
    const found = animalMap.get(id);
    if (!found) return <span>{id}</span>;
    return (
      <button
        type="button"
        onClick={() => setTreeAnimalId(found.id)}
        className="underline font-semibold cursor-pointer text-left"
        style={{ color: 'var(--m3-primary)' }}
      >
        {found.name} ({found.id}) — {fallbackLabel}
      </button>
    );
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">
          {bn ? 'প্রজনন ও বংশগতি (Breeding & Genetics)' : 'Breeding & Genetics'}
        </h2>
        <div
          className="px-3 py-1.5 rounded-xl border font-semibold"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          {bn ? 'সফলতার হার:' : 'Success Rate:'} {successRate.toFixed(1)}%
        </div>
      </div>

      {/* Add / Edit Breeding Record */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{
          backgroundColor: 'var(--m3-surface)',
          borderColor: 'var(--m3-outline)',
        }}
      >
        <div className="font-semibold text-sm">
          {editing
            ? bn
              ? 'প্রজনন রেকর্ড সম্পাদনা'
              : 'Edit Breeding Record'
            : bn
              ? 'নতুন প্রজনন ও হিট সাইকেল রেকর্ড'
              : 'New Breeding & Heat Record'}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span>{bn ? 'মা পশু (Dam ID) *' : 'Dam (Mother) *'}</span>
            <select
              value={form.damId}
              onChange={(e) => {
                const a = animalMap.get(e.target.value);
                const sp = a?.speciesId || form.speciesId;
                setForm((prev) => ({
                  ...prev,
                  damId: e.target.value,
                  speciesId: sp,
                  expectedDeliveryDate: prev.breedingDate
                    ? calcExpectedDelivery(
                        prev.breedingDate,
                        sp,
                        state.speciesCatalog,
                      )
                    : prev.expectedDeliveryDate,
                }));
              }}
              className="w-full rounded-xl border px-2.5 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <option value="">{bn ? 'নির্বাচন করুন' : 'Select'}</option>
              {animals
                .filter((a) => a.gender === 'female')
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.id})
                  </option>
                ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span>{bn ? 'বাবা পশু (Sire ID)' : 'Sire (Father)'}</span>
            <select
              value={form.sireId}
              onChange={(e) => setForm({ ...form, sireId: e.target.value })}
              className="w-full rounded-xl border px-2.5 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <option value="">{bn ? 'নির্বাচন / অজানা' : 'Select / Unknown'}</option>
              {animals
                .filter((a) => a.gender === 'male')
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.id})
                  </option>
                ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span>{bn ? 'প্রজাতি' : 'Species'}</span>
            <select
              value={form.speciesId}
              onChange={(e) =>
                handleBreedingDateChange(form.breedingDate, e.target.value)
              }
              className="w-full rounded-xl border px-2.5 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              {state.speciesCatalog.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {bn ? sp.nameBn : sp.nameEn} ({sp.gestationOrIncubationDays}d)
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span>{bn ? 'হিট সাইকেল তারিখ' : 'Heat Date'}</span>
            <input
              type="date"
              value={form.heatDate}
              onChange={(e) => handleHeatDateChange(e.target.value)}
              className="w-full rounded-xl border px-2.5 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
          </label>

          <label className="block space-y-1">
            <span>{bn ? 'পরবর্তী সম্ভাব্য হিট' : 'Next Expected Heat'}</span>
            <input
              type="date"
              value={form.nextHeatDate}
              onChange={(e) => setForm({ ...form, nextHeatDate: e.target.value })}
              className="w-full rounded-xl border px-2.5 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
          </label>

          <label className="block space-y-1">
            <span>{bn ? 'প্রজননের তারিখ' : 'Breeding Date'}</span>
            <input
              type="date"
              value={form.breedingDate}
              onChange={(e) =>
                handleBreedingDateChange(e.target.value, form.speciesId)
              }
              className="w-full rounded-xl border px-2.5 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
          </label>

          <label className="block space-y-1">
            <span>{bn ? 'সম্ভাব্য প্রসব (স্বয়ংক্রিয়)' : 'Expected Delivery'}</span>
            <input
              type="date"
              value={form.expectedDeliveryDate}
              onChange={(e) =>
                setForm({ ...form, expectedDeliveryDate: e.target.value })
              }
              className="w-full rounded-xl border px-2.5 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
          </label>

          <label className="block space-y-1">
            <span>{bn ? 'ফলাফল' : 'Outcome'}</span>
            <select
              value={form.outcome}
              onChange={(e) =>
                setForm({
                  ...form,
                  outcome: e.target.value as BreedingRecord['outcome'],
                })
              }
              className="w-full rounded-xl border px-2.5 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <option value="ongoing">{bn ? 'চলমান' : 'Ongoing'}</option>
              <option value="success">{bn ? 'সফল (বাচ্চা হয়েছে)' : 'Success'}</option>
              <option value="failed">{bn ? 'ব্যর্থ' : 'Failed'}</option>
            </select>
          </label>

          <label className="flex items-center gap-2 pt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isPregnant}
              onChange={(e) => setForm({ ...form, isPregnant: e.target.checked })}
              className="accent-[#075E45] h-4 w-4"
            />
            <span>{bn ? 'গর্ভবতী নিশ্চিত' : 'Confirmed Pregnant'}</span>
          </label>

          {form.outcome === 'success' && (
            <>
              <label className="block space-y-1">
                <span>{bn ? 'প্রসবের তারিখ' : 'Birth Date'}</span>
                <input
                  type="date"
                  value={form.birthDate || ''}
                  onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                  className="w-full rounded-xl border px-2.5 py-2"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                />
              </label>
              <label className="block space-y-1">
                <span>{bn ? 'বাচ্চার সংখ্যা' : 'Offspring Count'}</span>
                <input
                  type="number"
                  value={form.offspringCount}
                  onChange={(e) =>
                    setForm({ ...form, offspringCount: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-xl border px-2.5 py-2"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                />
              </label>
              <label className="block space-y-1">
                <span>{bn ? 'বাচ্চার লিঙ্গ ও জন্ম ওজন (kg)' : 'Gender & Birth Wt'}</span>
                <input
                  type="text"
                  value={form.offspringGenders}
                  placeholder="1M, 1F / 2.4kg"
                  onChange={(e) =>
                    setForm({ ...form, offspringGenders: e.target.value })
                  }
                  className="w-full rounded-xl border px-2.5 py-2"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                />
              </label>
            </>
          )}
        </div>

        {inbreeding.hasRisk && (
          <div
            className="rounded-xl p-3 font-semibold"
            style={{
              backgroundColor: 'var(--m3-error-container)',
              color: 'var(--m3-error)',
            }}
          >
            ⚠ {bn ? inbreeding.reasonBn : inbreeding.reasonEn}
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSubmit}
            className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--m3-primary)',
              color: 'var(--m3-on-primary)',
            }}
          >
            {editing ? (bn ? 'আপডেট' : 'Update') : bn ? 'সংরক্ষণ' : 'Save'}
          </button>
          {editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setForm(
                  emptyBreeding(
                    state.activeFarmId,
                    state.speciesCatalog[0]?.id || 'goat',
                  ),
                );
              }}
              className="px-3 py-2 cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
          )}
        </div>
      </div>

      {/* Family Tree Viewer */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{
          backgroundColor: 'var(--m3-surface)',
          borderColor: 'var(--m3-outline)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">
            {bn ? 'Family Tree ও বংশতালিকা' : 'Family Tree & Pedigree'}
          </h3>
          <select
            value={treeAnimalId}
            onChange={(e) => setTreeAnimalId(e.target.value)}
            className="rounded-xl border px-2.5 py-1.5"
            style={{
              backgroundColor: 'var(--m3-background)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <option value="">{bn ? 'পশু নির্বাচন করুন' : 'Select Animal'}</option>
            {animals.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.id})
              </option>
            ))}
          </select>
        </div>

        {selectedTreeAnimal && (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div
                className="rounded-xl border p-3 space-y-1"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                <div className="font-semibold">{bn ? 'নির্বাচিত পশু' : 'Selected Animal'}</div>
                <div className="font-bold">{selectedTreeAnimal.name} ({selectedTreeAnimal.id})</div>
                <div>
                  {bn ? 'সন্তান সংখ্যা:' : 'Offspring:'} {offspringList.length} |{' '}
                  {bn ? 'ভাই-বোন:' : 'Siblings:'} {siblingsList.length}
                </div>
              </div>
              <div
                className="rounded-xl border p-3 space-y-1"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                <div className="font-semibold">{bn ? 'মা (Dam) — ক্লিক করুন' : 'Mother — Click'}</div>
                <div>
                  {mother
                    ? renderTreeNodeBtn(mother.id, bn ? 'দেখুন' : 'View')
                    : selectedTreeAnimal.motherId || '-'}
                </div>
                {mother && (
                  <div className="space-y-0.5 pt-1" style={{ color: 'var(--m3-on-surface-variant)' }}>
                    <div>নানি: {renderTreeNodeBtn(mother.motherId, bn ? 'খুলুন' : 'Open')}</div>
                    <div>নানা: {renderTreeNodeBtn(mother.fatherId, bn ? 'খুলুন' : 'Open')}</div>
                  </div>
                )}
              </div>
              <div
                className="rounded-xl border p-3 space-y-1"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                <div className="font-semibold">{bn ? 'বাবা (Sire) — ক্লিক করুন' : 'Father — Click'}</div>
                <div>
                  {father
                    ? renderTreeNodeBtn(father.id, bn ? 'দেখুন' : 'View')
                    : selectedTreeAnimal.fatherId || '-'}
                </div>
                {father && (
                  <div className="space-y-0.5 pt-1" style={{ color: 'var(--m3-on-surface-variant)' }}>
                    <div>দাদি: {renderTreeNodeBtn(father.motherId, bn ? 'খুলুন' : 'Open')}</div>
                    <div>দাদা: {renderTreeNodeBtn(father.fatherId, bn ? 'খুলুন' : 'Open')}</div>
                  </div>
                )}
              </div>
            </div>

            {(offspringList.length > 0 || siblingsList.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {offspringList.length > 0 && (
                  <div className="rounded-xl border p-3 space-y-1.5" style={{ borderColor: 'var(--m3-outline)' }}>
                    <div className="font-semibold">{bn ? 'সন্তান (Offspring)' : 'Offspring'}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {offspringList.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => setTreeAnimalId(o.id)}
                          className="px-2.5 py-1 rounded-lg border font-medium cursor-pointer"
                          style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                        >
                          {o.name} ({o.id})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {siblingsList.length > 0 && (
                  <div className="rounded-xl border p-3 space-y-1.5" style={{ borderColor: 'var(--m3-outline)' }}>
                    <div className="font-semibold">{bn ? 'ভাই-বোন (Siblings)' : 'Siblings'}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {siblingsList.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setTreeAnimalId(s.id)}
                          className="px-2.5 py-1 rounded-lg border font-medium cursor-pointer"
                          style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                        >
                          {s.name} ({s.id})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Breeding History List */}
      <div className="space-y-2">
        {records.map((b) => {
          const targetBabies = Math.max(1, b.offspringCount || 1);
          const alreadyCreated = b.offspringIds?.length || 0;
          const canCreateBabies =
            b.outcome === 'success' && alreadyCreated < targetBabies && Boolean(onCreateOffspring);
          return (
            <div
              key={b.id}
              className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--m3-surface)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <div className="space-y-0.5">
                <div className="font-semibold">
                  {bn ? 'মা:' : 'Dam:'} {animalMap.get(b.damId)?.name || b.damId} |{' '}
                  {bn ? 'বাবা:' : 'Sire:'}{' '}
                  {b.sireId ? animalMap.get(b.sireId)?.name || b.sireId : '-'}
                </div>
                <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'প্রজনন:' : 'Bred:'} {b.breedingDate || '-'} |{' '}
                  {bn ? 'সম্ভাব্য প্রসব:' : 'Due:'} {b.expectedDeliveryDate || '-'} |{' '}
                  {bn ? 'ফলাফল:' : 'Outcome:'} {b.outcome}
                  {b.offspringCount > 0 ? ` (${b.offspringCount})` : ''}
                  {alreadyCreated > 0 ? ` · IDs: ${b.offspringIds.join(', ')}` : ''}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                {canCreateBabies && (
                  <button
                    type="button"
                    onClick={() => {
                      const damName = animalMap.get(b.damId)?.name || b.damId;
                      const toCreate = targetBabies - alreadyCreated;
                      const babies = Array.from({ length: toCreate }, (_, i) => ({
                        name: `${damName} Kid ${alreadyCreated + i + 1}`,
                        gender: (i % 2 === 0 ? 'female' : 'male') as 'male' | 'female',
                        birthWeightKg: b.offspringBirthWeightKg || 1.8,
                      }));
                      onCreateOffspring?.(b.id, babies);
                    }}
                    className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--m3-primary-container)',
                      color: 'var(--m3-on-primary-container)',
                    }}
                  >
                    + {bn ? 'বাচ্চার প্রোফাইল তৈরি করুন' : 'Create Baby Profile(s)'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditing(b);
                    setForm(b);
                  }}
                  className="font-semibold cursor-pointer"
                  style={{ color: 'var(--m3-primary)' }}
                >
                  {bn ? 'সম্পাদনা' : 'Edit'}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBreeding(b)}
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
    </div>
  );
}

function emptyBreeding(farmId: string, speciesId: string): BreedingRecord {
  return {
    id: makeId('BRD'),
    farmId,
    speciesId,
    damId: '',
    sireId: '',
    heatDate: '',
    nextHeatDate: '',
    breedingDate: todayDhaka(),
    expectedDeliveryDate: '',
    isPregnant: false,
    outcome: 'ongoing',
    offspringCount: 0,
    offspringGenders: '',
    offspringBirthWeightKg: 0,
    offspringIds: [],
    notes: '',
  };
}
