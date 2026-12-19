import { useRef, useState } from 'react';
import { formatBDT, todayDhaka } from '../data/farmCalculators';
import { makeId } from '../data/farmStore';
import type {
  FarmStateSnapshot,
  FarmTask,
  UserRole,
  WorkerAttendance,
  WorkerProfile,
} from '../data/farmTypes';

interface WorkersTasksViewProps {
  state: FarmStateSnapshot;
  onSaveWorker: (w: WorkerProfile, isEdit: boolean) => void;
  onDeleteWorker?: (w: WorkerProfile) => void;
  onSaveAttendance: (a: WorkerAttendance) => void;
  onSaveTask: (t: FarmTask, isEdit: boolean) => void;
  onDeleteTask?: (t: FarmTask) => void;
}

export function WorkersTasksView({
  state,
  onSaveWorker,
  onDeleteWorker,
  onSaveAttendance,
  onSaveTask,
  onDeleteTask,
}: WorkersTasksViewProps) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const workers = state.workers.filter((w) => w.farmId === farmId);
  const attendance = state.attendance.filter((a) => a.farmId === farmId);
  const tasks = state.tasks.filter((t) => t.farmId === farmId);

  const [editingWorkerId, setEditingWorkerId] = useState<string | null>(null);
  const [overtimeHoursMap, setOvertimeHoursMap] = useState<Record<string, number>>({});

  const [workerForm, setWorkerForm] = useState<WorkerProfile>({
    id: makeId('WRK'),
    farmId,
    name: '',
    phone: '',
    roleTitle: 'খামার কর্মী',
    accessLevel: 'worker',
    monthlySalary: 12000,
    advanceTaken: 0,
    paidSalary: 0,
    leaveDaysTaken: 0,
    joinDate: todayDhaka(),
  });

  const resetWorkerForm = () => {
    setEditingWorkerId(null);
    setWorkerForm({
      id: makeId('WRK'),
      farmId,
      name: '',
      phone: '',
      roleTitle: 'খামার কর্মী',
      accessLevel: 'worker',
      monthlySalary: 12000,
      advanceTaken: 0,
      paidSalary: 0,
      leaveDaysTaken: 0,
      joinDate: todayDhaka(),
    });
  };

  const [taskForm, setTaskForm] = useState<FarmTask>({
    id: makeId('TSK'),
    farmId,
    title: '',
    category: 'feeding',
    assignedWorkerId: '',
    dueDate: todayDhaka(),
    priority: 'medium',
    status: 'pending',
    notes: '',
  });

  const photoRef = useRef<HTMLInputElement | null>(null);

  const nextTaskStatus = (cur: FarmTask['status']): FarmTask['status'] =>
    cur === 'pending' ? 'in_progress' : cur === 'in_progress' ? 'completed' : 'pending';

  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-lg font-bold">
        {bn ? 'কর্মচারী, হাজিরা, বেতন ও দৈনিক কাজ' : 'Workers, Attendance, Salary & Tasks'}
      </h2>

      {/* Add / Edit Worker */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="font-semibold text-sm">
            {editingWorkerId
              ? bn
                ? 'কর্মচারীর তথ্য সম্পাদনা (PIN সুরক্ষিত)'
                : 'Edit Worker Profile (PIN Protected)'
              : bn
                ? 'নতুন কর্মচারী প্রোফাইল'
                : 'Add Worker Profile'}
          </div>
          {editingWorkerId && (
            <button
              type="button"
              onClick={resetWorkerForm}
              className="px-2.5 py-1 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--m3-outline)' }}
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={workerForm.name}
            onChange={(e) => setWorkerForm({ ...workerForm, name: e.target.value })}
            placeholder={bn ? 'নাম *' : 'Name *'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={workerForm.phone}
            onChange={(e) => setWorkerForm({ ...workerForm, phone: e.target.value })}
            placeholder={bn ? 'ফোন' : 'Phone'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={workerForm.roleTitle}
            onChange={(e) =>
              setWorkerForm({ ...workerForm, roleTitle: e.target.value })
            }
            placeholder={bn ? 'পদবি' : 'Role Title'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <select
            value={workerForm.accessLevel}
            onChange={(e) =>
              setWorkerForm({
                ...workerForm,
                accessLevel: e.target.value as UserRole,
              })
            }
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="worker">Worker (সীমিত অ্যাক্সেস)</option>
            <option value="manager">Manager (ব্যবস্থাপক)</option>
            <option value="admin">Admin</option>
          </select>
          <input
            type="number"
            value={workerForm.monthlySalary}
            onChange={(e) =>
              setWorkerForm({
                ...workerForm,
                monthlySalary: Number(e.target.value) || 0,
              })
            }
            placeholder={bn ? 'মাসিক বেতন (৳)' : 'Monthly Salary (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <button
            type="button"
            onClick={() => photoRef.current?.click()}
            className="rounded-xl border px-2.5 py-2 cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            {workerForm.photoDataUrl
              ? bn
                ? 'ছবি সংযুক্ত ✓'
                : 'Photo Attached ✓'
              : bn
                ? 'কর্মচারীর ছবি'
                : 'Attach Photo'}
          </button>
          <input
            ref={photoRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                const r = new FileReader();
                r.onload = () =>
                  setWorkerForm((prev) => ({
                    ...prev,
                    photoDataUrl: String(r.result),
                  }));
                r.readAsDataURL(f);
              }
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => {
              if (!workerForm.name.trim()) return;
              onSaveWorker(
                { ...workerForm, id: editingWorkerId || makeId('WRK'), farmId },
                Boolean(editingWorkerId),
              );
              resetWorkerForm();
            }}
            className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            {editingWorkerId
              ? bn
                ? 'আপডেট সংরক্ষণ (PIN)'
                : 'Save Edit (PIN)'
              : bn
                ? 'কর্মচারী যোগ'
                : 'Add Worker'}
          </button>
        </div>
      </div>

      {/* Worker Cards + Attendance + Salary + Performance */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {workers.map((w) => {
          const wAtt = attendance.filter((a) => a.workerId === w.id);
          const presentDays = wAtt.filter((a) => a.status === 'present').length;
          const halfDays = wAtt.filter((a) => a.status === 'half_day').length;
          const leaveDays = wAtt.filter((a) => a.status === 'leave').length;
          const overtimeHrs = wAtt
            .filter((a) => a.status === 'overtime')
            .reduce((sum, a) => sum + (a.overtimeHours || 2), 0);
          const wTasks = tasks.filter((t) => t.assignedWorkerId === w.id);
          const doneTasks = wTasks.filter((t) => t.status === 'completed').length;
          const dueSalary = Math.max(
            0,
            w.monthlySalary - w.advanceTaken - w.paidSalary,
          );
          const otHrsInput = overtimeHoursMap[w.id] ?? 2;
          return (
            <div
              key={w.id}
              className="rounded-2xl border p-4 space-y-2"
              style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  {w.photoDataUrl && (
                    <img
                      src={w.photoDataUrl}
                      alt={w.name}
                      className="w-11 h-11 rounded-full object-cover border"
                    />
                  )}
                  <div>
                    <div className="text-sm font-bold">{w.name}</div>
                    <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {w.roleTitle} ({w.accessLevel}) • {w.phone || '-'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingWorkerId(w.id);
                      setWorkerForm(w);
                    }}
                    className="font-semibold cursor-pointer"
                    style={{ color: 'var(--m3-primary)' }}
                  >
                    {bn ? 'সম্পাদনা' : 'Edit'}
                  </button>
                  {onDeleteWorker && (
                    <button
                      type="button"
                      onClick={() => onDeleteWorker(w)}
                      className="font-semibold cursor-pointer"
                      style={{ color: 'var(--m3-error)' }}
                    >
                      {bn ? 'মুছুন' : 'Delete'}
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div>{bn ? 'বেতন:' : 'Salary:'} {formatBDT(w.monthlySalary)}</div>
                <div>{bn ? 'বকেয়া:' : 'Due:'} {formatBDT(dueSalary)}</div>
                <div>
                  {bn ? 'হাজির:' : 'Present:'} {presentDays}d |{' '}
                  {bn ? 'অর্ধ:' : 'Half:'} {halfDays}d |{' '}
                  {bn ? 'ছুটি:' : 'Leave:'} {leaveDays}d | OT: {overtimeHrs}h
                </div>
                <div>
                  {bn ? 'পারফরম্যান্স:' : 'Tasks Done:'} {doneTasks}/{wTasks.length}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {(
                  [
                    ['present', bn ? 'হাজির' : 'Present'],
                    ['half_day', bn ? 'অর্ধদিবস' : 'Half-Day'],
                    ['absent', bn ? 'অনুপস্থিত' : 'Absent'],
                    ['leave', bn ? 'ছুটি' : 'Leave'],
                  ] as const
                ).map(([st, lbl]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      onSaveAttendance({
                        id: makeId('ATT'),
                        farmId,
                        workerId: w.id,
                        date: todayDhaka(),
                        status: st,
                        note: '',
                      })
                    }
                    className="px-2.5 py-1 rounded-lg border cursor-pointer"
                    style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                  >
                    {lbl}
                  </button>
                ))}
                <div className="inline-flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={otHrsInput}
                    onChange={(e) =>
                      setOvertimeHoursMap({
                        ...overtimeHoursMap,
                        [w.id]: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-12 rounded-lg border px-1.5 py-1"
                    style={{ borderColor: 'var(--m3-outline)' }}
                    aria-label={bn ? 'ওভারটাইম ঘণ্টা' : 'Overtime hours'}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onSaveAttendance({
                        id: makeId('ATT'),
                        farmId,
                        workerId: w.id,
                        date: todayDhaka(),
                        status: 'overtime',
                        overtimeHours: otHrsInput,
                        note: `${otHrsInput}h overtime`,
                      })
                    }
                    className="px-2.5 py-1 rounded-lg border cursor-pointer"
                    style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                  >
                    +OT
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSaveWorker(
                      { ...w, advanceTaken: w.advanceTaken + 1000 },
                      true,
                    )
                  }
                  className="px-2.5 py-1 rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--m3-outline)' }}
                >
                  +৳1000 {bn ? 'অগ্রিম' : 'Advance'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSaveWorker(
                      { ...w, paidSalary: w.paidSalary + dueSalary },
                      true,
                    )
                  }
                  className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--m3-primary)',
                    color: 'var(--m3-on-primary)',
                  }}
                >
                  {bn ? 'বেতন পরিশোধ' : 'Pay Due'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Task Manager */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="font-semibold text-sm">
          {bn ? 'দৈনিক দায়িত্ব ও কাজ (Task Manager)' : 'Daily Tasks & Assignments'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          <input
            type="text"
            value={taskForm.title}
            onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
            placeholder={bn ? 'কাজের নাম *' : 'Task Title *'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <select
            value={taskForm.category}
            onChange={(e) =>
              setTaskForm({
                ...taskForm,
                category: e.target.value as FarmTask['category'],
              })
            }
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="feeding">{bn ? 'খাবার দেওয়া' : 'Feeding'}</option>
            <option value="cleaning">{bn ? 'ঘর পরিষ্কার' : 'Cleaning'}</option>
            <option value="observation">{bn ? 'পশু পর্যবেক্ষণ' : 'Observation'}</option>
            <option value="health">{bn ? 'চিকিৎসা/টিকা' : 'Health'}</option>
            <option value="other">{bn ? 'অন্যান্য' : 'Other'}</option>
          </select>
          <select
            value={taskForm.assignedWorkerId}
            onChange={(e) =>
              setTaskForm({ ...taskForm, assignedWorkerId: e.target.value })
            }
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="">{bn ? 'কর্মচারী নির্বাচন' : 'Assign Worker'}</option>
            {workers.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          <select
            value={taskForm.priority}
            onChange={(e) =>
              setTaskForm({
                ...taskForm,
                priority: e.target.value as FarmTask['priority'],
              })
            }
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="low">{bn ? 'কম অগ্রাধিকার' : 'Low'}</option>
            <option value="medium">{bn ? 'মাঝারি' : 'Medium'}</option>
            <option value="high">{bn ? 'জরুরি' : 'High'}</option>
          </select>
          <input
            type="date"
            value={taskForm.dueDate}
            onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            if (!taskForm.title.trim()) return;
            onSaveTask({ ...taskForm, id: makeId('TSK'), farmId }, false);
            setTaskForm({ ...taskForm, id: makeId('TSK'), title: '' });
          }}
          className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
        >
          {bn ? 'কাজ নির্ধারণ করুন' : 'Assign Task'}
        </button>

        <div className="space-y-1.5 pt-2">
          {tasks.map((t) => {
            const nxt = nextTaskStatus(t.status);
            const statusLabel =
              t.status === 'completed'
                ? bn
                  ? 'সম্পন্ন ✓'
                  : 'Completed ✓'
                : t.status === 'in_progress'
                  ? bn
                    ? 'চলমান'
                    : 'In Progress'
                  : bn
                    ? 'বাকি'
                    : 'Pending';
            return (
              <div
                key={t.id}
                className="rounded-xl border p-2.5 flex flex-wrap justify-between items-center gap-2"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                <div>
                  <span className={t.status === 'completed' ? 'line-through opacity-60' : 'font-semibold'}>
                    [{t.priority.toUpperCase()}] {t.title}
                  </span>{' '}
                  — {workers.find((w) => w.id === t.assignedWorkerId)?.name || 'Unassigned'} ({t.dueDate})
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSaveTask(
                        {
                          ...t,
                          status: nxt,
                          completedAt: nxt === 'completed' ? todayDhaka() : undefined,
                        },
                        true,
                      )
                    }
                    className="px-2.5 py-1 rounded-lg border font-medium cursor-pointer"
                    style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                  >
                    {statusLabel}
                  </button>
                  {onDeleteTask && (
                    <button
                      type="button"
                      onClick={() => onDeleteTask(t)}
                      className="font-semibold cursor-pointer"
                      style={{ color: 'var(--m3-error)' }}
                    >
                      {bn ? 'মুছুন' : 'Delete'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
