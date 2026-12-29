import {
  STARTER_WORK_TYPES,
  type AppUser,
  type MoneyInEntry,
  type MoneyOutEntry,
  type Project,
  type ProjectSection,
  type SectionFloor,
  type WorkTypeItem,
} from '../types';
import { getDateKeyIST } from './format';

export const DEMO_USERS: AppUser[] = [
  {
    user_id: 'demo-admin-001',
    email: 'arjun@mehtabuilders.in',
    full_name: 'Arjun Mehta (Owner)',
    status: 'approved',
    created_at: new Date(Date.now() - 120 * 86400000).toISOString(),
  },
  {
    user_id: 'demo-admin-002',
    email: 'karthik@mehtabuilders.in',
    full_name: 'Karthik Rao (Partner)',
    status: 'approved',
    created_at: new Date(Date.now() - 90 * 86400000).toISOString(),
  },
  {
    user_id: 'demo-user-003',
    email: 'ramesh@mehtabuilders.in',
    full_name: 'Ramesh Kumar (Site Lead)',
    status: 'pending',
    created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
  },
  {
    user_id: 'demo-user-004',
    email: 'vikram@mehtabuilders.in',
    full_name: 'Vikram Singh (Engineer)',
    status: 'pending',
    created_at: new Date(Date.now() - 7 * 86400000).toISOString(),
  },
  {
    user_id: 'demo-user-005',
    email: 'priya@mehtabuilders.in',
    full_name: 'Priya Sharma (Architect)',
    status: 'pending',
    created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
  },
  {
    user_id: 'demo-user-006',
    email: 'deepak@mehtabuilders.in',
    full_name: 'Deepak Nair (6th User — Over Limit)',
    status: 'pending',
    created_at: new Date(Date.now() - 1 * 86400000).toISOString(),
  },
];

function daysAgoIso(days: number, hourOffset = 10): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hourOffset, 15, 0, 0);
  return d.toISOString();
}

function daysAgoYmd(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return getDateKeyIST(d);
}

export function buildSampleData(): {
  users: AppUser[];
  projects: Project[];
  sections: ProjectSection[];
  floors: SectionFloor[];
  workTypes: WorkTypeItem[];
  moneyIn: MoneyInEntry[];
  moneyOut: MoneyOutEntry[];
  lastBackupAt: string | null;
} {
  const todayYmd = daysAgoYmd(0);
  const nowIso = new Date().toISOString();

  const projects: Project[] = [
    { id: 'proj-senthil-01', name: 'Senthil Residence', client_name: 'Senthil Nathan', status: 'ongoing', created_at: daysAgoIso(110), updated_at: daysAgoIso(1) },
    { id: 'proj-skyline-02', name: 'Skyline 3BHK Interior', client_name: 'Meera Iyer', status: 'ongoing', created_at: daysAgoIso(80), updated_at: daysAgoIso(3) },
    { id: 'proj-orchid-03', name: 'Orchid Office Fit-Out', client_name: 'K. Sundaram', status: 'completed', created_at: daysAgoIso(140), updated_at: daysAgoIso(18) },
  ];

  const sections: ProjectSection[] = [
    { id: 'sec-senthil-main', project_id: 'proj-senthil-01', name: 'Main Building', agreed_amount: 4000000, sort_order: 0, created_at: daysAgoIso(110), updated_at: daysAgoIso(1) },
    { id: 'sec-senthil-wall', project_id: 'proj-senthil-01', name: 'Compound Wall', agreed_amount: 500000, sort_order: 1, created_at: daysAgoIso(80), updated_at: daysAgoIso(4) },
    { id: 'sec-senthil-int', project_id: 'proj-senthil-01', name: 'Interior', agreed_amount: 1000000, sort_order: 2, created_at: daysAgoIso(45), updated_at: daysAgoIso(2) },
    { id: 'sec-skyline-main', project_id: 'proj-skyline-02', name: 'Main Building', agreed_amount: 1850000, sort_order: 0, created_at: daysAgoIso(80), updated_at: daysAgoIso(3) },
    { id: 'sec-orchid-main', project_id: 'proj-orchid-03', name: 'Main Building', agreed_amount: 3200000, sort_order: 0, created_at: daysAgoIso(140), updated_at: daysAgoIso(18) },
  ];

  const floors: SectionFloor[] = [
    { id: 'fl-s-gf', section_id: 'sec-senthil-main', name: 'Ground', area_sqft: 1000, is_common: false, sort_order: 0, created_at: daysAgoIso(110), updated_at: daysAgoIso(110) },
    { id: 'fl-s-ff', section_id: 'sec-senthil-main', name: 'First', area_sqft: 750, is_common: false, sort_order: 1, created_at: daysAgoIso(110), updated_at: daysAgoIso(110) },
    { id: 'fl-s-cm', section_id: 'sec-senthil-main', name: 'Common', area_sqft: 0, is_common: true, sort_order: 999, created_at: daysAgoIso(110), updated_at: daysAgoIso(110) },
    { id: 'fl-sw-cm', section_id: 'sec-senthil-wall', name: 'Common', area_sqft: 0, is_common: true, sort_order: 999, created_at: daysAgoIso(80), updated_at: daysAgoIso(80) },
    { id: 'fl-si-gf', section_id: 'sec-senthil-int', name: 'Ground', area_sqft: 1000, is_common: false, sort_order: 0, created_at: daysAgoIso(45), updated_at: daysAgoIso(45) },
    { id: 'fl-si-ff', section_id: 'sec-senthil-int', name: 'First', area_sqft: 750, is_common: false, sort_order: 1, created_at: daysAgoIso(45), updated_at: daysAgoIso(45) },
    { id: 'fl-si-cm', section_id: 'sec-senthil-int', name: 'Common', area_sqft: 0, is_common: true, sort_order: 999, created_at: daysAgoIso(45), updated_at: daysAgoIso(45) },
    { id: 'fl-k-gf', section_id: 'sec-skyline-main', name: 'Ground', area_sqft: 1400, is_common: false, sort_order: 0, created_at: daysAgoIso(80), updated_at: daysAgoIso(80) },
    { id: 'fl-k-cm', section_id: 'sec-skyline-main', name: 'Common', area_sqft: 0, is_common: true, sort_order: 999, created_at: daysAgoIso(80), updated_at: daysAgoIso(80) },
    { id: 'fl-o-gf', section_id: 'sec-orchid-main', name: 'Ground', area_sqft: 1800, is_common: false, sort_order: 0, created_at: daysAgoIso(140), updated_at: daysAgoIso(140) },
    { id: 'fl-o-cm', section_id: 'sec-orchid-main', name: 'Common', area_sqft: 0, is_common: true, sort_order: 999, created_at: daysAgoIso(140), updated_at: daysAgoIso(140) },
  ];

  const workTypes: WorkTypeItem[] = STARTER_WORK_TYPES.map((name, idx) => ({
    id: `wt-${idx + 1}`,
    name,
    created_at: daysAgoIso(120),
  }));

  const moneyIn: MoneyInEntry[] = [
    { id: 'mi-01', date: daysAgoYmd(95), project_id: 'proj-senthil-01', amount: 1800000, payment_mode: 'Bank Transfer', note: 'Foundation & ground floor advance', created_by: 'demo-admin-001', created_at: daysAgoIso(95) },
    { id: 'mi-02', date: daysAgoYmd(52), project_id: 'proj-senthil-01', amount: 1200000, payment_mode: 'Cheque', note: 'First floor brickwork stage', created_by: 'demo-admin-001', created_at: daysAgoIso(52) },
    { id: 'mi-03', date: daysAgoYmd(6), project_id: 'proj-senthil-01', amount: 500000, payment_mode: 'UPI', note: 'Interior & compound wall tranche', created_by: 'demo-admin-001', created_at: daysAgoIso(6) },
    { id: 'mi-04', date: daysAgoYmd(70), project_id: 'proj-skyline-02', amount: 750000, payment_mode: 'Bank Transfer', note: 'Design advance', created_by: 'demo-admin-001', created_at: daysAgoIso(70) },
    { id: 'mi-05', date: daysAgoYmd(14), project_id: 'proj-skyline-02', amount: 450000, payment_mode: 'UPI', note: 'Tile & woodwork milestone', created_by: 'demo-admin-001', created_at: daysAgoIso(14) },
    { id: 'mi-06', date: daysAgoYmd(115), project_id: 'proj-orchid-03', amount: 2000000, payment_mode: 'Bank Transfer', note: 'Project kickoff', created_by: 'demo-admin-001', created_at: daysAgoIso(115) },
    { id: 'mi-07', date: daysAgoYmd(22), project_id: 'proj-orchid-03', amount: 1200000, payment_mode: 'Cheque', note: 'Final handover', created_by: 'demo-admin-001', created_at: daysAgoIso(22) },
  ];

  const moneyOut: MoneyOutEntry[] = [
    { id: 'mo-s1', date: daysAgoYmd(85), project_id: 'proj-senthil-01', section_id: 'sec-senthil-main', floor_id: 'fl-s-gf', category: 'Material', work_type: 'Footing', description: 'GF footing TMT steel & ready-mix concrete', amount: 420000, paid_to: 'Apex Steel Agencies', payment_mode: 'Bank Transfer', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(85), updated_at: daysAgoIso(85) },
    { id: 'mo-s2', date: daysAgoYmd(76), project_id: 'proj-senthil-01', section_id: 'sec-senthil-main', floor_id: 'fl-s-gf', category: 'Labour', work_type: 'Footing', description: 'GF footing bar bending & concrete crew', amount: 185000, paid_to: 'Raju Structural Crew', payment_mode: 'Cheque', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(76), updated_at: daysAgoIso(76) },
    { id: 'mo-s3', date: daysAgoYmd(66), project_id: 'proj-senthil-01', section_id: 'sec-senthil-main', floor_id: 'fl-s-gf', category: 'Transport', work_type: 'Filling', description: 'GF gravel & earth filling tipper loads (18 trips)', amount: 72000, paid_to: 'Ganesh Earthmovers', payment_mode: 'UPI', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(66), updated_at: daysAgoIso(66) },
    { id: 'mo-s4', date: daysAgoYmd(48), project_id: 'proj-senthil-01', section_id: 'sec-senthil-main', floor_id: 'fl-s-gf', category: 'Material', work_type: 'Brickwork', description: 'GF chamber bricks & M-sand', amount: 285000, paid_to: 'Lakshmi Brick Works', payment_mode: 'Bank Transfer', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(48), updated_at: daysAgoIso(48) },
    { id: 'mo-s5', date: daysAgoYmd(42), project_id: 'proj-senthil-01', section_id: 'sec-senthil-main', floor_id: 'fl-s-gf', category: 'Labour', work_type: 'Brickwork', description: 'GF brickwork masons weekly wages', amount: 140000, paid_to: 'Murugan Contractor', payment_mode: 'Cash', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(42), updated_at: daysAgoIso(42) },
    { id: 'mo-s6', date: daysAgoYmd(14), project_id: 'proj-senthil-01', section_id: 'sec-senthil-main', floor_id: 'fl-s-gf', category: 'Material', work_type: 'Plastering', description: 'GF plastering river sand & cement', amount: 112000, paid_to: 'Sri Balaji Hardware', payment_mode: 'UPI', bill_photo_path: 'demo-admin-001/sample-cement-bill.jpg', created_by: 'demo-admin-001', created_at: daysAgoIso(14), updated_at: daysAgoIso(14) },
    { id: 'mo-s7', date: daysAgoYmd(24), project_id: 'proj-senthil-01', section_id: 'sec-senthil-main', floor_id: 'fl-s-ff', category: 'Material', work_type: 'Brickwork', description: 'FF AAC blocks & adhesive bags', amount: 215000, paid_to: 'BuildRight Depot', payment_mode: 'Bank Transfer', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(24), updated_at: daysAgoIso(24) },
    { id: 'mo-s8', date: daysAgoYmd(16), project_id: 'proj-senthil-01', section_id: 'sec-senthil-main', floor_id: 'fl-s-ff', category: 'Labour', work_type: 'Brickwork', description: 'FF brickwork labour & lifting', amount: 96000, paid_to: 'Murugan Contractor', payment_mode: 'Cash', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(16), updated_at: daysAgoIso(16) },
    { id: 'mo-s9', date: todayYmd, project_id: 'proj-senthil-01', section_id: 'sec-senthil-main', floor_id: 'fl-s-ff', category: 'Material', work_type: 'Tile', description: 'FF vitrified floor tiles advance', amount: 145000, paid_to: 'Kajaria Showroom', payment_mode: 'UPI', bill_photo_path: null, created_by: 'demo-admin-001', created_at: nowIso, updated_at: nowIso },
    { id: 'mo-s10', date: daysAgoYmd(18), project_id: 'proj-senthil-01', section_id: 'sec-senthil-main', floor_id: 'fl-s-cm', category: 'Site Expenses', work_type: '', description: 'Temporary EB power & water tankers', amount: 38000, paid_to: 'Metro Site Services', payment_mode: 'Cash', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(18), updated_at: daysAgoIso(18) },
    { id: 'mo-s11', date: daysAgoYmd(8), project_id: 'proj-senthil-01', section_id: 'sec-senthil-main', floor_id: 'fl-s-cm', category: 'Food', work_type: '', description: 'Worker tea, breakfast & slab day lunch', amount: 14500, paid_to: 'Annapoorna Mess', payment_mode: 'Cash', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(8), updated_at: daysAgoIso(8) },
    { id: 'mo-s12', date: daysAgoYmd(3), project_id: 'proj-senthil-01', section_id: 'sec-senthil-main', floor_id: 'fl-s-cm', category: 'Miscellaneous (இதர)', work_type: '', description: 'Padlocks, rain tarpaulin & pooja items', amount: 6400, paid_to: 'Local Store', payment_mode: 'UPI', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(3), updated_at: daysAgoIso(3) },
    { id: 'mo-sw1', date: daysAgoYmd(36), project_id: 'proj-senthil-01', section_id: 'sec-senthil-wall', floor_id: 'fl-sw-cm', category: 'Material', work_type: 'Brickwork', description: 'Hollow blocks, river sand & cement', amount: 165000, paid_to: 'Lakshmi Quarry Supplies', payment_mode: 'Bank Transfer', bill_photo_path: 'demo-admin-001/sample-jcb-bill.jpg', created_by: 'demo-admin-001', created_at: daysAgoIso(36), updated_at: daysAgoIso(36) },
    { id: 'mo-sw2', date: daysAgoYmd(16), project_id: 'proj-senthil-01', section_id: 'sec-senthil-wall', floor_id: 'fl-sw-cm', category: 'Labour', work_type: 'Brickwork', description: 'Compound wall masonry team (12 days)', amount: 98000, paid_to: 'Murugan Contractor', payment_mode: 'Cash', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(16), updated_at: daysAgoIso(16) },
    { id: 'mo-si1', date: daysAgoYmd(11), project_id: 'proj-senthil-01', section_id: 'sec-senthil-int', floor_id: 'fl-si-gf', category: 'Material', work_type: 'Tile', description: 'GF Italian marble finish tiles & grout', amount: 210000, paid_to: 'Prime Interiors Depot', payment_mode: 'Bank Transfer', bill_photo_path: 'demo-admin-001/sample-plywood-bill.jpg', created_by: 'demo-admin-001', created_at: daysAgoIso(11), updated_at: daysAgoIso(11) },
    { id: 'mo-k1', date: daysAgoYmd(42), project_id: 'proj-skyline-02', section_id: 'sec-skyline-main', floor_id: 'fl-k-gf', category: 'Labour', work_type: 'Tile', description: 'Floor tile laying & carpentry crew', amount: 215000, paid_to: 'Classic Interiors Crew', payment_mode: 'Bank Transfer', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(42), updated_at: daysAgoIso(42) },
    { id: 'mo-k2', date: daysAgoYmd(15), project_id: 'proj-skyline-02', section_id: 'sec-skyline-main', floor_id: 'fl-k-gf', category: 'Material', work_type: 'Tile', description: 'Tiles & Marine Plywood 18mm', amount: 330400, paid_to: 'Royal Timber Depot', payment_mode: 'Bank Transfer', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(15), updated_at: daysAgoIso(15) },
    { id: 'mo-k3', date: daysAgoYmd(6), project_id: 'proj-skyline-02', section_id: 'sec-skyline-main', floor_id: 'fl-k-cm', category: 'Transport', work_type: '', description: 'Tile & plywood delivery tempo', amount: 9500, paid_to: 'FastMove Logistics', payment_mode: 'Cash', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(6), updated_at: daysAgoIso(6) },
    { id: 'mo-o1', date: daysAgoYmd(92), project_id: 'proj-orchid-03', section_id: 'sec-orchid-main', floor_id: 'fl-o-gf', category: 'Material', work_type: 'Tile', description: 'Flooring, glass partitions & workstations', amount: 1420000, paid_to: 'Metro Glass Hub', payment_mode: 'Bank Transfer', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(92), updated_at: daysAgoIso(92) },
    { id: 'mo-o2', date: daysAgoYmd(45), project_id: 'proj-orchid-03', section_id: 'sec-orchid-main', floor_id: 'fl-o-gf', category: 'Labour', work_type: 'Tile', description: 'Tiling, HVAC & painting completion', amount: 760000, paid_to: 'Star MEP Solutions', payment_mode: 'Cheque', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(45), updated_at: daysAgoIso(45) },
    { id: 'mo-o3', date: daysAgoYmd(28), project_id: 'proj-orchid-03', section_id: 'sec-orchid-main', floor_id: 'fl-o-cm', category: 'Site Expenses', work_type: '', description: 'Deep cleaning, permits & security', amount: 115000, paid_to: 'City Facility Care', payment_mode: 'Cash', bill_photo_path: null, created_by: 'demo-admin-001', created_at: daysAgoIso(28), updated_at: daysAgoIso(28) },
  ];

  return {
    users: DEMO_USERS,
    projects,
    sections,
    floors,
    workTypes,
    moneyIn,
    moneyOut,
    lastBackupAt: daysAgoIso(10),
  };
}

export async function generateSampleBillBlob(
  vendor: string,
  billNo: string,
  item: string,
  amountText: string,
  dateText: string
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 720;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 520, 680);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(20, 20, 520, 108);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(vendor.toUpperCase(), 46, 68);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '16px sans-serif';
  ctx.fillText('TAX INVOICE / CASH MEMO (SAMPLE)', 46, 100);

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`Bill No: ${billNo}`, 46, 180);
  ctx.fillText(`Date: ${dateText}`, 340, 180);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(46, 205);
  ctx.lineTo(514, 205);
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('DESCRIPTION', 46, 248);
  ctx.fillText('AMOUNT', 410, 248);

  ctx.fillStyle = '#0f172a';
  ctx.font = '19px sans-serif';
  const words = item.split(' ');
  let line = '';
  let y = 294;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (test.length > 28) {
      ctx.fillText(line, 46, y);
      line = w;
      y += 28;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, 46, y);

  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(amountText, 385, 294);

  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(46, 420);
  ctx.lineTo(514, 420);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(46, 448, 468, 76);
  ctx.fillStyle = '#92400e';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('TOTAL PAID', 68, 495);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(amountText, 340, 497);

  ctx.save();
  ctx.translate(380, 600);
  ctx.rotate(-0.18);
  ctx.strokeStyle = '#059669';
  ctx.lineWidth = 4;
  ctx.strokeRect(-70, -28, 140, 56);
  ctx.fillStyle = '#059669';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('PAID', -28, 9);
  ctx.restore();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '14px sans-serif';
  ctx.fillText('Site Tracker — Sample receipt for testing Backup & Restore', 46, 668);

  return new Promise<Blob>((resolve) => {
    canvas.toBlob((blob) => resolve(blob ?? new Blob(['sample'], { type: 'image/jpeg' })), 'image/jpeg', 0.82);
  });
}
