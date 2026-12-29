import { describe, expect, it } from 'vitest';
import type { AppUser } from '../src/types';
import {
  countApprovedUsers,
  isApprovedAdmin,
  remainingApprovalSlots,
  validateUserStatusChange,
} from '../src/lib/permissions';

function makeUser(n: number, status: AppUser['status']): AppUser {
  return {
    user_id: `u-${n}`,
    email: `user${n}@company.in`,
    full_name: `User ${n}`,
    status,
    created_at: '2026-12-01T00:00:00Z',
  };
}

describe('Access Control v2 — No Staff Role, Max 5 Approved Admins', () => {
  it('treats only approved users as Admins; pending/blocked/null have zero access', () => {
    expect(isApprovedAdmin(makeUser(1, 'approved'))).toBe(true);
    expect(isApprovedAdmin(makeUser(2, 'pending'))).toBe(false);
    expect(isApprovedAdmin(makeUser(3, 'blocked'))).toBe(false);
    expect(isApprovedAdmin(null)).toBe(false);
  });

  it('tracks remaining approval slots out of 5', () => {
    const users = [
      makeUser(1, 'approved'),
      makeUser(2, 'approved'),
      makeUser(3, 'pending'),
      makeUser(4, 'blocked'),
    ];
    expect(countApprovedUsers(users)).toBe(2);
    expect(remainingApprovalSlots(users)).toBe(3);
  });

  it('allows approving up to 5 users total', () => {
    const users = [
      makeUser(1, 'approved'),
      makeUser(2, 'approved'),
      makeUser(3, 'approved'),
      makeUser(4, 'approved'),
      makeUser(5, 'pending'),
    ];
    const check = validateUserStatusChange(users, 'u-5', 'approved');
    expect(check.allowed).toBe(true);
  });

  it('BLOCKS approving a 6th user when 5 are already approved', () => {
    const users = [
      makeUser(1, 'approved'),
      makeUser(2, 'approved'),
      makeUser(3, 'approved'),
      makeUser(4, 'approved'),
      makeUser(5, 'approved'),
      makeUser(6, 'pending'),
    ];
    expect(remainingApprovalSlots(users)).toBe(0);
    const check = validateUserStatusChange(users, 'u-6', 'approved');
    expect(check.allowed).toBe(false);
    expect(check.reason).toMatch(/Maximum of 5/i);
  });

  it('prevents blocking the last remaining approved Admin', () => {
    const users = [makeUser(1, 'approved'), makeUser(2, 'pending')];
    const check = validateUserStatusChange(users, 'u-1', 'blocked');
    expect(check.allowed).toBe(false);
    expect(check.reason).toMatch(/last approved/i);
  });

  it('allows blocking one of multiple approved Admins to free a slot', () => {
    const users = [
      makeUser(1, 'approved'),
      makeUser(2, 'approved'),
      makeUser(3, 'approved'),
      makeUser(4, 'approved'),
      makeUser(5, 'approved'),
      makeUser(6, 'pending'),
    ];
    expect(validateUserStatusChange(users, 'u-5', 'blocked').allowed).toBe(true);

    // After u-5 is blocked, u-6 can be approved!
    const afterBlock = users.map((u) => (u.user_id === 'u-5' ? { ...u, status: 'blocked' as const } : u));
    expect(validateUserStatusChange(afterBlock, 'u-6', 'approved').allowed).toBe(true);
  });
});
