import React, { useState } from 'react';
import { Upload, FileText, X } from 'lucide-react';
import type {
  AccountStatus,
  CaseRecord,
  CaseStatus,
  SnsPlatform,
  TeamMember,
} from '../types/case';
import { ACCOUNT_STATUSES, CASE_STATUSES, PLATFORMS } from '../types/case';

interface SubmitCaseFormProps {
  teamRoster: TeamMember[];
  activeUser: TeamMember;
  onSubmitCase: (
    payload: Omit<CaseRecord, 'id' | 'isEscalated' | 'comments'>
  ) => void;
  onCancel: () => void;
}

export const SubmitCaseForm: React.FC<SubmitCaseFormProps> = ({
  teamRoster,
  activeUser,
  onSubmitCase,
  onCancel,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);

  const [complainantName, setComplainantName] = useState('');
  const [complainantEmail, setComplainantEmail] = useState('');
  const [platform, setPlatform] = useState<SnsPlatform>('Instagram');
  const [accountStatus, setAccountStatus] = useState<AccountStatus>('Not available');
  const [requestDate, setRequestDate] = useState(todayIso);
  const [complaintDetails, setComplaintDetails] = useState('');
  const [evidenceFileName, setEvidenceFileName] = useState<string>('');
  const [assignedToId, setAssignedToId] = useState<string>(
    activeUser.role === 'Case Worker' ? activeUser.id : teamRoster[1]?.id ?? activeUser.id
  );
  const [status, setStatus] = useState<CaseStatus>('Under Review');
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setEvidenceFileName(file.name);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!complainantName.trim() || !complainantEmail.trim() || !complaintDetails.trim()) {
      setError('Complainant name, email, and complaint details are required.');
      return;
    }
    setError(null);
    onSubmitCase({
      complainantName: complainantName.trim(),
      complainantEmail: complainantEmail.trim(),
      platform,
      accountStatus,
      requestDate,
      complaintDetails: complaintDetails.trim(),
      evidenceFileName: evidenceFileName.trim() || undefined,
      assignedToId,
      status,
    });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Submit a New Case
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Internal intake form · Logged by {activeUser.name} ({activeUser.role})
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-lg border border-slate-200 bg-white p-6"
      >
        {error && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="complainant-name"
              className="block text-xs font-semibold text-slate-700"
            >
              Complainant Name <span className="text-rose-600">*</span>
            </label>
            <input
              id="complainant-name"
              type="text"
              required
              value={complainantName}
              onChange={(e) => setComplainantName(e.target.value)}
              placeholder="e.g., Clara Lindholm"
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="complainant-email"
              className="block text-xs font-semibold text-slate-700"
            >
              Email <span className="text-rose-600">*</span>
            </label>
            <input
              id="complainant-email"
              type="email"
              required
              value={complainantEmail}
              onChange={(e) => setComplainantEmail(e.target.value)}
              placeholder="complainant@example.org"
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Hardcoded 6 SNS Platforms */}
        <div>
          <span className="block text-xs font-semibold text-slate-700">
            SNS Platform <span className="text-rose-600">*</span>
          </span>
          <div className="mt-1.5 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {PLATFORMS.map((p) => {
              const selected = platform === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPlatform(p)}
                  className={`rounded-md border px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selected
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="account-status"
              className="block text-xs font-semibold text-slate-700"
            >
              Account Status <span className="text-rose-600">*</span>
            </label>
            <select
              id="account-status"
              value={accountStatus}
              onChange={(e) => setAccountStatus(e.target.value as AccountStatus)}
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {ACCOUNT_STATUSES.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="request-date"
              className="block text-xs font-semibold text-slate-700"
            >
              Request Date <span className="text-rose-600">*</span>
            </label>
            <input
              id="request-date"
              type="date"
              required
              value={requestDate}
              onChange={(e) => setRequestDate(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="complaint-details"
            className="block text-xs font-semibold text-slate-700"
          >
            Complaint Details <span className="text-rose-600">*</span>
          </label>
          <textarea
            id="complaint-details"
            required
            rows={4}
            value={complaintDetails}
            onChange={(e) => setComplaintDetails(e.target.value)}
            placeholder="Describe the suspension notice, moderation dispute, timeline, and prior platform appeals..."
            className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none leading-relaxed"
          />
        </div>

        {/* Simulated Evidence Dropzone */}
        <div>
          <span className="block text-xs font-semibold text-slate-700">
            Evidence File (Optional)
          </span>
          {!evidenceFileName ? (
            <div className="mt-1.5 flex flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center">
              <Upload className="h-5 w-5 text-slate-400" />
              <p className="mt-2 text-xs text-slate-600">
                Attach appeal notices, screenshots, or identity verification archives
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <label className="cursor-pointer rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100">
                  <span>Browse File</span>
                  <input
                    type="file"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setEvidenceFileName(`Screenshot_Appeal_${new Date().getFullYear()}.pdf`)}
                  className="rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Attach sample filename
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-1.5 flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="h-4 w-4 text-slate-600 shrink-0" />
                <span className="truncate font-mono text-xs font-medium text-slate-900">
                  {evidenceFileName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEvidenceFileName('')}
                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                aria-label="Remove attached file"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="assigned-to"
              className="block text-xs font-semibold text-slate-700"
            >
              Assigned To
            </label>
            <select
              id="assigned-to"
              value={assignedToId}
              onChange={(e) => setAssignedToId(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {teamRoster.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="initial-status"
              className="block text-xs font-semibold text-slate-700"
            >
              Initial Case Status
            </label>
            <select
              id="initial-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as CaseStatus)}
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {(activeUser.role === 'Admin'
                ? CASE_STATUSES
                : CASE_STATUSES.filter((s) => s !== 'Closed - Resolved' && s !== 'Escalated')
              ).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Submit Intake Case
          </button>
        </div>
      </form>
    </div>
  );
};
