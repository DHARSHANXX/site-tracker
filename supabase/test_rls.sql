-- =====================================================================
-- SITE TRACKER v4 — Database Permission, Grants, Anon Block & Max-5 Test
-- Run in Supabase -> SQL Editor AFTER schema.sql.
-- Rolls back cleanly so zero test data stays behind.
-- =====================================================================

BEGIN;

DO $$
DECLARE
  u1 uuid := '11111111-1111-1111-1111-111111111111';
  u2 uuid := '22222222-2222-2222-2222-222222222222';
  u3 uuid := '33333333-3333-3333-3333-333333333333';
  u4 uuid := '44444444-4444-4444-4444-444444444444';
  u5 uuid := '55555555-5555-5555-5555-555555555555';
  u6 uuid := '66666666-6666-6666-6666-666666666666';
  proj_id uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  sec_id  uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  flr_id  uuid := 'dddddddd-dddd-dddd-dddd-dddddddddddd';
  cnt     integer;
  failed  boolean;
  tbl     text;
BEGIN
  DELETE FROM public.app_users;

  INSERT INTO auth.users (id, email, aud, role, raw_user_meta_data)
  VALUES
    (u1, 'admin1@test.local', 'authenticated', 'authenticated', '{"full_name":"Admin 1"}'),
    (u2, 'admin2@test.local', 'authenticated', 'authenticated', '{"full_name":"Admin 2"}'),
    (u3, 'admin3@test.local', 'authenticated', 'authenticated', '{"full_name":"Admin 3"}'),
    (u4, 'admin4@test.local', 'authenticated', 'authenticated', '{"full_name":"Admin 4"}'),
    (u5, 'admin5@test.local', 'authenticated', 'authenticated', '{"full_name":"Admin 5"}'),
    (u6, 'extra6@test.local', 'authenticated', 'authenticated', '{"full_name":"Extra 6"}');

  UPDATE public.app_users SET status = 'approved' WHERE user_id IN (u2, u3, u4, u5);

  -- 6th user MUST be blocked by advisory-locked trigger
  failed := false;
  BEGIN
    UPDATE public.app_users SET status = 'approved' WHERE user_id = u6;
  EXCEPTION WHEN OTHERS THEN
    failed := true;
  END;
  ASSERT failed, 'FAIL: Database MUST block approving a 6th user!';

  INSERT INTO public.projects (id, name, client_name, status)
    VALUES (proj_id, 'Test Residence', 'Senthil', 'ongoing');
  INSERT INTO public.project_sections (id, project_id, name, agreed_amount, sort_order)
    VALUES (sec_id, proj_id, 'Main Building', 2500000, 0);
  INSERT INTO public.section_floors (id, section_id, name, area_sqft, is_common, sort_order)
    VALUES (flr_id, sec_id, 'Ground', 1000, false, 0);
  INSERT INTO public.money_out (date, project_id, section_id, floor_id, category, work_type, description, amount, paid_to, payment_mode, created_by)
    VALUES (current_date, proj_id, sec_id, flr_id, 'Miscellaneous (இதர)', 'Brickwork', 'GF tea & misc', 850, 'Shop', 'Cash', u1);

  -- -----------------------------------------------------------------
  -- TEST 1: ANON (logged-out) MUST have ZERO access to every table & RPC
  -- -----------------------------------------------------------------
  SET LOCAL ROLE anon;

  FOREACH tbl IN ARRAY ARRAY[
    'app_users', 'projects', 'project_sections', 'section_floors',
    'work_types', 'money_in', 'money_out', 'app_settings'
  ]
  LOOP
    failed := false;
    BEGIN
      EXECUTE format('SELECT count(*) FROM public.%I', tbl) INTO cnt;
    EXCEPTION WHEN insufficient_privilege THEN
      failed := true;
    END;
    ASSERT failed, 'FAIL: anon MUST have NO SELECT grant on public.' || tbl;
  END LOOP;

  failed := false;
  BEGIN
    PERFORM public.is_approved_admin();
  EXCEPTION WHEN insufficient_privilege THEN
    failed := true;
  END;
  ASSERT failed, 'FAIL: anon MUST NOT be able to execute is_approved_admin()';

  failed := false;
  BEGIN
    PERFORM public.restore_site_tracker_data('{}'::jsonb);
  EXCEPTION WHEN insufficient_privilege THEN
    failed := true;
  END;
  ASSERT failed, 'FAIL: anon MUST NOT be able to execute restore_site_tracker_data()';

  -- -----------------------------------------------------------------
  -- TEST 2: AUTHENTICATED PENDING USER (u6) sees ZERO rows everywhere
  -- -----------------------------------------------------------------
  SET LOCAL ROLE authenticated;

  PERFORM set_config('request.jwt.claim.sub', u6::text, true);
  SELECT count(*) INTO cnt FROM public.projects;
  ASSERT cnt = 0, 'FAIL: Pending user MUST NOT see projects';
  SELECT count(*) INTO cnt FROM public.section_floors;
  ASSERT cnt = 0, 'FAIL: Pending user MUST NOT see section_floors';
  SELECT count(*) INTO cnt FROM public.work_types;
  ASSERT cnt = 0, 'FAIL: Pending user MUST NOT see work_types';
  SELECT count(*) INTO cnt FROM public.money_in;
  ASSERT cnt = 0, 'FAIL: Pending user MUST NOT see money_in';
  SELECT count(*) INTO cnt FROM public.money_out;
  ASSERT cnt = 0, 'FAIL: Pending user MUST NOT see money_out';

  failed := false;
  BEGIN
    PERFORM public.restore_site_tracker_data('{}'::jsonb);
  EXCEPTION WHEN OTHERS THEN
    failed := true;
  END;
  ASSERT failed, 'FAIL: Pending user MUST NOT execute restore_site_tracker_data()';

  -- -----------------------------------------------------------------
  -- TEST 3: AUTHENTICATED APPROVED ADMIN (u2) has full GRANT + RLS access
  -- -----------------------------------------------------------------
  PERFORM set_config('request.jwt.claim.sub', u2::text, true);

  SELECT count(*) INTO cnt FROM public.projects WHERE id = proj_id;
  ASSERT cnt = 1, 'FAIL: Approved Admin must see projects';
  SELECT count(*) INTO cnt FROM public.section_floors WHERE id = flr_id;
  ASSERT cnt = 1, 'FAIL: Approved Admin must see section_floors';
  SELECT count(*) INTO cnt FROM public.work_types;
  ASSERT cnt >= 5, 'FAIL: Starter work_types must exist and be readable by Admin';

  -- Verify INSERT/UPDATE/DELETE grants work for Approved Admin
  INSERT INTO public.money_in (date, project_id, amount, payment_mode, note, created_by)
    VALUES (current_date, proj_id, 50000, 'UPI', 'Grant test', u2);
  UPDATE public.money_in SET note = 'Grant test updated' WHERE project_id = proj_id AND note = 'Grant test';
  DELETE FROM public.money_in WHERE project_id = proj_id AND note = 'Grant test updated';

  -- Verify trigger functions cannot be called directly via API
  failed := false;
  BEGIN
    PERFORM public.handle_new_auth_user();
  EXCEPTION WHEN insufficient_privilege THEN
    failed := true;
  END;
  ASSERT failed, 'FAIL: authenticated MUST NOT directly execute trigger function handle_new_auth_user()';

  RAISE NOTICE 'ALL V4 GRANTS, ANON BLOCK, RLS & MAX-5-USERS TESTS PASSED!';
END;
$$;

ROLLBACK;
