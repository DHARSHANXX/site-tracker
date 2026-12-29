import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const schemaSql = readFileSync(resolve('supabase/schema.sql'), 'utf-8');
const testRlsSql = readFileSync(resolve('supabase/test_rls.sql'), 'utf-8');

describe('Supabase v4 SQL Schema, Explicit Grants & Security Audit', () => {
  it('enables RLS on every active v4 table (no section_stages)', () => {
    for (const table of [
      'app_users',
      'projects',
      'project_sections',
      'section_floors',
      'work_types',
      'money_in',
      'money_out',
      'app_settings',
    ]) {
      const pattern = new RegExp(`ALTER TABLE public\\.${table}\\s+ENABLE ROW LEVEL SECURITY;`);
      expect(schemaSql).toMatch(pattern);
    }
    expect(schemaSql).not.toContain('CREATE TABLE IF NOT EXISTS public.section_stages');
  });

  it('revokes ALL access from PUBLIC & anon and grants least-privilege access to authenticated', () => {
    expect(schemaSql).toMatch(/GRANT USAGE ON SCHEMA public TO authenticated;/);
    expect(schemaSql).toMatch(/REVOKE ALL ON TABLE[\s\S]*?FROM PUBLIC, anon;/);
    expect(schemaSql).toMatch(/GRANT SELECT, UPDATE ON TABLE public\.app_users TO authenticated;/);
    expect(schemaSql).toMatch(/GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE[\s\S]*?TO authenticated;/);
    expect(schemaSql).toMatch(/REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon;/);
    expect(schemaSql).toMatch(/GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;/);
    // Function grants must appear AFTER function definitions
    const restoreDefIdx = schemaSql.indexOf('CREATE OR REPLACE FUNCTION public.restore_site_tracker_data');
    const restoreGrantIdx = schemaSql.indexOf('GRANT EXECUTE ON FUNCTION public.restore_site_tracker_data');
    expect(restoreDefIdx).toBeGreaterThan(-1);
    expect(restoreGrantIdx).toBeGreaterThan(restoreDefIdx);
    expect(schemaSql).toMatch(/REVOKE ALL ON FUNCTION public\.is_approved_admin\(\) FROM PUBLIC, anon;/);
    expect(schemaSql).toMatch(/REVOKE ALL ON FUNCTION public\.restore_site_tracker_data\(jsonb\) FROM PUBLIC, anon;/);
    expect(schemaSql).toMatch(/REVOKE ALL ON FUNCTION public\.handle_new_auth_user\(\) FROM PUBLIC, anon, authenticated;/);
    expect(schemaSql).toMatch(/REVOKE ALL ON FUNCTION public\.enforce_approved_user_limits\(\) FROM PUBLIC, anon, authenticated;/);
  });

  it('keeps max 5 approved Admins advisory-locked cap with NO Staff role', () => {
    expect(schemaSql).toMatch(/DROP COLUMN IF EXISTS role/);
    expect(schemaSql).toMatch(/pg_advisory_xact_lock/);
    expect(schemaSql).toMatch(/approved_count >= 5/);
  });

  it('defines all 6 categories including Miscellaneous (இதர) and migrates old expenses to Common', () => {
    for (const cat of [
      'Labour',
      'Material',
      'Transport',
      'Food',
      'Site Expenses',
      'Miscellaneous (இதர)',
    ]) {
      expect(schemaSql).toContain(`'${cat}'`);
    }
    expect(schemaSql).toMatch(/UPDATE public\.money_out[\s\S]*?SET floor_id = common_floor_id/);
  });

  it('includes a rollback-safe v4 SQL test script testing anon denial, grants & max 5 cap', () => {
    expect(testRlsSql).toContain('BEGIN;');
    expect(testRlsSql).toContain('ROLLBACK;');
    expect(testRlsSql).toContain('SET LOCAL ROLE anon;');
    expect(testRlsSql).toContain('insufficient_privilege');
    expect(testRlsSql).toContain('ALL V4 GRANTS, ANON BLOCK, RLS & MAX-5-USERS TESTS PASSED!');
  });
});
