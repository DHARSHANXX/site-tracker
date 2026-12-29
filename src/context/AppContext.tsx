import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  STARTER_WORK_TYPES,
  type AppUser,
  type BackupCounts,
  type ExpenseCategory,
  type MoneyInEntry,
  type MoneyOutEntry,
  type PageId,
  type ParsedBackup,
  type PaymentMode,
  type Project,
  type ProjectSection,
  type ProjectStatus,
  type ProjectSummary,
  type SectionFloor,
  type ToastMessage,
  type UserStatus,
  type WorkTypeItem,
} from '../types';
import {
  computeProjectSummaries,
  formatDateDDMMYYYY,
  generateId,
  triggerDownload,
} from '../lib/format';
import { isApprovedAdmin, validateUserStatusChange } from '../lib/permissions';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { buildSampleData, generateSampleBillBlob } from '../lib/sampleData';
import {
  clearAllDemoPhotos,
  deleteDemoPhoto,
  getDemoPhoto,
  listDemoPhotoPaths,
  saveDemoPhoto,
} from '../lib/photoDb';
import { buildBackupZip, runSafeRestore } from '../lib/backup';

const DEMO_STORAGE_KEY = 'site-tracker-demo-db-v3';
const DEMO_SESSION_KEY = 'site-tracker-demo-user-id-v3';
const THEME_STORAGE_KEY = 'site-tracker-theme';

interface DemoDatabase {
  users: AppUser[];
  projects: Project[];
  sections: ProjectSection[];
  floors: SectionFloor[];
  workTypes: WorkTypeItem[];
  moneyIn: MoneyInEntry[];
  moneyOut: MoneyOutEntry[];
  lastBackupAt: string | null;
}

/** Loads existing local Demo DB safely — NEVER deletes any expenses when removing stages! */
function loadDemoDb(): DemoDatabase {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoDatabase>;
      if (Array.isArray(parsed.projects) && Array.isArray(parsed.moneyOut)) {
        return {
          users: parsed.users ?? [],
          projects: parsed.projects,
          sections: parsed.sections ?? [],
          floors: parsed.floors ?? [],
          workTypes: parsed.workTypes ?? [],
          moneyIn: parsed.moneyIn ?? [],
          moneyOut: parsed.moneyOut,
          lastBackupAt: parsed.lastBackupAt ?? null,
        };
      }
    }
  } catch {
    // ignore corrupt localStorage
  }
  const fresh = buildSampleData();
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(fresh));
  return fresh;
}

const EMPTY_DEMO_DB: DemoDatabase = {
  users: [],
  projects: [],
  sections: [],
  floors: [],
  workTypes: [],
  moneyIn: [],
  moneyOut: [],
  lastBackupAt: null,
};

function saveDemoDb(db: DemoDatabase): void {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
}

async function seedDemoPhotosIfNeeded(): Promise<void> {
  const existing = await listDemoPhotoPaths();
  if (existing.length > 0) return;

  const todayStr = formatDateDDMMYYYY(new Date().toISOString());
  const cementBlob = await generateSampleBillBlob(
    'Sri Balaji Hardware',
    'SBH-4082',
    'GF Plastering River Sand & Cement',
    'Rs. 1,12,000',
    todayStr
  );
  const jcbBlob = await generateSampleBillBlob(
    'Lakshmi Quarry Supplies',
    'LQ-319',
    'Hollow Blocks, River Sand & Cement',
    'Rs. 1,65,000',
    '18-11-2026'
  );
  const plyBlob = await generateSampleBillBlob(
    'Prime Interiors Depot',
    'PID-882',
    'GF Italian Marble Finish Tiles & Grout',
    'Rs. 2,10,000',
    '13-12-2026'
  );

  await saveDemoPhoto('demo-admin-001/sample-cement-bill.jpg', cementBlob);
  await saveDemoPhoto('demo-admin-001/sample-jcb-bill.jpg', jcbBlob);
  await saveDemoPhoto('demo-admin-001/sample-plywood-bill.jpg', plyBlob);
}

export interface FloorDraft {
  id?: string;
  name: string;
  area_sqft: number;
}

export interface BulkExpenseInputRow {
  date: string;
  project_id: string;
  section_id: string;
  floor_id: string;
  category: ExpenseCategory;
  work_type: string;
  description: string;
  amount: number;
  paid_to: string;
  payment_mode: PaymentMode;
  photoBlob?: Blob | null;
}

interface AppContextValue {
  mode: 'live' | 'demo';
  loading: boolean;
  darkMode: boolean;
  toggleDarkMode: () => void;

  // Auth & Team (Max 5 approved Admins)
  currentUser: AppUser | null;
  demoUsers: AppUser[];
  teamUsers: AppUser[];
  signInLive: (email: string, password: string) => Promise<void>;
  signUpLive: (email: string, password: string, fullName: string) => Promise<void>;
  signInDemo: (userId: string) => void;
  signOut: () => Promise<void>;
  updateTeamUserStatus: (userId: string, status: UserStatus) => Promise<void>;

  // Navigation
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  selectedProjectId: string | null;
  openProjectDetail: (projectId: string) => void;

  // Data
  projects: Project[];
  sections: ProjectSection[];
  floors: SectionFloor[];
  workTypes: WorkTypeItem[];
  workTypeNames: string[];
  projectSummaries: ProjectSummary[];
  moneyIn: MoneyInEntry[];
  moneyOut: MoneyOutEntry[];
  lastBackupAt: string | null;
  currentCounts: BackupCounts;

  // Project CRUD
  saveProject: (input: {
    id?: string;
    name: string;
    client_name: string;
    main_agreed_amount?: number;
    status: ProjectStatus;
    initialFloors?: FloorDraft[];
  }) => Promise<string>;
  deleteProject: (id: string) => Promise<void>;

  // Section CRUD
  saveSection: (input: {
    id?: string;
    project_id: string;
    name: string;
    agreed_amount: number;
    floors?: FloorDraft[];
  }) => Promise<string>;
  deleteSection: (id: string) => Promise<void>;

  // Floor CRUD
  saveFloor: (input: { id?: string; section_id: string; name: string; area_sqft: number }) => Promise<string>;
  deleteFloor: (floorId: string) => Promise<void>;

  // Work Types
  rememberWorkType: (name: string) => Promise<void>;

  // Money In CRUD
  saveMoneyIn: (input: {
    id?: string;
    date: string;
    project_id: string;
    amount: number;
    payment_mode: PaymentMode;
    note: string;
  }) => Promise<void>;
  deleteMoneyIn: (id: string) => Promise<void>;

  // Money Out CRUD
  saveMoneyOut: (input: {
    id?: string;
    date: string;
    project_id: string;
    section_id: string;
    floor_id: string;
    category: ExpenseCategory;
    work_type: string;
    description: string;
    amount: number;
    paid_to: string;
    payment_mode: PaymentMode;
    photoBlob?: Blob | null;
    removePhoto?: boolean;
  }) => Promise<void>;
  saveMoneyOutBatch: (rows: BulkExpenseInputRow[]) => Promise<number>;
  deleteMoneyOut: (entry: MoneyOutEntry) => Promise<void>;
  getBillPhotoUrl: (photoPath: string | null) => Promise<string | null>;

  // Backup & Restore
  downloadBackupNow: () => Promise<{ filename: string; photoCount: number }>;
  restoreFromBackup: (backup: ParsedBackup) => Promise<{ safetyFilename: string }>;
  resetDemoData: () => Promise<void>;

  // Toasts & modals
  toasts: ToastMessage[];
  showToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
  teamModalOpen: boolean;
  setTeamModalOpen: (open: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const mode: 'live' | 'demo' = isSupabaseConfigured || import.meta.env.PROD ? 'live' : 'demo';

  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved) return saved === 'dark';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [teamModalOpen, setTeamModalOpen] = useState(false);

  const [demoDb, setDemoDb] = useState<DemoDatabase>(() =>
    mode === 'demo' ? loadDemoDb() : EMPTY_DEMO_DB
  );
  const [liveTeamUsers, setLiveTeamUsers] = useState<AppUser[]>([]);
  const [liveProjects, setLiveProjects] = useState<Project[]>([]);
  const [liveSections, setLiveSections] = useState<ProjectSection[]>([]);
  const [liveFloors, setLiveFloors] = useState<SectionFloor[]>([]);
  const [liveWorkTypes, setLiveWorkTypes] = useState<WorkTypeItem[]>([]);
  const [liveMoneyIn, setLiveMoneyIn] = useState<MoneyInEntry[]>([]);
  const [liveMoneyOut, setLiveMoneyOut] = useState<MoneyOutEntry[]>([]);
  const [liveLastBackupAt, setLiveLastBackupAt] = useState<string | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const photoUrlCache = useRef<Map<string, string>>(new Map());

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = generateId();
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => setDarkMode((d) => !d), []);

  const clearPhotoUrlCache = useCallback(() => {
    for (const url of photoUrlCache.current.values()) {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    }
    photoUrlCache.current.clear();
  }, []);

  const openProjectDetail = useCallback((projectId: string) => {
    setSelectedProjectId(projectId);
    setActivePage('project-detail');
  }, []);

  const refreshLiveData = useCallback(async (user: AppUser) => {
    const client = supabase;
    if (!client || !isApprovedAdmin(user)) {
      setLiveProjects([]);
      setLiveSections([]);
      setLiveFloors([]);
      setLiveWorkTypes([]);
      setLiveMoneyIn([]);
      setLiveMoneyOut([]);
      setLiveTeamUsers([]);
      setLiveLastBackupAt(null);
      return;
    }

    const [projRes, secRes, flrRes, wtRes, inRes, outRes, usersRes, settingsRes] =
      await Promise.all([
        client.from('projects').select('*').order('created_at', { ascending: false }),
        client.from('project_sections').select('*').order('sort_order', { ascending: true }),
        client.from('section_floors').select('*').order('sort_order', { ascending: true }),
        client.from('work_types').select('*').order('created_at', { ascending: true }),
        client.from('money_in').select('*').order('date', { ascending: false }),
        client
          .from('money_out')
          .select('*')
          .order('date', { ascending: false })
          .order('created_at', { ascending: false }),
        client.from('app_users').select('*').order('created_at', { ascending: true }),
        client.from('app_settings').select('value').eq('key', 'last_backup_at').maybeSingle(),
      ]);

    if (projRes.data) setLiveProjects(projRes.data as Project[]);
    if (secRes.data) setLiveSections(secRes.data as ProjectSection[]);
    if (flrRes.data) setLiveFloors(flrRes.data as SectionFloor[]);
    if (wtRes.data) setLiveWorkTypes(wtRes.data as WorkTypeItem[]);
    if (inRes.data) setLiveMoneyIn(inRes.data as MoneyInEntry[]);
    if (outRes.data) setLiveMoneyOut(outRes.data as MoneyOutEntry[]);
    if (usersRes.data) setLiveTeamUsers(usersRes.data as AppUser[]);
    setLiveLastBackupAt(typeof settingsRes.data?.value === 'string' ? settingsRes.data.value : null);
  }, []);

  const loadLiveProfile = useCallback(async (authUserId: string) => {
    const client = supabase;
    if (!client) return null;
    const { data, error } = await client
      .from('app_users')
      .select('*')
      .eq('user_id', authUserId)
      .maybeSingle();
    if (error || !data) return null;
    return data as AppUser;
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      if (mode === 'demo') {
        await seedDemoPhotosIfNeeded();
        const db = loadDemoDb();
        setDemoDb(db);
        const savedId = localStorage.getItem(DEMO_SESSION_KEY);
        if (savedId) {
          const found = db.users.find((u) => u.user_id === savedId) ?? null;
          if (active) setCurrentUser(found);
        }
        if (active) setLoading(false);
        return;
      }

      const client = supabase;
      if (!client) {
        if (active) setLoading(false);
        return;
      }

      const { data } = await client.auth.getSession();
      if (data.session?.user) {
        const profile = await loadLiveProfile(data.session.user.id);
        if (active) {
          setCurrentUser(profile);
          if (profile) await refreshLiveData(profile);
        }
      }
      if (active) setLoading(false);

      const { data: listener } = client.auth.onAuthStateChange(async (_event, session) => {
        if (!session?.user) {
          clearPhotoUrlCache();
          setCurrentUser(null);
          setLiveProjects([]);
          setLiveSections([]);
          setLiveFloors([]);
          setLiveWorkTypes([]);
          setLiveMoneyIn([]);
          setLiveMoneyOut([]);
          setLiveTeamUsers([]);
          setLiveLastBackupAt(null);
          return;
        }
        const profile = await loadLiveProfile(session.user.id);
        setCurrentUser(profile);
        if (profile) await refreshLiveData(profile);
      });

      return () => {
        listener.subscription.unsubscribe();
      };
    }

    const cleanupPromise = init();
    return () => {
      active = false;
      cleanupPromise.then((c) => {
        if (typeof c === 'function') c();
      });
    };
  }, [mode, loadLiveProfile, refreshLiveData, clearPhotoUrlCache]);

  // Realtime sync in Live Supabase mode
  useEffect(() => {
    const client = supabase;
    if (mode !== 'live' || !client || !currentUser || !isApprovedAdmin(currentUser)) return;

    const channel = client
      .channel('site-tracker-v4-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, () => refreshLiveData(currentUser))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'project_sections' }, () => refreshLiveData(currentUser))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'section_floors' }, () => refreshLiveData(currentUser))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'work_types' }, () => refreshLiveData(currentUser))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'money_in' }, () => refreshLiveData(currentUser))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'money_out' }, () => refreshLiveData(currentUser))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'app_settings' }, () => refreshLiveData(currentUser))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'app_users' }, () => {
        loadLiveProfile(currentUser.user_id).then((updated) => {
          if (updated) {
            setCurrentUser(updated);
            refreshLiveData(updated);
          }
        });
      })
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [mode, currentUser, refreshLiveData, loadLiveProfile]);

  const approved = isApprovedAdmin(currentUser);
  const projects = useMemo(() => (approved ? (mode === 'live' ? liveProjects : demoDb.projects) : []), [approved, mode, liveProjects, demoDb.projects]);
  const sections = useMemo(() => (approved ? (mode === 'live' ? liveSections : demoDb.sections) : []), [approved, mode, liveSections, demoDb.sections]);
  const floors = useMemo(() => (approved ? (mode === 'live' ? liveFloors : demoDb.floors) : []), [approved, mode, liveFloors, demoDb.floors]);
  const workTypes = useMemo(() => (approved ? (mode === 'live' ? liveWorkTypes : demoDb.workTypes) : []), [approved, mode, liveWorkTypes, demoDb.workTypes]);
  const moneyIn = useMemo(() => (approved ? (mode === 'live' ? liveMoneyIn : demoDb.moneyIn) : []), [approved, mode, liveMoneyIn, demoDb.moneyIn]);
  const moneyOut = useMemo(() => (approved ? (mode === 'live' ? liveMoneyOut : demoDb.moneyOut) : []), [approved, mode, liveMoneyOut, demoDb.moneyOut]);
  const teamUsers = useMemo(() => (approved ? (mode === 'live' ? liveTeamUsers : demoDb.users) : []), [approved, mode, liveTeamUsers, demoDb.users]);
  const lastBackupAt = useMemo(() => (approved ? (mode === 'live' ? liveLastBackupAt : demoDb.lastBackupAt) : null), [approved, mode, liveLastBackupAt, demoDb.lastBackupAt]);

  const workTypeNames = useMemo(() => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const wt of [...STARTER_WORK_TYPES, ...workTypes.map((w) => w.name)]) {
      const clean = wt.trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        result.push(clean);
      }
    }
    return result;
  }, [workTypes]);

  const projectSummaries = useMemo<ProjectSummary[]>(() => {
    if (!approved) return [];
    return computeProjectSummaries(projects, sections, floors, moneyIn, moneyOut);
  }, [approved, projects, sections, floors, moneyIn, moneyOut]);

  const currentCounts = useMemo<BackupCounts>(() => ({
    projects: projects.length,
    sections: sections.length,
    floors: floors.length,
    work_types: workTypeNames.length,
    money_in: moneyIn.length,
    money_out: moneyOut.length,
    photos: moneyOut.filter((e) => Boolean(e.bill_photo_path)).length,
  }), [projects, sections, floors, workTypeNames, moneyIn, moneyOut]);

  const signInLive = useCallback(
    async (email: string, password: string) => {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      if (data.user) {
        const profile = await loadLiveProfile(data.user.id);
        setCurrentUser(profile);
        if (profile) await refreshLiveData(profile);
      }
    },
    [loadLiveProfile, refreshLiveData]
  );

  const signUpLive = useCallback(async (email: string, password: string, fullName: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (error) throw new Error(error.message);
    if (data.user && !data.session) {
      throw new Error('Account created! Please check your email to confirm, then sign in.');
    }
  }, []);

  const signInDemo = useCallback(
    (userId: string) => {
      const db = loadDemoDb();
      setDemoDb(db);
      const user = db.users.find((u) => u.user_id === userId) ?? null;
      if (!user) return;
      clearPhotoUrlCache();
      localStorage.setItem(DEMO_SESSION_KEY, user.user_id);
      setCurrentUser(user);
      setActivePage('dashboard');
      showToast('info', `Signed in as ${user.full_name}`);
    },
    [clearPhotoUrlCache, showToast]
  );

  const signOut = useCallback(async () => {
    clearPhotoUrlCache();
    setTeamModalOpen(false);
    if (mode === 'live' && supabase) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem(DEMO_SESSION_KEY);
    }
    setCurrentUser(null);
  }, [mode, clearPhotoUrlCache]);

  const updateTeamUserStatus = useCallback(
    async (userId: string, status: UserStatus) => {
      if (!isApprovedAdmin(currentUser)) throw new Error('Not authorized.');
      const targetList = mode === 'live' ? liveTeamUsers : demoDb.users;
      const check = validateUserStatusChange(targetList, userId, status);
      if (!check.allowed) throw new Error(check.reason ?? 'Cannot update user status.');

      if (mode === 'live' && supabase) {
        const { error } = await supabase.from('app_users').update({ status }).eq('user_id', userId);
        if (error) throw new Error(error.message);
        await refreshLiveData(currentUser!);
      } else {
        const nextUsers = demoDb.users.map((u) => (u.user_id === userId ? { ...u, status } : u));
        const nextDb = { ...demoDb, users: nextUsers };
        saveDemoDb(nextDb);
        setDemoDb(nextDb);
        if (currentUser?.user_id === userId) setCurrentUser({ ...currentUser, status });
      }
      const target = targetList.find((u) => u.user_id === userId);
      showToast('success', `${target?.full_name ?? 'User'} is now ${status}.`);
    },
    [currentUser, mode, liveTeamUsers, demoDb, refreshLiveData, showToast]
  );

  const rememberWorkTypeNamesBatch = useCallback(
    async (names: string[]) => {
      const cleanList = Array.from(new Set(names.map((n) => n.trim()).filter((n) => n.length > 0)));
      if (cleanList.length === 0) return;

      const existingLower = new Set(
        (mode === 'live' ? liveWorkTypes : demoDb.workTypes).map((w) => w.name.trim().toLowerCase())
      );
      const toAdd = cleanList.filter((n) => !existingLower.has(n.toLowerCase()));
      if (toAdd.length === 0) return;

      const nowIso = new Date().toISOString();
      if (mode === 'live' && supabase) {
        await supabase.from('work_types').insert(toAdd.map((name) => ({ name })));
      } else {
        const additions: WorkTypeItem[] = toAdd.map((name) => ({ id: generateId(), name, created_at: nowIso }));
        const nextDb = { ...demoDb, workTypes: [...demoDb.workTypes, ...additions] };
        saveDemoDb(nextDb);
        setDemoDb(nextDb);
      }
    },
    [mode, liveWorkTypes, demoDb]
  );

  const rememberWorkType = useCallback(
    async (name: string) => {
      await rememberWorkTypeNamesBatch([name]);
    },
    [rememberWorkTypeNamesBatch]
  );

  const syncFloorsForSection = useCallback(
    async (sectionId: string, drafts: FloorDraft[], existingDb?: DemoDatabase): Promise<DemoDatabase | null> => {
      const nowIso = new Date().toISOString();
      const cleaned = drafts.filter((d) => d.name.trim().length > 0 && d.name.trim().toLowerCase() !== 'common');

      if (mode === 'live' && supabase) {
        const existingSectionFloors = liveFloors.filter((f) => f.section_id === sectionId);
        let commonFloor = existingSectionFloors.find((f) => f.is_common);
        if (!commonFloor) {
          const { data } = await supabase
            .from('section_floors')
            .insert({ section_id: sectionId, name: 'Common', area_sqft: 0, is_common: true, sort_order: 999 })
            .select()
            .single();
          commonFloor = data as SectionFloor | undefined;
        }

        const keepIds = new Set(cleaned.map((d) => d.id).filter(Boolean));
        const toDelete = existingSectionFloors.filter((f) => !f.is_common && !keepIds.has(f.id));
        for (const rem of toDelete) {
          if (commonFloor) {
            await supabase.from('money_out').update({ floor_id: commonFloor.id }).eq('floor_id', rem.id);
          }
          await supabase.from('section_floors').delete().eq('id', rem.id);
        }

        for (let i = 0; i < cleaned.length; i++) {
          const d = cleaned[i];
          if (d.id) {
            await supabase
              .from('section_floors')
              .update({
                name: d.name.trim(),
                area_sqft: Math.max(0, Number(d.area_sqft || 0)),
                sort_order: i,
                updated_at: nowIso,
              })
              .eq('id', d.id);
          } else {
            await supabase.from('section_floors').insert({
              id: generateId(),
              section_id: sectionId,
              name: d.name.trim(),
              area_sqft: Math.max(0, Number(d.area_sqft || 0)),
              is_common: false,
              sort_order: i,
              created_at: nowIso,
              updated_at: nowIso,
            });
          }
        }
        return null;
      }

      const db = existingDb ?? demoDb;
      let nextFloors = [...db.floors];
      let nextMoneyOut = [...db.moneyOut];
      let commonFloor = nextFloors.find((f) => f.section_id === sectionId && f.is_common);
      if (!commonFloor) {
        commonFloor = {
          id: generateId(),
          section_id: sectionId,
          name: 'Common',
          area_sqft: 0,
          is_common: true,
          sort_order: 999,
          created_at: nowIso,
          updated_at: nowIso,
        };
        nextFloors.push(commonFloor);
      }

      const keepIds = new Set(cleaned.map((d) => d.id).filter(Boolean));
      const removedIds = new Set(
        nextFloors
          .filter((f) => f.section_id === sectionId && !f.is_common && !keepIds.has(f.id))
          .map((f) => f.id)
      );
      if (removedIds.size > 0) {
        nextFloors = nextFloors.filter((f) => !removedIds.has(f.id));
        nextMoneyOut = nextMoneyOut.map((e) =>
          e.floor_id && removedIds.has(e.floor_id) ? { ...e, floor_id: commonFloor!.id } : e
        );
      }

      for (let i = 0; i < cleaned.length; i++) {
        const d = cleaned[i];
        if (d.id) {
          nextFloors = nextFloors.map((f) =>
            f.id === d.id
              ? { ...f, name: d.name.trim(), area_sqft: Math.max(0, Number(d.area_sqft || 0)), sort_order: i, updated_at: nowIso }
              : f
          );
        } else {
          nextFloors.push({
            id: generateId(),
            section_id: sectionId,
            name: d.name.trim(),
            area_sqft: Math.max(0, Number(d.area_sqft || 0)),
            is_common: false,
            sort_order: i,
            created_at: nowIso,
            updated_at: nowIso,
          });
        }
      }

      return { ...db, floors: nextFloors, moneyOut: nextMoneyOut };
    },
    [mode, liveFloors, demoDb]
  );

  const saveProject = useCallback(
    async (input: {
      id?: string;
      name: string;
      client_name: string;
      main_agreed_amount?: number;
      status: ProjectStatus;
      initialFloors?: FloorDraft[];
    }) => {
      if (!isApprovedAdmin(currentUser)) throw new Error('Not authorized.');
      const nowIso = new Date().toISOString();
      const id = input.id ?? generateId();
      const isNew = !input.id;

      if (mode === 'live' && supabase) {
        if (isNew) {
          const { error } = await supabase.from('projects').insert({
            id,
            name: input.name.trim(),
            client_name: input.client_name.trim(),
            status: input.status,
            created_at: nowIso,
            updated_at: nowIso,
          });
          if (error) throw new Error(error.message);

          const mainSecId = generateId();
          const { error: secErr } = await supabase.from('project_sections').insert({
            id: mainSecId,
            project_id: id,
            name: 'Main Building',
            agreed_amount: Math.max(0, Number(input.main_agreed_amount ?? 0)),
            sort_order: 0,
            created_at: nowIso,
            updated_at: nowIso,
          });
          if (secErr) throw new Error(secErr.message);

          await syncFloorsForSection(mainSecId, input.initialFloors ?? []);
        } else {
          const { error } = await supabase
            .from('projects')
            .update({
              name: input.name.trim(),
              client_name: input.client_name.trim(),
              status: input.status,
              updated_at: nowIso,
            })
            .eq('id', id);
          if (error) throw new Error(error.message);

          if (input.initialFloors) {
            const mainSec =
              liveSections.find((s) => s.project_id === id && s.name.toLowerCase() === 'main building') ??
              liveSections.find((s) => s.project_id === id);
            if (mainSec) await syncFloorsForSection(mainSec.id, input.initialFloors);
          }
        }
        await refreshLiveData(currentUser!);
      } else {
        let nextDb: DemoDatabase = { ...demoDb };
        if (isNew) {
          const mainSecId = generateId();
          nextDb = {
            ...nextDb,
            projects: [
              { id, name: input.name.trim(), client_name: input.client_name.trim(), status: input.status, created_at: nowIso, updated_at: nowIso },
              ...nextDb.projects,
            ],
            sections: [
              ...nextDb.sections,
              { id: mainSecId, project_id: id, name: 'Main Building', agreed_amount: Math.max(0, Number(input.main_agreed_amount ?? 0)), sort_order: 0, created_at: nowIso, updated_at: nowIso },
            ],
          };
          const synced = await syncFloorsForSection(mainSecId, input.initialFloors ?? [], nextDb);
          if (synced) nextDb = synced;
        } else {
          nextDb = {
            ...nextDb,
            projects: nextDb.projects.map((p) =>
              p.id === id ? { ...p, name: input.name.trim(), client_name: input.client_name.trim(), status: input.status, updated_at: nowIso } : p
            ),
          };
          if (input.initialFloors) {
            const mainSec =
              nextDb.sections.find((s) => s.project_id === id && s.name.toLowerCase() === 'main building') ??
              nextDb.sections.find((s) => s.project_id === id);
            if (mainSec) {
              const synced = await syncFloorsForSection(mainSec.id, input.initialFloors, nextDb);
              if (synced) nextDb = synced;
            }
          }
        }
        saveDemoDb(nextDb);
        setDemoDb(nextDb);
      }

      showToast('success', isNew ? 'Project created with Main Building & floors' : 'Project updated');
      return id;
    },
    [currentUser, mode, demoDb, liveSections, syncFloorsForSection, refreshLiveData, showToast]
  );

  const deleteProject = useCallback(
    async (id: string) => {
      if (!isApprovedAdmin(currentUser)) throw new Error('Not authorized.');
      if (mode === 'live' && supabase) {
        const { error } = await supabase.from('projects').delete().eq('id', id);
        if (error) throw new Error(error.message);
        await refreshLiveData(currentUser!);
      } else {
        const secIds = new Set(demoDb.sections.filter((s) => s.project_id === id).map((s) => s.id));
        const nextDb: DemoDatabase = {
          ...demoDb,
          projects: demoDb.projects.filter((p) => p.id !== id),
          sections: demoDb.sections.filter((s) => s.project_id !== id),
          floors: demoDb.floors.filter((f) => !secIds.has(f.section_id)),
          moneyIn: demoDb.moneyIn.filter((m) => m.project_id !== id),
          moneyOut: demoDb.moneyOut.filter((m) => m.project_id !== id),
        };
        saveDemoDb(nextDb);
        setDemoDb(nextDb);
      }
      if (selectedProjectId === id) {
        setSelectedProjectId(null);
        setActivePage('projects');
      }
      showToast('success', 'Project deleted');
    },
    [currentUser, mode, demoDb, refreshLiveData, selectedProjectId, showToast]
  );

  const saveSection = useCallback(
    async (input: { id?: string; project_id: string; name: string; agreed_amount: number; floors?: FloorDraft[] }) => {
      if (!isApprovedAdmin(currentUser)) throw new Error('Not authorized.');
      const nowIso = new Date().toISOString();
      const id = input.id ?? generateId();
      const isNew = !input.id;

      if (mode === 'live' && supabase) {
        if (isNew) {
          const existingCount = liveSections.filter((s) => s.project_id === input.project_id).length;
          const { error } = await supabase.from('project_sections').insert({
            id,
            project_id: input.project_id,
            name: input.name.trim(),
            agreed_amount: Math.max(0, Number(input.agreed_amount)),
            sort_order: existingCount,
            created_at: nowIso,
            updated_at: nowIso,
          });
          if (error) throw new Error(error.message);
        } else {
          const { error } = await supabase
            .from('project_sections')
            .update({ name: input.name.trim(), agreed_amount: Math.max(0, Number(input.agreed_amount)), updated_at: nowIso })
            .eq('id', id);
          if (error) throw new Error(error.message);
        }
        await syncFloorsForSection(id, input.floors ?? []);
        await refreshLiveData(currentUser!);
      } else {
        let nextDb: DemoDatabase = {
          ...demoDb,
          sections: isNew
            ? [
                ...demoDb.sections,
                { id, project_id: input.project_id, name: input.name.trim(), agreed_amount: Math.max(0, Number(input.agreed_amount)), sort_order: demoDb.sections.filter((s) => s.project_id === input.project_id).length, created_at: nowIso, updated_at: nowIso },
              ]
            : demoDb.sections.map((s) =>
                s.id === id ? { ...s, name: input.name.trim(), agreed_amount: Math.max(0, Number(input.agreed_amount)), updated_at: nowIso } : s
              ),
        };
        if (input.floors !== undefined || isNew) {
          const synced = await syncFloorsForSection(id, input.floors ?? [], nextDb);
          if (synced) nextDb = synced;
        }
        saveDemoDb(nextDb);
        setDemoDb(nextDb);
      }

      showToast('success', isNew ? `Section "${input.name.trim()}" added` : 'Section updated');
      return id;
    },
    [currentUser, mode, liveSections, demoDb, syncFloorsForSection, refreshLiveData, showToast]
  );

  const deleteSection = useCallback(
    async (id: string) => {
      if (!isApprovedAdmin(currentUser)) throw new Error('Not authorized.');
      const targetList = mode === 'live' ? liveSections : demoDb.sections;
      const target = targetList.find((s) => s.id === id);
      if (!target) throw new Error('Section not found.');
      if (targetList.filter((s) => s.project_id === target.project_id).length <= 1) {
        throw new Error('A project must have at least one section.');
      }

      if (mode === 'live' && supabase) {
        const { error } = await supabase.from('project_sections').delete().eq('id', id);
        if (error) throw new Error(error.message);
        await refreshLiveData(currentUser!);
      } else {
        const nextDb: DemoDatabase = {
          ...demoDb,
          sections: demoDb.sections.filter((s) => s.id !== id),
          floors: demoDb.floors.filter((f) => f.section_id !== id),
          moneyOut: demoDb.moneyOut.filter((e) => e.section_id !== id),
        };
        saveDemoDb(nextDb);
        setDemoDb(nextDb);
      }
      showToast('success', 'Section deleted');
    },
    [currentUser, mode, liveSections, demoDb, refreshLiveData, showToast]
  );

  const saveFloor = useCallback(
    async (input: { id?: string; section_id: string; name: string; area_sqft: number }) => {
      if (!isApprovedAdmin(currentUser)) throw new Error('Not authorized.');
      const nowIso = new Date().toISOString();
      const id = input.id ?? generateId();
      if (mode === 'live' && supabase) {
        if (input.id) {
          const { error } = await supabase
            .from('section_floors')
            .update({ name: input.name.trim(), area_sqft: Math.max(0, Number(input.area_sqft || 0)), updated_at: nowIso })
            .eq('id', id);
          if (error) throw new Error(error.message);
        } else {
          const count = liveFloors.filter((f) => f.section_id === input.section_id && !f.is_common).length;
          const { error } = await supabase.from('section_floors').insert({
            id,
            section_id: input.section_id,
            name: input.name.trim(),
            area_sqft: Math.max(0, Number(input.area_sqft || 0)),
            is_common: false,
            sort_order: count,
            created_at: nowIso,
            updated_at: nowIso,
          });
          if (error) throw new Error(error.message);
        }
        await refreshLiveData(currentUser!);
      } else {
        const nextFloors = input.id
          ? demoDb.floors.map((f) =>
              f.id === id ? { ...f, name: input.name.trim(), area_sqft: Math.max(0, Number(input.area_sqft || 0)), updated_at: nowIso } : f
            )
          : [
              ...demoDb.floors,
              { id, section_id: input.section_id, name: input.name.trim(), area_sqft: Math.max(0, Number(input.area_sqft || 0)), is_common: false, sort_order: demoDb.floors.filter((f) => f.section_id === input.section_id && !f.is_common).length, created_at: nowIso, updated_at: nowIso },
            ];
        const nextDb = { ...demoDb, floors: nextFloors };
        saveDemoDb(nextDb);
        setDemoDb(nextDb);
      }
      return id;
    },
    [currentUser, mode, liveFloors, demoDb, refreshLiveData]
  );

  const deleteFloor = useCallback(
    async (floorId: string) => {
      if (!isApprovedAdmin(currentUser)) throw new Error('Not authorized.');
      const list = mode === 'live' ? liveFloors : demoDb.floors;
      const target = list.find((f) => f.id === floorId);
      if (!target) throw new Error('Floor not found.');
      if (target.is_common) throw new Error('The Common floor cannot be deleted.');

      const commonFloor = list.find((f) => f.section_id === target.section_id && f.is_common);
      if (mode === 'live' && supabase) {
        if (commonFloor) {
          await supabase.from('money_out').update({ floor_id: commonFloor.id }).eq('floor_id', floorId);
        }
        const { error } = await supabase.from('section_floors').delete().eq('id', floorId);
        if (error) throw new Error(error.message);
        await refreshLiveData(currentUser!);
      } else {
        const nextDb: DemoDatabase = {
          ...demoDb,
          floors: demoDb.floors.filter((f) => f.id !== floorId),
          moneyOut: demoDb.moneyOut.map((e) =>
            e.floor_id === floorId ? { ...e, floor_id: commonFloor?.id ?? null } : e
          ),
        };
        saveDemoDb(nextDb);
        setDemoDb(nextDb);
      }
      showToast('success', 'Floor deleted (existing expenses moved safely to Common)');
    },
    [currentUser, mode, liveFloors, demoDb, refreshLiveData, showToast]
  );

  const saveMoneyIn = useCallback(
    async (input: { id?: string; date: string; project_id: string; amount: number; payment_mode: PaymentMode; note: string }) => {
      if (!isApprovedAdmin(currentUser)) throw new Error('Not authorized.');
      const nowIso = new Date().toISOString();
      const id = input.id ?? generateId();

      if (mode === 'live' && supabase) {
        if (input.id) {
          const { error } = await supabase
            .from('money_in')
            .update({ date: input.date, project_id: input.project_id, amount: Number(input.amount), payment_mode: input.payment_mode, note: input.note.trim() })
            .eq('id', id);
          if (error) throw new Error(error.message);
        } else {
          const { error } = await supabase.from('money_in').insert({
            id, date: input.date, project_id: input.project_id, amount: Number(input.amount), payment_mode: input.payment_mode, note: input.note.trim(), created_by: currentUser!.user_id, created_at: nowIso,
          });
          if (error) throw new Error(error.message);
        }
        await refreshLiveData(currentUser!);
      } else {
        const entry: MoneyInEntry = { id, date: input.date, project_id: input.project_id, amount: Number(input.amount), payment_mode: input.payment_mode, note: input.note.trim(), created_by: currentUser!.user_id, created_at: nowIso };
        const nextMoneyIn = input.id
          ? demoDb.moneyIn.map((m) => (m.id === id ? { ...entry, created_at: m.created_at } : m))
          : [entry, ...demoDb.moneyIn];
        const nextDb = { ...demoDb, moneyIn: nextMoneyIn };
        saveDemoDb(nextDb);
        setDemoDb(nextDb);
      }

      showToast('success', input.id ? 'Payment updated' : 'Payment received saved');
    },
    [currentUser, mode, demoDb, refreshLiveData, showToast]
  );

  const deleteMoneyIn = useCallback(
    async (id: string) => {
      if (!isApprovedAdmin(currentUser)) throw new Error('Not authorized.');
      if (mode === 'live' && supabase) {
        const { error } = await supabase.from('money_in').delete().eq('id', id);
        if (error) throw new Error(error.message);
        await refreshLiveData(currentUser!);
      } else {
        const nextDb = { ...demoDb, moneyIn: demoDb.moneyIn.filter((m) => m.id !== id) };
        saveDemoDb(nextDb);
        setDemoDb(nextDb);
      }
      showToast('success', 'Payment deleted');
    },
    [currentUser, mode, demoDb, refreshLiveData, showToast]
  );

  const saveMoneyOut = useCallback(
    async (input: {
      id?: string;
      date: string;
      project_id: string;
      section_id: string;
      floor_id: string;
      category: ExpenseCategory;
      work_type: string;
      description: string;
      amount: number;
      paid_to: string;
      payment_mode: PaymentMode;
      photoBlob?: Blob | null;
      removePhoto?: boolean;
    }) => {
      if (!isApprovedAdmin(currentUser)) throw new Error('Not authorized.');
      const sourceList = mode === 'live' ? liveMoneyOut : demoDb.moneyOut;
      const existing = input.id ? sourceList.find((e) => e.id === input.id) : undefined;
      const nowIso = new Date().toISOString();
      const id = input.id ?? generateId();
      const cleanWorkType = input.work_type.trim();
      let billPhotoPath: string | null = existing?.bill_photo_path ?? null;

      if (input.photoBlob) {
        const newPath = `${currentUser!.user_id}/${generateId()}.jpg`;
        if (mode === 'live' && supabase) {
          const { error: upErr } = await supabase.storage
            .from('bill_photos')
            .upload(newPath, input.photoBlob, { contentType: 'image/jpeg', upsert: false });
          if (upErr) throw new Error(`Photo upload failed: ${upErr.message}`);
        } else {
          await saveDemoPhoto(newPath, input.photoBlob);
        }
        billPhotoPath = newPath;
      } else if (input.removePhoto && billPhotoPath) {
        if (mode === 'live' && supabase) {
          await supabase.storage.from('bill_photos').remove([billPhotoPath]);
        } else {
          await deleteDemoPhoto(billPhotoPath);
        }
        photoUrlCache.current.delete(billPhotoPath);
        billPhotoPath = null;
      }

      if (mode === 'live' && supabase) {
        if (existing) {
          const { error } = await supabase
            .from('money_out')
            .update({
              date: input.date, project_id: input.project_id, section_id: input.section_id, floor_id: input.floor_id || null,
              category: input.category, work_type: cleanWorkType, description: input.description.trim(), amount: Number(input.amount),
              paid_to: input.paid_to.trim(), payment_mode: input.payment_mode, bill_photo_path: billPhotoPath, updated_at: nowIso,
            })
            .eq('id', id);
          if (error) throw new Error(error.message);
        } else {
          const { error } = await supabase.from('money_out').insert({
            id, date: input.date, project_id: input.project_id, section_id: input.section_id, floor_id: input.floor_id || null,
            category: input.category, work_type: cleanWorkType, description: input.description.trim(), amount: Number(input.amount),
            paid_to: input.paid_to.trim(), payment_mode: input.payment_mode, bill_photo_path: billPhotoPath, created_by: currentUser!.user_id,
          });
          if (error) throw new Error(error.message);
        }
        if (cleanWorkType) await rememberWorkTypeNamesBatch([cleanWorkType]);
        await refreshLiveData(currentUser!);
      } else {
        const entry: MoneyOutEntry = {
          id, date: input.date, project_id: input.project_id, section_id: input.section_id, floor_id: input.floor_id || null,
          category: input.category, work_type: cleanWorkType, description: input.description.trim(), amount: Number(input.amount),
          paid_to: input.paid_to.trim(), payment_mode: input.payment_mode, bill_photo_path: billPhotoPath,
          created_by: existing ? existing.created_by : currentUser!.user_id,
          created_at: existing ? existing.created_at : nowIso,
          updated_at: nowIso,
        };
        const nextMoneyOut = existing
          ? demoDb.moneyOut.map((e) => (e.id === id ? entry : e))
          : [entry, ...demoDb.moneyOut];
        let nextWorkTypes = demoDb.workTypes;
        if (cleanWorkType && !nextWorkTypes.some((w) => w.name.trim().toLowerCase() === cleanWorkType.toLowerCase())) {
          nextWorkTypes = [...nextWorkTypes, { id: generateId(), name: cleanWorkType, created_at: nowIso }];
        }
        const nextDb = { ...demoDb, moneyOut: nextMoneyOut, workTypes: nextWorkTypes };
        saveDemoDb(nextDb);
        setDemoDb(nextDb);
      }

      showToast('success', existing ? 'Expense updated' : 'Expense saved');
    },
    [currentUser, mode, liveMoneyOut, demoDb, rememberWorkTypeNamesBatch, refreshLiveData, showToast]
  );

  const saveMoneyOutBatch = useCallback(
    async (rows: BulkExpenseInputRow[]) => {
      if (!isApprovedAdmin(currentUser)) throw new Error('Not authorized.');
      if (rows.length === 0) throw new Error('Add at least one expense row.');

      const nowIso = new Date().toISOString();
      const builtEntries: MoneyOutEntry[] = [];
      const customWtList: string[] = [];

      for (const row of rows) {
        let billPhotoPath: string | null = null;
        if (row.photoBlob) {
          const newPath = `${currentUser!.user_id}/${generateId()}.jpg`;
          if (mode === 'live' && supabase) {
            const { error: upErr } = await supabase.storage
              .from('bill_photos')
              .upload(newPath, row.photoBlob, { contentType: 'image/jpeg', upsert: false });
            if (upErr) throw new Error(`Photo upload failed: ${upErr.message}`);
          } else {
            await saveDemoPhoto(newPath, row.photoBlob);
          }
          billPhotoPath = newPath;
        }
        const cleanWt = row.work_type.trim();
        if (cleanWt) customWtList.push(cleanWt);

        builtEntries.push({
          id: generateId(),
          date: row.date,
          project_id: row.project_id,
          section_id: row.section_id,
          floor_id: row.floor_id || null,
          category: row.category,
          work_type: cleanWt,
          description: row.description.trim(),
          amount: Number(row.amount),
          paid_to: row.paid_to.trim(),
          payment_mode: row.payment_mode,
          bill_photo_path: billPhotoPath,
          created_by: currentUser!.user_id,
          created_at: nowIso,
          updated_at: nowIso,
        });
      }

      if (mode === 'live' && supabase) {
        const { error } = await supabase.from('money_out').insert(builtEntries);
        if (error) throw new Error(error.message);
        if (customWtList.length > 0) await rememberWorkTypeNamesBatch(customWtList);
        await refreshLiveData(currentUser!);
      } else {
        const existingLower = new Set(demoDb.workTypes.map((w) => w.name.trim().toLowerCase()));
        const additions: WorkTypeItem[] = [];
        for (const wt of customWtList) {
          const key = wt.toLowerCase();
          if (!existingLower.has(key)) {
            existingLower.add(key);
            additions.push({ id: generateId(), name: wt, created_at: nowIso });
          }
        }
        const nextDb = {
          ...demoDb,
          moneyOut: [...builtEntries, ...demoDb.moneyOut],
          workTypes: [...demoDb.workTypes, ...additions],
        };
        saveDemoDb(nextDb);
        setDemoDb(nextDb);
      }

      showToast('success', `Saved ${builtEntries.length} expense${builtEntries.length === 1 ? '' : 's'} at once`);
      return builtEntries.length;
    },
    [currentUser, mode, demoDb, rememberWorkTypeNamesBatch, refreshLiveData, showToast]
  );

  const deleteMoneyOut = useCallback(
    async (entry: MoneyOutEntry) => {
      if (!isApprovedAdmin(currentUser)) throw new Error('Not authorized.');
      if (mode === 'live' && supabase) {
        if (entry.bill_photo_path) {
          await supabase.storage.from('bill_photos').remove([entry.bill_photo_path]);
        }
        const { error } = await supabase.from('money_out').delete().eq('id', entry.id);
        if (error) throw new Error(error.message);
        await refreshLiveData(currentUser!);
      } else {
        if (entry.bill_photo_path) {
          await deleteDemoPhoto(entry.bill_photo_path);
          photoUrlCache.current.delete(entry.bill_photo_path);
        }
        const nextDb = { ...demoDb, moneyOut: demoDb.moneyOut.filter((e) => e.id !== entry.id) };
        saveDemoDb(nextDb);
        setDemoDb(nextDb);
      }
      showToast('success', 'Expense deleted');
    },
    [currentUser, mode, demoDb, refreshLiveData, showToast]
  );

  const getBillPhotoUrl = useCallback(
    async (photoPath: string | null): Promise<string | null> => {
      if (!photoPath || !isApprovedAdmin(currentUser)) return null;
      const cached = photoUrlCache.current.get(photoPath);
      if (cached) return cached;

      if (mode === 'live' && supabase) {
        const { data, error } = await supabase.storage.from('bill_photos').createSignedUrl(photoPath, 3600);
        if (error || !data?.signedUrl) return null;
        photoUrlCache.current.set(photoPath, data.signedUrl);
        return data.signedUrl;
      }

      const blob = await getDemoPhoto(photoPath);
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      photoUrlCache.current.set(photoPath, url);
      return url;
    },
    [currentUser, mode]
  );

  const createCurrentBackupBundle = useCallback(async () => {
    if (!isApprovedAdmin(currentUser)) throw new Error('Not authorized.');
    const exportedAtIso = new Date().toISOString();
    const photoBlobs: Record<string, Blob> = {};
    const uniquePaths = Array.from(
      new Set(moneyOut.map((e) => e.bill_photo_path).filter((p): p is string => Boolean(p)))
    );

    if (mode === 'live' && supabase) {
      for (const path of uniquePaths) {
        const { data, error } = await supabase.storage.from('bill_photos').download(path);
        if (!error && data) photoBlobs[path] = data;
      }
    } else {
      for (const path of uniquePaths) {
        const blob = await getDemoPhoto(path);
        if (blob) photoBlobs[path] = blob;
      }
    }

    return buildBackupZip(
      {
        last_backup_at: exportedAtIso,
        projects,
        project_sections: sections,
        section_floors: floors,
        work_types: workTypes,
        money_in: moneyIn,
        money_out: moneyOut,
        app_users: teamUsers,
      },
      photoBlobs,
      exportedAtIso
    );
  }, [currentUser, mode, moneyOut, projects, sections, floors, workTypes, moneyIn, teamUsers]);

  const recordLastBackupTimestamp = useCallback(
    async (iso: string) => {
      if (mode === 'live' && supabase) {
        await supabase.from('app_settings').upsert({ key: 'last_backup_at', value: iso, updated_at: iso });
        setLiveLastBackupAt(iso);
      } else {
        const nextDb = { ...demoDb, lastBackupAt: iso };
        saveDemoDb(nextDb);
        setDemoDb(nextDb);
      }
    },
    [mode, demoDb]
  );

  const downloadBackupNow = useCallback(async () => {
    const bundle = await createCurrentBackupBundle();
    triggerDownload(bundle.blob, bundle.filename);
    await recordLastBackupTimestamp(new Date().toISOString());
    showToast(
      'success',
      `Backup downloaded (${bundle.photoCount} bill photo${bundle.photoCount === 1 ? '' : 's'} included).`
    );
    return { filename: bundle.filename, photoCount: bundle.photoCount };
  }, [createCurrentBackupBundle, recordLastBackupTimestamp, showToast]);

  const restoreFromBackup = useCallback(
    async (backup: ParsedBackup) => {
      if (!isApprovedAdmin(currentUser)) throw new Error('Not authorized.');

      const result = await runSafeRestore({
        createCurrentBackup: createCurrentBackupBundle,
        applyRestore: async () => {
          const { payload, photos } = backup;

          if (mode === 'live' && supabase) {
            for (const [path, blob] of Object.entries(photos)) {
              const { error: upErr } = await supabase.storage
                .from('bill_photos')
                .upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: true });
              if (upErr) throw new Error(`Could not restore photo ${path}: ${upErr.message}`);
            }

            const { error: rpcErr } = await supabase.rpc('restore_site_tracker_data', {
              payload: {
                projects: payload.projects,
                project_sections: payload.project_sections,
                section_floors: payload.section_floors,
                work_types: payload.work_types,
                money_in: payload.money_in,
                money_out: payload.money_out,
                last_backup_at: payload.last_backup_at ?? payload.exported_at,
              },
            });
            if (rpcErr) throw new Error(rpcErr.message);
            clearPhotoUrlCache();
            await refreshLiveData(currentUser!);
          } else {
            await clearAllDemoPhotos();
            for (const [path, blob] of Object.entries(photos)) {
              await saveDemoPhoto(path, blob);
            }
            clearPhotoUrlCache();

            const nextDb: DemoDatabase = {
              users: demoDb.users,
              projects: payload.projects,
              sections: payload.project_sections,
              floors: payload.section_floors,
              workTypes: payload.work_types,
              moneyIn: payload.money_in,
              moneyOut: payload.money_out,
              lastBackupAt: payload.last_backup_at ?? payload.exported_at ?? new Date().toISOString(),
            };
            saveDemoDb(nextDb);
            setDemoDb(nextDb);
          }
        },
      });

      showToast(
        'success',
        `Safety backup saved & restored (${backup.counts.projects} projects, ${backup.counts.floors} floors, ${backup.counts.money_out} expenses).`
      );
      return result;
    },
    [currentUser, mode, demoDb, createCurrentBackupBundle, refreshLiveData, clearPhotoUrlCache, showToast]
  );

  const resetDemoData = useCallback(async () => {
    if (mode !== 'demo') return;
    await clearAllDemoPhotos();
    await seedDemoPhotosIfNeeded();
    clearPhotoUrlCache();
    const fresh = buildSampleData();
    saveDemoDb(fresh);
    setDemoDb(fresh);
    setSelectedProjectId(null);
    setActivePage('dashboard');
    showToast('info', 'Sample data reset to fresh defaults.');
  }, [mode, clearPhotoUrlCache, showToast]);

  const value: AppContextValue = {
    mode,
    loading,
    darkMode,
    toggleDarkMode,
    currentUser,
    demoUsers: demoDb.users,
    teamUsers,
    signInLive,
    signUpLive,
    signInDemo,
    signOut,
    updateTeamUserStatus,
    activePage,
    setActivePage,
    selectedProjectId,
    openProjectDetail,
    projects,
    sections,
    floors,
    workTypes,
    workTypeNames,
    projectSummaries,
    moneyIn,
    moneyOut,
    lastBackupAt,
    currentCounts,
    saveProject,
    deleteProject,
    saveSection,
    deleteSection,
    saveFloor,
    deleteFloor,
    rememberWorkType,
    saveMoneyIn,
    deleteMoneyIn,
    saveMoneyOut,
    saveMoneyOutBatch,
    deleteMoneyOut,
    getBillPhotoUrl,
    downloadBackupNow,
    restoreFromBackup,
    resetDemoData,
    toasts,
    showToast,
    dismissToast,
    teamModalOpen,
    setTeamModalOpen,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
