import { MAX_APPROVED_USERS, type AppUser, type UserStatus } from '../types';

/**
 * Single source of truth for Site Tracker v2 access control:
 * - NO Staff role. Every approved user is an Admin.
 * - HARD MAXIMUM of 5 approved users total (including owner).
 * - Everyone else (pending / blocked / signed out) has ZERO access.
 *
 * Mirrored inside Postgres RLS + advisory-locked trigger in supabase/schema.sql.
 */

export function isApprovedAdmin(user: AppUser | null): boolean {
  return Boolean(user && user.status === 'approved');
}

export function countApprovedUsers(users: AppUser[]): number {
  return users.filter((u) => u.status === 'approved').length;
}

export function remainingApprovalSlots(users: AppUser[]): number {
  return Math.max(0, MAX_APPROVED_USERS - countApprovedUsers(users));
}

/** Checks whether changing `targetUserId` to `nextStatus` respects the 1..5 approved cap. */
export function validateUserStatusChange(
  users: AppUser[],
  targetUserId: string,
  nextStatus: UserStatus
): { allowed: boolean; reason?: string } {
  const target = users.find((u) => u.user_id === targetUserId);
  if (!target) {
    return { allowed: false, reason: 'User not found.' };
  }

  if (nextStatus === 'approved' && target.status !== 'approved') {
    const currentlyApproved = countApprovedUsers(users);
    if (currentlyApproved >= MAX_APPROVED_USERS) {
      return {
        allowed: false,
        reason: `Maximum of ${MAX_APPROVED_USERS} approved users reached. Block a user first to approve someone new.`,
      };
    }
  }

  if (target.status === 'approved' && nextStatus !== 'approved') {
    const othersApproved = users.filter(
      (u) => u.status === 'approved' && u.user_id !== targetUserId
    ).length;
    if (othersApproved === 0) {
      return {
        allowed: false,
        reason: 'You cannot block or remove the last approved Admin user.',
      };
    }
  }

  return { allowed: true };
}
