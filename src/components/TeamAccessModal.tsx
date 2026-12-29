import React, { useState } from 'react';
import { Check, Shield, UserX, Users, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MAX_APPROVED_USERS, type AppUser, type UserStatus } from '../types';
import { formatDateDDMMYYYY } from '../lib/format';
import { countApprovedUsers, remainingApprovalSlots } from '../lib/permissions';

export const TeamAccessModal: React.FC = () => {
  const { teamModalOpen, setTeamModalOpen, teamUsers, currentUser, updateTeamUserStatus, showToast } =
    useApp();
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!teamModalOpen) return null;

  const approvedCount = countApprovedUsers(teamUsers);
  const slotsLeft = remainingApprovalSlots(teamUsers);
  const isFull = slotsLeft === 0;

  async function handleStatus(user: AppUser, nextStatus: UserStatus) {
    setBusyId(user.user_id);
    try {
      await updateTeamUserStatus(user.user_id, nextStatus);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not update user.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Team Access</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                All approved users are Admins. Hard limit of {MAX_APPROVED_USERS} approved users.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTeamModalOpen(false)}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Slot Meter */}
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-3 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
              <Shield className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              Approved Admin slots used
            </span>
            <span
              className={
                isFull
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }
            >
              {approvedCount} / {MAX_APPROVED_USERS} {isFull ? '(FULL)' : `(${slotsLeft} left)`}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <div
              className={`h-full rounded-full transition-all ${
                isFull ? 'bg-rose-600' : 'bg-amber-600'
              }`}
              style={{ width: `${Math.min(100, (approvedCount / MAX_APPROVED_USERS) * 100)}%` }}
            />
          </div>
          {isFull && (
            <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
              Limit reached (5/5). Block an approved user first to approve someone new — enforced in
              the database too.
            </p>
          )}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {teamUsers.map((user) => {
            const isSelf = user.user_id === currentUser?.user_id;
            const isBusy = busyId === user.user_id;
            const approveDisabled = isBusy || isFull;

            return (
              <div
                key={user.user_id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-950/40"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {user.full_name}
                      {isSelf && (
                        <span className="ml-1.5 text-xs font-medium text-amber-600">(You)</span>
                      )}
                    </p>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        user.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : user.status === 'pending'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                      }`}
                    >
                      {user.status === 'approved'
                        ? 'Approved Admin'
                        : user.status === 'pending'
                        ? 'Pending'
                        : 'Blocked'}
                    </span>
                  </div>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {user.email} · Joined {formatDateDDMMYYYY(user.created_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {user.status !== 'approved' && (
                    <button
                      type="button"
                      disabled={approveDisabled}
                      title={isFull ? 'All 5 approved slots are full' : 'Approve as Admin'}
                      onClick={() => handleStatus(user, 'approved')}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {isFull ? '5/5 Full' : 'Approve'}
                    </button>
                  )}

                  {user.status !== 'blocked' && !isSelf && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleStatus(user, 'blocked')}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                    >
                      <UserX className="h-3.5 w-3.5" />
                      Block
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end border-t border-slate-200 px-6 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTeamModalOpen(false)}
            className="min-h-[42px] rounded-xl bg-slate-900 px-6 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-700"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
