import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useMyHoursModal } from '../../context/MyHoursModalContext';
import {
  buildCoordinatorExportCsv,
  buildSampleCoordinatorCsv,
  parseCoordinatorHoursCsv,
  type CoordinatorCsvParseResult,
  type CoordinatorEntryStatus,
  type CoordinatorHourEntry,
  type CoordinatorVolunteerSummary,
} from '../../utils/coordinatorHours';
import { portalFetch } from '../../utils/portalApi';
import { isValidVolunteerLookupId, normalizeVolunteerIdInput } from '../../utils/validation';

interface CoordinatorHoursManagerProps {
  onFeedback: (msg: string, isError?: boolean) => void;
}

interface EntryDraft {
  volunteerId: string;
  name: string;
  branchBatch: string;
  eventName: string;
  eventDate: string;
  hours: string;
  status: CoordinatorEntryStatus;
}

function emptyEntryDraft(): EntryDraft {
  return {
    volunteerId: '',
    name: '',
    branchBatch: '',
    eventName: '',
    eventDate: new Date().toISOString().slice(0, 10),
    hours: '4',
    status: 'Approved',
  };
}

function triggerCsvDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export const CoordinatorHoursManager: React.FC<CoordinatorHoursManagerProps> = ({
  onFeedback,
}) => {
  const { openModal: openMyHoursModal } = useMyHoursModal();

  const [entries, setEntries] = useState<CoordinatorHourEntry[]>([]);
  const [volunteers, setVolunteers] = useState<CoordinatorVolunteerSummary[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [loadingLedger, setLoadingLedger] = useState(true);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [csvParseResult, setCsvParseResult] = useState<CoordinatorCsvParseResult | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);
  const [importingCsv, setImportingCsv] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [addDraft, setAddDraft] = useState<EntryDraft>(emptyEntryDraft);
  const [addingEntry, setAddingEntry] = useState(false);

  const [viewMode, setViewMode] = useState<'volunteers' | 'entries'>('volunteers');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CoordinatorEntryStatus>('ALL');

  const [editingEntry, setEditingEntry] = useState<CoordinatorHourEntry | null>(null);
  const [editEntryDraft, setEditEntryDraft] = useState<EntryDraft>(emptyEntryDraft);
  const [savingEditEntry, setSavingEditEntry] = useState(false);

  const [editingVolunteer, setEditingVolunteer] = useState<CoordinatorVolunteerSummary | null>(null);
  const [volIdDraft, setVolIdDraft] = useState('');
  const [volNameDraft, setVolNameDraft] = useState('');
  const [volBranchBatchDraft, setVolBranchBatchDraft] = useState('');
  const [savingVolunteer, setSavingVolunteer] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'entry'; entry: CoordinatorHourEntry }
    | { kind: 'volunteer'; volunteer: CoordinatorVolunteerSummary }
    | null
  >(null);
  const [deletingTarget, setDeletingTarget] = useState(false);

  const fetchHoursData = useCallback(async () => {
    setLoadingLedger(true);
    try {
      const body = await portalFetch<{
        entries?: CoordinatorHourEntry[];
        volunteers?: CoordinatorVolunteerSummary[];
        updatedAt?: string | null;
      }>('/api/admin/hours');
      setEntries(body.entries || []);
      setVolunteers(body.volunteers || []);
      setLastUpdated(body.updatedAt || null);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to load service hours ledger.', true);
    } finally {
      setLoadingLedger(false);
    }
  }, [onFeedback]);

  useEffect(() => {
    void fetchHoursData();
  }, [fetchHoursData]);

  const processCsvFile = async (file: File) => {
    if (file.size > 2.5 * 1024 * 1024) {
      onFeedback('CSV file is too large (maximum 2.5 MB).', true);
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseCoordinatorHoursCsv(text);
      setSelectedFileName(file.name);
      setCsvParseResult(parsed);
      if (parsed.errors.length > 0 && parsed.validRows.length === 0) {
        onFeedback(
          parsed.errors[0].reason || 'Could not parse any valid rows from the CSV file.',
          true
        );
      }
    } catch {
      onFeedback('Unable to read the selected CSV file.', true);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processCsvFile(file);
    }
    e.target.value = '';
  };

  const executeCsvImport = async () => {
    if (!csvParseResult || csvParseResult.validRows.length === 0) return;
    setImportingCsv(true);
    setConfirmReplaceOpen(false);
    try {
      const body = await portalFetch<{
        importedCount?: number;
        createdCount?: number;
        updatedCount?: number;
        entries?: CoordinatorHourEntry[];
        volunteers?: CoordinatorVolunteerSummary[];
        updatedAt?: string | null;
      }>('/api/admin/hours/import', {
        method: 'POST',
        body: JSON.stringify({
          rows: csvParseResult.validRows,
          mode: importMode,
        }),
      });
      setEntries(body.entries || []);
      setVolunteers(body.volunteers || []);
      setLastUpdated(body.updatedAt || null);
      setCsvParseResult(null);
      setSelectedFileName('');
      onFeedback(
        importMode === 'replace'
          ? `Replaced volunteer hours ledger with ${body.importedCount || 0} record(s). Changes are live in My Hours.`
          : `Imported ${body.importedCount || 0} row(s) (${body.createdCount || 0} added, ${body.updatedCount || 0} updated).`
      );
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to import CSV rows.', true);
    } finally {
      setImportingCsv(false);
    }
  };

  const handleImportClick = () => {
    if (!csvParseResult || csvParseResult.validRows.length === 0) return;
    if (importMode === 'replace' && entries.length > 0) {
      setConfirmReplaceOpen(true);
      return;
    }
    void executeCsvImport();
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedId = normalizeVolunteerIdInput(addDraft.volunteerId);
    if (!isValidVolunteerLookupId(cleanedId)) {
      onFeedback(
        'Volunteer ID must be 4–40 characters (letters, numbers, hyphens, underscores).',
        true
      );
      return;
    }

    setAddingEntry(true);
    try {
      const body = await portalFetch<{
        entries?: CoordinatorHourEntry[];
        volunteers?: CoordinatorVolunteerSummary[];
        updatedAt?: string | null;
      }>('/api/admin/hours/entry', {
        method: 'POST',
        body: JSON.stringify({
          volunteerId: cleanedId,
          name: addDraft.name.trim(),
          branchBatch: addDraft.branchBatch.trim(),
          eventName: addDraft.eventName.trim(),
          eventDate: addDraft.eventDate,
          hours: Number(addDraft.hours),
          status: addDraft.status,
        }),
      });
      setEntries(body.entries || []);
      setVolunteers(body.volunteers || []);
      setLastUpdated(body.updatedAt || null);
      setAddDraft((prev) => ({
        ...emptyEntryDraft(),
        branchBatch: prev.branchBatch,
      }));
      onFeedback(`Saved ${cleanedId} (${addDraft.hours} hrs) — now live in My Hours lookup.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to save entry.', true);
    } finally {
      setAddingEntry(false);
    }
  };

  const openEditEntry = (entry: CoordinatorHourEntry) => {
    setEditingEntry(entry);
    setEditEntryDraft({
      volunteerId: entry.volunteerId,
      name: entry.name,
      branchBatch: entry.branchBatch,
      eventName: entry.eventName,
      eventDate: entry.eventDate,
      hours: String(entry.hours),
      status: entry.status,
    });
  };

  const handleSaveEditedEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    setSavingEditEntry(true);
    try {
      const body = await portalFetch<{
        entries?: CoordinatorHourEntry[];
        volunteers?: CoordinatorVolunteerSummary[];
        updatedAt?: string | null;
      }>(`/api/admin/hours/entry/${encodeURIComponent(editingEntry.id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          volunteerId: normalizeVolunteerIdInput(editEntryDraft.volunteerId),
          name: editEntryDraft.name.trim(),
          branchBatch: editEntryDraft.branchBatch.trim(),
          eventName: editEntryDraft.eventName.trim(),
          eventDate: editEntryDraft.eventDate,
          hours: Number(editEntryDraft.hours),
          status: editEntryDraft.status,
        }),
      });
      setEntries(body.entries || []);
      setVolunteers(body.volunteers || []);
      setLastUpdated(body.updatedAt || null);
      setEditingEntry(null);
      onFeedback('Updated service hours entry and synced with My Hours.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to update entry.', true);
    } finally {
      setSavingEditEntry(false);
    }
  };

  const openEditVolunteer = (vol: CoordinatorVolunteerSummary) => {
    setEditingVolunteer(vol);
    setVolIdDraft(vol.volunteerId);
    setVolNameDraft(vol.name);
    setVolBranchBatchDraft(vol.branchBatch);
  };

  const handleSaveVolunteer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVolunteer) return;
    setSavingVolunteer(true);
    try {
      const body = await portalFetch<{
        entries?: CoordinatorHourEntry[];
        volunteers?: CoordinatorVolunteerSummary[];
        updatedAt?: string | null;
      }>(`/api/admin/hours/volunteer/${encodeURIComponent(editingVolunteer.volunteerId)}`, {
        method: 'PUT',
        body: JSON.stringify({
          newVolunteerId: normalizeVolunteerIdInput(volIdDraft),
          name: volNameDraft.trim(),
          branchBatch: volBranchBatchDraft.trim(),
        }),
      });
      setEntries(body.entries || []);
      setVolunteers(body.volunteers || []);
      setLastUpdated(body.updatedAt || null);
      setEditingVolunteer(null);
      onFeedback(`Updated Volunteer ID details for ${normalizeVolunteerIdInput(volIdDraft)}.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to update volunteer.', true);
    } finally {
      setSavingVolunteer(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingTarget(true);
    try {
      const endpoint =
        deleteTarget.kind === 'entry'
          ? `/api/admin/hours/entry/${encodeURIComponent(deleteTarget.entry.id)}`
          : `/api/admin/hours/volunteer/${encodeURIComponent(deleteTarget.volunteer.volunteerId)}`;
      const body = await portalFetch<{
        entries?: CoordinatorHourEntry[];
        volunteers?: CoordinatorVolunteerSummary[];
        updatedAt?: string | null;
      }>(endpoint, { method: 'DELETE' });
      setEntries(body.entries || []);
      setVolunteers(body.volunteers || []);
      setLastUpdated(body.updatedAt || null);
      setDeleteTarget(null);
      onFeedback(
        deleteTarget.kind === 'entry'
          ? 'Removed hours entry.'
          : `Removed volunteer ${deleteTarget.volunteer.volunteerId} and all their entries.`
      );
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to delete record.', true);
    } finally {
      setDeletingTarget(false);
    }
  };

  const totals = useMemo(() => {
    let approvedHours = 0;
    let pendingHours = 0;
    for (const entry of entries) {
      if (entry.status === 'Approved') approvedHours += Number(entry.hours || 0);
      else if (entry.status === 'Pending' || entry.status === 'Excused') {
        pendingHours += Number(entry.hours || 0);
      }
    }
    return {
      approvedHours: Math.round(approvedHours * 100) / 100,
      pendingHours: Math.round(pendingHours * 100) / 100,
    };
  }, [entries]);

  const filteredVolunteers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return volunteers.filter((v) => {
      if (!q) return true;
      return (
        v.volunteerId.toLowerCase().includes(q) ||
        v.name.toLowerCase().includes(q) ||
        v.branchBatch.toLowerCase().includes(q)
      );
    });
  }, [volunteers, searchQuery]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.volunteerId.toLowerCase().includes(q) ||
        e.name.toLowerCase().includes(q) ||
        e.branchBatch.toLowerCase().includes(q) ||
        e.eventName.toLowerCase().includes(q)
      );
    });
  }, [entries, searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-bold text-[#14213D]">
            Volunteer Service Hours &amp; CSV Directory
          </h2>
          <p className="text-xs text-[#6B7280]">
            Add, edit, remove, or bulk upload service hours connected immediately to the My Hours popup.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openMyHoursModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#D71920] hover:bg-[#B51218] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Test My Hours Popup</span>
          </button>
          <button
            type="button"
            onClick={() => void fetchHoursData()}
            disabled={loadingLedger}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 text-xs font-semibold text-[#14213D] rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingLedger ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Reload Ledger</span>
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Unique Volunteers
          </p>
          <p className="mt-1.5 font-heading text-2xl sm:text-3xl font-bold text-[#14213D] tabular-nums">
            {volunteers.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Total Event Entries
          </p>
          <p className="mt-1.5 font-heading text-2xl sm:text-3xl font-bold text-[#14213D] tabular-nums">
            {entries.length}
          </p>
        </div>
        <div className="bg-[#14213D] text-white rounded-xl p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
            Approved Service Hours
          </p>
          <p className="mt-1.5 font-heading text-2xl sm:text-3xl font-bold tabular-nums">
            {totals.approvedHours} <span className="text-sm font-medium text-slate-300">hrs</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Pending Verification
          </p>
          <p className="mt-1.5 font-heading text-2xl sm:text-3xl font-bold text-[#D71920] tabular-nums">
            {totals.pendingHours} <span className="text-sm font-medium text-[#6B7280]">hrs</span>
          </p>
        </div>
      </section>

      {/* CSV Upload + Manual Entry */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-heading text-base font-bold text-[#14213D] flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-[#D71920]" aria-hidden="true" />
                <span>Upload Volunteer Hours CSV</span>
              </h3>
              <p className="mt-1 text-xs text-[#6B7280]">
                Required columns:{' '}
                <span className="font-mono text-[#14213D] font-semibold">
                  Volunteer_ID, Name, Branch_Batch, Event_Name, Event_Date, Hours, Status
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => triggerCsvDownload('nss-volunteer-hours-sample.csv', buildSampleCoordinatorCsv())}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 text-[#14213D] text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sample CSV</span>
            </button>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) void processCsvFile(dropped);
            }}
            className={`border-2 border-dashed rounded-xl p-5 text-center transition-colors ${
              dragActive
                ? 'border-[#D71920] bg-red-50/40'
                : 'border-slate-300 bg-[#F8FAFC] hover:border-[#14213D]/50'
            }`}
          >
            <Upload className="w-7 h-7 text-[#14213D] mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#14213D]">
              {selectedFileName ? `Selected: ${selectedFileName}` : 'Choose a CSV file or drag and drop'}
            </p>
            <p className="mt-1 text-xs text-[#6B7280]">
              Supports Approved, Pending, Rejected, Absent, Excused (Present maps to Approved).
            </p>
            <input
              ref={fileInputRef}
              id="portal-csv-file-input"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileInputChange}
              className="sr-only"
            />
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14213D] hover:bg-[#D71920] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Select CSV File</span>
              </button>
              {csvParseResult && (
                <button
                  type="button"
                  onClick={() => {
                    setCsvParseResult(null);
                    setSelectedFileName('');
                  }}
                  className="px-3 py-2 border border-slate-300 text-xs font-semibold text-[#4B5563] rounded-lg hover:bg-white cursor-pointer"
                >
                  Clear Preview
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F3F5F7] border border-slate-200 rounded-lg px-3.5 py-2.5">
            <span className="text-xs font-semibold text-[#14213D]">Import Behavior:</span>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#252525]">
                <input
                  type="radio"
                  name="portalCsvImportMode"
                  value="merge"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                  className="accent-[#14213D]"
                />
                <span>Merge / Update matching events</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#252525]">
                <input
                  type="radio"
                  name="portalCsvImportMode"
                  value="replace"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                  className="accent-[#D71920]"
                />
                <span>Replace existing ledger</span>
              </label>
            </div>
          </div>

          {csvParseResult && csvParseResult.errors.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3.5 space-y-2">
              <p className="text-xs font-bold text-[#D71920]">
                {csvParseResult.errors.length} row issue(s) detected:
              </p>
              <ul className="space-y-1 max-h-32 overflow-y-auto text-xs text-[#991B1B]">
                {csvParseResult.errors.slice(0, 15).map((err, idx) => (
                  <li key={idx}>
                    Row {err.rowNumber}: {err.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {csvParseResult && csvParseResult.validRows.length > 0 && (
            <div className="space-y-3 border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#14213D]">
                  Preview ({csvParseResult.validRows.length} valid row(s))
                </span>
                <button
                  type="button"
                  disabled={importingCsv}
                  onClick={handleImportClick}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#D71920] hover:bg-[#B51218] text-white text-xs font-semibold rounded-md transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {importingCsv ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Importing...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Import {csvParseResult.validRows.length} Row(s)</span>
                    </>
                  )}
                </button>
              </div>
              <div className="overflow-x-auto max-h-60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F3F5F7] text-[#14213D] sticky top-0">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Volunteer ID</th>
                      <th className="px-3 py-2 font-semibold">Name</th>
                      <th className="px-3 py-2 font-semibold">Branch / Batch</th>
                      <th className="px-3 py-2 font-semibold">Event</th>
                      <th className="px-3 py-2 font-semibold">Date</th>
                      <th className="px-3 py-2 font-semibold text-right">Hours</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {csvParseResult.validRows.slice(0, 50).map((row, idx) => (
                      <tr key={`${row.volunteerId}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono font-semibold text-[#14213D]">
                          {row.volunteerId}
                        </td>
                        <td className="px-3 py-2 text-[#252525]">{row.name}</td>
                        <td className="px-3 py-2 text-[#6B7280]">{row.branchBatch}</td>
                        <td className="px-3 py-2 text-[#252525]">{row.eventName}</td>
                        <td className="px-3 py-2 tabular-nums text-[#6B7280]">{row.eventDate}</td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums text-[#14213D]">
                          {row.hours}
                        </td>
                        <td className="px-3 py-2">
                          <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-[#14213D]">
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Manual Entry Form */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 shadow-xs">
          <div>
            <h3 className="font-heading text-base font-bold text-[#14213D] flex items-center gap-2">
              <Plus className="w-5 h-5 text-[#D71920]" aria-hidden="true" />
              <span>Add Volunteer ID &amp; Hours Manually</span>
            </h3>
            <p className="mt-1 text-xs text-[#6B7280]">
              Quickly add a Volunteer ID record or log individual service hours.
            </p>
          </div>

          <form onSubmit={handleAddEntry} className="space-y-3" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="hrs-manual-vid" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Volunteer ID
                </label>
                <input
                  id="hrs-manual-vid"
                  type="text"
                  required
                  value={addDraft.volunteerId}
                  onChange={(e) =>
                    setAddDraft((d) => ({ ...d, volunteerId: e.target.value.toUpperCase() }))
                  }
                  placeholder="NSS-GECG-2026-0001"
                  className="w-full px-3 py-2 text-xs font-mono font-semibold border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#14213D]"
                />
              </div>
              <div>
                <label htmlFor="hrs-manual-name" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Volunteer Name
                </label>
                <input
                  id="hrs-manual-name"
                  type="text"
                  required
                  value={addDraft.name}
                  onChange={(e) => setAddDraft((d) => ({ ...d, name: e.target.value }))}
                  placeholder="Full name"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#14213D]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="hrs-manual-branch" className="block text-xs font-semibold text-[#14213D] mb-1">
                Branch &amp; Batch
              </label>
              <input
                id="hrs-manual-branch"
                type="text"
                required
                value={addDraft.branchBatch}
                onChange={(e) => setAddDraft((d) => ({ ...d, branchBatch: e.target.value }))}
                placeholder="e.g. CSE · 2024-28"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#14213D]"
              />
            </div>

            <div>
              <label htmlFor="hrs-manual-event" className="block text-xs font-semibold text-[#14213D] mb-1">
                Event / Activity Name
              </label>
              <input
                id="hrs-manual-event"
                type="text"
                required
                value={addDraft.eventName}
                onChange={(e) => setAddDraft((d) => ({ ...d, eventName: e.target.value }))}
                placeholder="e.g. Tree Plantation Drive"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#14213D]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="hrs-manual-date" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Event Date
                </label>
                <input
                  id="hrs-manual-date"
                  type="date"
                  required
                  value={addDraft.eventDate}
                  onChange={(e) => setAddDraft((d) => ({ ...d, eventDate: e.target.value }))}
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#14213D]"
                />
              </div>
              <div>
                <label htmlFor="hrs-manual-hours" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Hours
                </label>
                <input
                  id="hrs-manual-hours"
                  type="number"
                  step="0.5"
                  min="0"
                  max="500"
                  required
                  value={addDraft.hours}
                  onChange={(e) => setAddDraft((d) => ({ ...d, hours: e.target.value }))}
                  className="w-full px-3 py-2 text-xs tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#14213D]"
                />
              </div>
              <div>
                <label htmlFor="hrs-manual-status" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Status
                </label>
                <select
                  id="hrs-manual-status"
                  value={addDraft.status}
                  onChange={(e) =>
                    setAddDraft((d) => ({
                      ...d,
                      status: e.target.value as CoordinatorEntryStatus,
                    }))
                  }
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#14213D]"
                >
                  <option value="Approved">Approved</option>
                  <option value="Pending">Pending</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Absent">Absent</option>
                  <option value="Excused">Excused</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={addingEntry}
              className="w-full py-2.5 px-4 bg-[#D71920] hover:bg-[#B51218] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {addingEntry ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Saving Entry...</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Volunteer Hours Entry</span>
                </>
              )}
            </button>
          </form>
        </div>
      </section>

      {/* Managed Records Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('volunteers')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'volunteers'
                  ? 'bg-[#14213D] text-white'
                  : 'bg-[#F3F5F7] text-[#4B5563] hover:text-[#14213D]'
              }`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>By Volunteer ID ({volunteers.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('entries')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'entries'
                  ? 'bg-[#14213D] text-white'
                  : 'bg-[#F3F5F7] text-[#4B5563] hover:text-[#14213D]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>All Event Entries ({entries.length})</span>
            </button>
            {lastUpdated && (
              <span className="text-[11px] text-[#6B7280] ml-1">
                Updated: {lastUpdated.slice(0, 10)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, name, branch, event..."
                aria-label="Search volunteer hours records"
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white w-56 focus:outline-none focus:ring-2 focus:ring-[#14213D]"
              />
            </div>

            {viewMode === 'entries' && (
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'ALL' | CoordinatorEntryStatus)
                }
                aria-label="Filter entries by status"
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="Approved">Approved</option>
                <option value="Pending">Pending</option>
                <option value="Rejected">Rejected</option>
                <option value="Absent">Absent</option>
                <option value="Excused">Excused</option>
              </select>
            )}

            <button
              type="button"
              disabled={entries.length === 0}
              onClick={() =>
                triggerCsvDownload(
                  `nss-volunteer-hours-${new Date().toISOString().slice(0, 10)}.csv`,
                  buildCoordinatorExportCsv(entries)
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 text-[#14213D] text-xs font-semibold rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {loadingLedger ? (
          <div className="p-10 text-center text-sm text-[#6B7280]">
            Loading volunteer hours ledger...
          </div>
        ) : viewMode === 'volunteers' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Volunteer ID</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Branch &amp; Batch</th>
                  <th className="px-4 py-3 text-right">Events</th>
                  <th className="px-4 py-3 text-right">Approved Hrs</th>
                  <th className="px-4 py-3 text-right">Pending Hrs</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredVolunteers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-xs text-[#6B7280]">
                      {entries.length === 0
                        ? 'No volunteer hours uploaded yet. Upload a CSV file or add an entry above.'
                        : 'No volunteers match your search filter.'}
                    </td>
                  </tr>
                ) : (
                  filteredVolunteers.map((vol) => (
                    <tr key={vol.volunteerId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-[#D71920] whitespace-nowrap">
                        {vol.volunteerId}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-[#14213D]">
                        {vol.name}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4B5563]">
                        {vol.branchBatch}
                      </td>
                      <td className="px-4 py-3 text-xs text-right tabular-nums text-[#252525]">
                        {vol.approvedEntries} / {vol.totalEntries}
                      </td>
                      <td className="px-4 py-3 text-xs text-right font-bold tabular-nums text-[#14213D]">
                        {vol.approvedHours} hrs
                      </td>
                      <td className="px-4 py-3 text-xs text-right tabular-nums text-amber-800">
                        {vol.pendingHours} hrs
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openMyHoursModal(vol.volunteerId)}
                            className="px-2.5 py-1 text-[11px] font-semibold bg-[#F3F5F7] hover:bg-[#14213D] hover:text-white text-[#14213D] rounded transition-colors cursor-pointer"
                          >
                            Lookup
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditVolunteer(vol)}
                            aria-label={`Edit ${vol.volunteerId}`}
                            className="p-1.5 text-[#14213D] hover:bg-slate-100 rounded transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ kind: 'volunteer', volunteer: vol })}
                            aria-label={`Delete ${vol.volunteerId}`}
                            className="p-1.5 text-[#D71920] hover:bg-red-50 rounded transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Volunteer ID</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Branch / Batch</th>
                  <th className="px-4 py-3">Event Name</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Hours</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-xs text-[#6B7280]">
                      No event entries match your current filters.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-[#D71920] whitespace-nowrap">
                        {entry.volunteerId}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-[#14213D]">
                        {entry.name}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#6B7280]">
                        {entry.branchBatch}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-[#252525]">
                        {entry.eventName}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-[#6B7280] whitespace-nowrap">
                        {entry.eventDate}
                      </td>
                      <td className="px-4 py-3 text-xs text-right font-bold tabular-nums text-[#14213D] whitespace-nowrap">
                        {entry.hours} hrs
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[11px] font-semibold border ${
                            entry.status === 'Approved'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : entry.status === 'Rejected' || entry.status === 'Absent'
                                ? 'bg-red-50 text-[#D71920] border-red-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {entry.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditEntry(entry)}
                            aria-label={`Edit entry ${entry.eventName} for ${entry.volunteerId}`}
                            className="p-1.5 text-[#14213D] hover:bg-slate-100 rounded transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ kind: 'entry', entry })}
                            aria-label={`Delete entry ${entry.eventName} for ${entry.volunteerId}`}
                            className="p-1.5 text-[#D71920] hover:bg-red-50 rounded transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Edit Individual Entry Modal */}
      {editingEntry && (
        <div
          className="fixed inset-0 z-50 bg-[#14213D]/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hrs-edit-entry-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="bg-[#14213D] px-5 py-4 text-white flex items-center justify-between">
              <h3 id="hrs-edit-entry-title" className="font-heading text-base font-bold">
                Edit Service Hours Entry
              </h3>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                aria-label="Close modal"
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveEditedEntry} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="hrs-edit-vid" className="block text-xs font-semibold text-[#14213D] mb-1">
                    Volunteer ID
                  </label>
                  <input
                    id="hrs-edit-vid"
                    type="text"
                    required
                    value={editEntryDraft.volunteerId}
                    onChange={(e) =>
                      setEditEntryDraft((d) => ({ ...d, volunteerId: e.target.value.toUpperCase() }))
                    }
                    className="w-full px-3 py-2 text-xs font-mono font-semibold border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="hrs-edit-name" className="block text-xs font-semibold text-[#14213D] mb-1">
                    Name
                  </label>
                  <input
                    id="hrs-edit-name"
                    type="text"
                    required
                    value={editEntryDraft.name}
                    onChange={(e) => setEditEntryDraft((d) => ({ ...d, name: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="hrs-edit-branch" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Branch &amp; Batch
                </label>
                <input
                  id="hrs-edit-branch"
                  type="text"
                  required
                  value={editEntryDraft.branchBatch}
                  onChange={(e) => setEditEntryDraft((d) => ({ ...d, branchBatch: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label htmlFor="hrs-edit-event" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Event Name
                </label>
                <input
                  id="hrs-edit-event"
                  type="text"
                  required
                  value={editEntryDraft.eventName}
                  onChange={(e) => setEditEntryDraft((d) => ({ ...d, eventName: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="hrs-edit-date" className="block text-xs font-semibold text-[#14213D] mb-1">
                    Date
                  </label>
                  <input
                    id="hrs-edit-date"
                    type="date"
                    required
                    value={editEntryDraft.eventDate}
                    onChange={(e) => setEditEntryDraft((d) => ({ ...d, eventDate: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="hrs-edit-hours" className="block text-xs font-semibold text-[#14213D] mb-1">
                    Hours
                  </label>
                  <input
                    id="hrs-edit-hours"
                    type="number"
                    step="0.5"
                    min="0"
                    max="500"
                    required
                    value={editEntryDraft.hours}
                    onChange={(e) => setEditEntryDraft((d) => ({ ...d, hours: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="hrs-edit-status" className="block text-xs font-semibold text-[#14213D] mb-1">
                    Status
                  </label>
                  <select
                    id="hrs-edit-status"
                    value={editEntryDraft.status}
                    onChange={(e) =>
                      setEditEntryDraft((d) => ({
                        ...d,
                        status: e.target.value as CoordinatorEntryStatus,
                      }))
                    }
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Approved">Approved</option>
                    <option value="Pending">Pending</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Absent">Absent</option>
                    <option value="Excused">Excused</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingEntry(null)}
                  className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg text-[#4B5563] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEditEntry}
                  className="px-4 py-2 text-xs font-semibold bg-[#D71920] hover:bg-[#B51218] text-white rounded-lg disabled:opacity-60 cursor-pointer"
                >
                  {savingEditEntry ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Volunteer Modal */}
      {editingVolunteer && (
        <div
          className="fixed inset-0 z-50 bg-[#14213D]/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hrs-edit-vol-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="bg-[#14213D] px-5 py-4 text-white flex items-center justify-between">
              <h3 id="hrs-edit-vol-title" className="font-heading text-base font-bold">
                Edit Volunteer ID &amp; Details
              </h3>
              <button
                type="button"
                onClick={() => setEditingVolunteer(null)}
                aria-label="Close modal"
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveVolunteer} className="p-5 space-y-3.5">
              <p className="text-xs text-[#6B7280]">
                Updates all {editingVolunteer.totalEntries} event entry/entries linked to{' '}
                <span className="font-mono font-semibold text-[#14213D]">{editingVolunteer.volunteerId}</span>.
              </p>
              <div>
                <label htmlFor="hrs-vol-id" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Volunteer ID
                </label>
                <input
                  id="hrs-vol-id"
                  type="text"
                  required
                  value={volIdDraft}
                  onChange={(e) => setVolIdDraft(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 text-xs font-mono font-semibold border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label htmlFor="hrs-vol-name" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Name
                </label>
                <input
                  id="hrs-vol-name"
                  type="text"
                  required
                  value={volNameDraft}
                  onChange={(e) => setVolNameDraft(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label htmlFor="hrs-vol-branch" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Branch &amp; Batch
                </label>
                <input
                  id="hrs-vol-branch"
                  type="text"
                  required
                  value={volBranchBatchDraft}
                  onChange={(e) => setVolBranchBatchDraft(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAddDraft({
                      ...emptyEntryDraft(),
                      volunteerId: editingVolunteer.volunteerId,
                      name: editingVolunteer.name,
                      branchBatch: editingVolunteer.branchBatch,
                    });
                    setEditingVolunteer(null);
                  }}
                  className="text-xs font-semibold text-[#14213D] underline cursor-pointer"
                >
                  + Add Hours to This ID
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingVolunteer(null)}
                    className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg text-[#4B5563] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingVolunteer}
                    className="px-4 py-2 text-xs font-semibold bg-[#D71920] hover:bg-[#B51218] text-white rounded-lg disabled:opacity-60 cursor-pointer"
                  >
                    {savingVolunteer ? 'Saving...' : 'Update Volunteer'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#14213D]/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hrs-confirm-delete-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl">
            <h3 id="hrs-confirm-delete-title" className="font-heading text-base font-bold text-[#14213D]">
              {deleteTarget.kind === 'entry'
                ? 'Delete Service Hours Entry?'
                : `Delete ${deleteTarget.volunteer.volunteerId}?`}
            </h3>
            <p className="text-xs text-[#4B5563] leading-relaxed">
              {deleteTarget.kind === 'entry'
                ? `This will remove "${deleteTarget.entry.eventName}" (${deleteTarget.entry.hours} hrs) for ${deleteTarget.entry.volunteerId}.`
                : `This will permanently delete all ${deleteTarget.volunteer.totalEntries} entry/entries for ${deleteTarget.volunteer.name}.`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingTarget}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg text-[#4B5563] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingTarget}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 text-xs font-semibold bg-[#D71920] hover:bg-[#B51218] text-white rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {deletingTarget ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Replace Confirmation Modal */}
      {confirmReplaceOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#14213D]/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hrs-confirm-replace-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl">
            <h3 id="hrs-confirm-replace-title" className="font-heading text-base font-bold text-[#14213D]">
              Replace Entire Service Hours Ledger?
            </h3>
            <p className="text-xs text-[#4B5563] leading-relaxed">
              You currently have {entries.length} entry/entries saved. Importing in Replace mode will overwrite them with the {csvParseResult?.validRows.length || 0} row(s) from this CSV.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReplaceOpen(false)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg text-[#4B5563] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void executeCsvImport()}
                className="px-4 py-2 text-xs font-semibold bg-[#D71920] hover:bg-[#B51218] text-white rounded-lg cursor-pointer"
              >
                Replace &amp; Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
