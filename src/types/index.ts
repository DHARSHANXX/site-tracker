export type UserStatus = 'pending' | 'approved' | 'blocked';
export type ProjectStatus = 'ongoing' | 'completed';
export type PaymentMode = 'Cash' | 'UPI' | 'Bank Transfer' | 'Cheque';
export type ExpenseCategory =
  | 'Labour'
  | 'Material'
  | 'Transport'
  | 'Food'
  | 'Site Expenses'
  | 'Miscellaneous (இதர)';

export const MAX_APPROVED_USERS = 5;
export const PAYMENT_MODES: PaymentMode[] = ['Cash', 'UPI', 'Bank Transfer', 'Cheque'];
export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Labour',
  'Material',
  'Transport',
  'Food',
  'Site Expenses',
  'Miscellaneous (இதர)',
];
export const STARTER_WORK_TYPES: string[] = [
  'Footing',
  'Filling',
  'Brickwork',
  'Plastering',
  'Tile',
];

export interface AppUser {
  user_id: string;
  email: string;
  full_name: string;
  status: UserStatus;
  created_at: string;
}

export interface Project {
  id: string;
  name: string;
  client_name: string;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
}

export interface ProjectSection {
  id: string;
  project_id: string;
  name: string;
  agreed_amount: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface SectionFloor {
  id: string;
  section_id: string;
  name: string;
  area_sqft: number;
  is_common: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface WorkTypeItem {
  id: string;
  name: string;
  created_at: string;
}

export interface CategoryStat {
  category: ExpenseCategory;
  amount: number;
  /** Percentage of total spent (0 when totalSpent === 0). */
  pct: number;
}

export interface SectionSummary extends ProjectSection {
  floors: SectionFloor[];
  spent: number;
  /** Spent ÷ agreed_amount × 100, or null when agreed_amount <= 0 ("Set agreed amount"). */
  budgetUsedPct: number | null;
  categories: CategoryStat[];
  expenseCount: number;
}

export interface ProjectSummary extends Project {
  sections: SectionSummary[];
  /** Sum of non-Common floor sq ft areas across the project. */
  totalSqFt: number;
  /** Total project spent (incl. Common) ÷ totalSqFt, or null when totalSqFt <= 0. */
  overallCostPerSqFt: number | null;
  agreed_amount: number;
  received: number;
  pending: number;
  spent: number;
  balance: number;
  /** Spent ÷ total agreed × 100; null if total agreed <= 0 ("Set agreed amount"). */
  budgetUsedPct: number | null;
  categories: CategoryStat[];
  expenseCount: number;
}

export interface MoneyInEntry {
  id: string;
  date: string; // YYYY-MM-DD
  project_id: string;
  amount: number;
  payment_mode: PaymentMode;
  note: string;
  created_by: string;
  created_at: string;
}

export interface MoneyOutEntry {
  id: string;
  date: string; // YYYY-MM-DD
  project_id: string;
  section_id: string;
  floor_id: string | null;
  category: ExpenseCategory;
  work_type: string;
  description: string;
  amount: number;
  paid_to: string;
  payment_mode: PaymentMode;
  bill_photo_path: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface BulkExpenseDraftRow {
  rowId: string;
  date: string;
  section_id: string;
  floor_id: string;
  category: ExpenseCategory;
  work_type: string;
  description: string;
  amount: string;
  paid_to: string;
  payment_mode: PaymentMode;
  photoBlob: Blob | null;
  photoPreviewUrl: string | null;
  floorTouched: boolean;
  workTypeTouched: boolean;
  autoDetectedFloor: boolean;
  autoDetectedWorkType: boolean;
}

export interface ReportFilterState {
  projectId: string; // 'all' or id
  floorName: string; // 'all' or floor name (case-insensitive match)
  workType: string; // 'all' or work type name
  category: string; // 'all' or ExpenseCategory
  dateFrom: string;
  dateTo: string;
}

export interface ExpenseTotalsSummary {
  scopeLabel: string; // e.g. "Senthil Residence Total Spent" or "All Projects Total"
  isFiltered: boolean;
  filteredAmount: number;
  filteredCount: number;
  /** Filtered total as % of ALL project/all-projects spending. */
  filteredPctOfTotalSpent: number;
  /** Filtered total as % of agreed amount (null when agreed amount <= 0). */
  filteredPctOfAgreed: number | null;
  totalSpentAll: number;
  totalCountAll: number;
  agreedAmount: number;
  /** Total spent as % of agreed amount (null when agreed amount <= 0). */
  totalPctOfAgreed: number | null;
  /** Category breakdown for the currently displayed entries (all when unfiltered, filtered when filtered). */
  categories: CategoryStat[];
}

export interface CategoryReportRow {
  category: ExpenseCategory;
  amount: number;
  /** % of ALL project spending (unfiltered denominator!). */
  pctOfProject: number;
  /** % of ALL floor spending (unfiltered denominator!). */
  pctOfFloor: number;
  /** Amount ÷ floor sq ft (null for Common or missing sq ft). */
  costPerSqFt: number | null;
}

export interface WorkTypeReportNode {
  workType: string;
  labourAmount: number;
  materialAmount: number;
  totalAmount: number;
  pctOfProject: number;
  pctOfFloor: number;
  costPerSqFt: number | null;
  categories: CategoryReportRow[];
}

export interface FloorReportNode {
  floorKey: string;
  floorName: string;
  sectionName: string;
  floorIds: string[];
  areaSqFt: number;
  isCommon: boolean;
  /** Sum of FILTERED expenses on this floor. */
  filteredSpent: number;
  /** Sum of ALL expenses on this floor (unfiltered denominator!). */
  allSpent: number;
  pctOfProject: number;
  costPerSqFt: number | null;
  allCostPerSqFt: number | null;
  workTypes: WorkTypeReportNode[];
}

export interface HierarchicalProjectReport {
  project: ProjectSummary;
  /** Sum of ALL expenses in this project (including Common, ignoring filters!). */
  allProjectSpent: number;
  /** Sum of FILTERED expenses in this project. */
  filteredProjectSpent: number;
  filteredEntryCount: number;
  /** Sum of non-Common floor sq ft areas in this project. */
  totalSqFt: number;
  /** Overall cost per sq ft across ENTIRE project INCLUDING Common expenses (uses ALL spending). */
  overallCostPerSqFt: number | null;
  floors: FloorReportNode[];
}

export interface BackupPayload {
  app: 'site-tracker';
  version: number; // 4 = clean floors + work types (no stages); older v1/v2/v3 still restore safely!
  exported_at: string;
  last_backup_at: string | null;
  projects: Project[];
  project_sections: ProjectSection[];
  section_floors: SectionFloor[];
  work_types: WorkTypeItem[];
  money_in: MoneyInEntry[];
  money_out: MoneyOutEntry[];
  app_users: AppUser[];
  photo_files: string[];
}

export interface BackupCounts {
  projects: number;
  sections: number;
  floors: number;
  work_types: number;
  money_in: number;
  money_out: number;
  photos: number;
}

export interface ParsedBackup {
  payload: BackupPayload;
  photos: Record<string, Blob>;
  counts: BackupCounts;
  migratedFromVersion: number | null;
}

export type PageId = 'dashboard' | 'projects' | 'project-detail' | 'money-in' | 'money-out' | 'reports';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  text: string;
}
