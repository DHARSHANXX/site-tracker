import JSZip from 'jszip';
import {
  STARTER_WORK_TYPES,
  type BackupCounts,
  type BackupPayload,
  type MoneyOutEntry,
  type ParsedBackup,
  type Project,
  type ProjectSection,
  type SectionFloor,
  type WorkTypeItem,
} from '../types';
import { formatFilenameTimestamp, generateId, triggerDownload } from './format';

/** Build a clean v4 .zip backup containing projects, sections, floors, work_types, payments, expenses & bill photos (no stages). */
export async function buildBackupZip(
  payload: Omit<BackupPayload, 'app' | 'version' | 'exported_at' | 'photo_files'>,
  photoBlobs: Record<string, Blob>,
  exportedAtIso: string = new Date().toISOString()
): Promise<{ blob: Blob; filename: string; photoCount: number }> {
  const zip = new JSZip();
  const photosFolder = zip.folder('photos');
  const photoFiles: string[] = [];

  for (const [path, blob] of Object.entries(photoBlobs)) {
    if (photosFolder && path) {
      photosFolder.file(path, blob);
      photoFiles.push(path);
    }
  }

  const fullPayload: BackupPayload = {
    app: 'site-tracker',
    version: 4,
    exported_at: exportedAtIso,
    last_backup_at: exportedAtIso,
    projects: payload.projects,
    project_sections: payload.project_sections,
    section_floors: payload.section_floors,
    work_types: payload.work_types,
    money_in: payload.money_in,
    money_out: payload.money_out,
    app_users: payload.app_users,
    photo_files: photoFiles,
  };

  zip.file('data.json', JSON.stringify(fullPayload, null, 2));

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  return {
    blob,
    filename: `site-tracker-backup-${formatFilenameTimestamp(new Date(exportedAtIso))}.zip`,
    photoCount: photoFiles.length,
  };
}

/**
 * Parse and validate ANY Site Tracker .zip backup (v4, v3, v2, and legacy v1!).
 * - v1 -> creates Main Building section + Common floor; maps old expenses safely to Common.
 * - v2 -> creates Common floor per section; maps old expenses safely to Common.
 * - v3 -> keeps all floors, work types & expenses intact; safely ignores removed section_stages.
 */
export async function parseBackupZip(
  file: File | Blob | ArrayBuffer | Uint8Array
): Promise<ParsedBackup> {
  const zip = await JSZip.loadAsync(file);
  const dataFile = zip.file('data.json');
  if (!dataFile) {
    throw new Error('This zip file is not a valid Site Tracker backup (missing data.json).');
  }

  const rawJson = await dataFile.async('string');
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(rawJson) as Record<string, unknown>;
  } catch {
    throw new Error('Backup data.json could not be read (corrupted JSON).');
  }

  if (raw.app !== 'site-tracker' || !Array.isArray(raw.projects) || !Array.isArray(raw.money_out)) {
    throw new Error('This backup file does not match the Site Tracker format.');
  }

  const originalVersion = Number(raw.version ?? (Array.isArray(raw.project_sections) ? 2 : 1));
  const nowIso = new Date().toISOString();
  let projects: Project[];
  let project_sections: ProjectSection[];
  let section_floors: SectionFloor[];
  let work_types: WorkTypeItem[];
  let money_out: MoneyOutEntry[];

  if (!Array.isArray(raw.project_sections)) {
    const legacyFin = Array.isArray(raw.project_financials)
      ? (raw.project_financials as Array<{ project_id: string; client_name?: string; agreed_amount?: number }>)
      : [];
    const finMap = new Map(legacyFin.map((f) => [f.project_id, f]));
    const mainSecByProj = new Map<string, string>();
    const commonFloorBySec = new Map<string, string>();

    projects = (raw.projects as Array<Record<string, unknown>>).map((p) => {
      const id = String(p.id);
      const fin = finMap.get(id);
      return {
        id,
        name: String(p.name ?? 'Untitled Project'),
        client_name: String(p.client_name ?? fin?.client_name ?? ''),
        status: p.status === 'completed' ? 'completed' : 'ongoing',
        created_at: String(p.created_at ?? nowIso),
        updated_at: String(p.updated_at ?? nowIso),
      };
    });

    project_sections = projects.map((p) => {
      const secId = generateId();
      mainSecByProj.set(p.id, secId);
      const fin = finMap.get(p.id);
      return {
        id: secId,
        project_id: p.id,
        name: 'Main Building',
        agreed_amount: Number(fin?.agreed_amount ?? 0),
        sort_order: 0,
        created_at: p.created_at,
        updated_at: p.updated_at,
      };
    });

    section_floors = project_sections.map((s) => {
      const flId = generateId();
      commonFloorBySec.set(s.id, flId);
      return {
        id: flId,
        section_id: s.id,
        name: 'Common',
        area_sqft: 0,
        is_common: true,
        sort_order: 999,
        created_at: s.created_at,
        updated_at: s.updated_at,
      };
    });

    money_out = (raw.money_out as Array<Record<string, unknown>>).map((e) => {
      const secId = mainSecByProj.get(String(e.project_id)) ?? project_sections[0]?.id ?? '';
      return {
        ...(e as unknown as MoneyOutEntry),
        section_id: secId,
        floor_id: commonFloorBySec.get(secId) ?? null,
        work_type: String(e.work_type ?? ''),
      };
    });
  } else {
    projects = raw.projects as Project[];
    project_sections = raw.project_sections as ProjectSection[];
    section_floors = Array.isArray(raw.section_floors)
      ? (raw.section_floors as SectionFloor[])
      : [];

    const commonBySec = new Map<string, string>();
    for (const fl of section_floors) {
      if (fl.is_common) commonBySec.set(fl.section_id, fl.id);
    }
    for (const sec of project_sections) {
      if (!commonBySec.has(sec.id)) {
        const flId = generateId();
        section_floors.push({
          id: flId,
          section_id: sec.id,
          name: 'Common',
          area_sqft: 0,
          is_common: true,
          sort_order: 999,
          created_at: sec.created_at ?? nowIso,
          updated_at: sec.updated_at ?? nowIso,
        });
        commonBySec.set(sec.id, flId);
      }
    }

    money_out = (raw.money_out as Array<Record<string, unknown>>).map((e) => ({
      ...(e as unknown as MoneyOutEntry),
      floor_id: e.floor_id
        ? String(e.floor_id)
        : commonBySec.get(String(e.section_id)) ?? null,
      work_type: String(e.work_type ?? ''),
    }));
  }

  const wtSet = new Set<string>(STARTER_WORK_TYPES.map((w) => w.toLowerCase()));
  const rawWtList: WorkTypeItem[] = Array.isArray(raw.work_types)
    ? (raw.work_types as WorkTypeItem[])
    : [];
  work_types = STARTER_WORK_TYPES.map((name) => ({
    id: generateId(),
    name,
    created_at: nowIso,
  }));
  for (const wt of rawWtList) {
    const clean = wt.name?.trim();
    if (clean && !wtSet.has(clean.toLowerCase())) {
      wtSet.add(clean.toLowerCase());
      work_types.push({ id: wt.id ?? generateId(), name: clean, created_at: wt.created_at ?? nowIso });
    }
  }

  const photos: Record<string, Blob> = {};
  const photoEntries = Object.entries(zip.files).filter(
    ([name, entry]) => name.startsWith('photos/') && !entry.dir
  );
  for (const [fullZipPath, entry] of photoEntries) {
    const cleanPath = fullZipPath.slice('photos/'.length);
    if (cleanPath) photos[cleanPath] = await entry.async('blob');
  }

  const payload: BackupPayload = {
    app: 'site-tracker',
    version: 4,
    exported_at: String(raw.exported_at ?? nowIso),
    last_backup_at: raw.last_backup_at ? String(raw.last_backup_at) : null,
    projects,
    project_sections,
    section_floors,
    work_types,
    money_in: Array.isArray(raw.money_in) ? (raw.money_in as BackupPayload['money_in']) : [],
    money_out,
    app_users: Array.isArray(raw.app_users) ? (raw.app_users as BackupPayload['app_users']) : [],
    photo_files: Object.keys(photos),
  };

  const counts: BackupCounts = {
    projects: payload.projects.length,
    sections: payload.project_sections.length,
    floors: payload.section_floors.length,
    work_types: payload.work_types.length,
    money_in: payload.money_in.length,
    money_out: payload.money_out.length,
    photos: Object.keys(photos).length,
  };

  return {
    payload,
    photos,
    counts,
    migratedFromVersion: originalVersion < 4 ? originalVersion : null,
  };
}

/**
 * Safe Restore workflow:
 * 1. ALWAYS creates and downloads a safety backup of CURRENT data + photos FIRST.
 * 2. If creating/downloading the safety backup fails, ABORTS the restore immediately.
 * 3. Only after safety backup succeeds does it call `applyRestore`.
 */
export async function runSafeRestore(options: {
  createCurrentBackup: () => Promise<{ blob: Blob; filename: string }>;
  downloadFn?: (blob: Blob, filename: string) => void;
  applyRestore: () => Promise<void>;
}): Promise<{ safetyFilename: string }> {
  const download = options.downloadFn ?? triggerDownload;
  const safety = await options.createCurrentBackup();
  const safetyFilename = safety.filename.replace(
    'site-tracker-backup-',
    'site-tracker-safety-before-restore-'
  );
  download(safety.blob, safetyFilename);
  await options.applyRestore();
  return { safetyFilename };
}
