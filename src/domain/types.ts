// Veri modeli (docs/PLAN.md bölüm 2). Kimlikler isimden bağımsızdır.

export type TypeKey = 'push' | 'pull' | 'legs' | 'pull2legs' | 'rest';
export type Equipment = 'machine' | 'cable' | 'dumbbell' | 'barbell' | 'bodyweight';
export type DayKind = 'train' | 'rest';
/** Zamanlama şablonu: akşam antrenmanı (train), sabah antrenmanı (train_am), dinlenme */
export type SchedKind = DayKind | 'train_am';
export type Slot = 'am' | 'pm';

export interface Exercise {
  id: string;
  name: string;
  muscle: string;
  equipment: Equipment;
  increment: number; // kg artış adımı
  archived: boolean; // silmek yerine arşivle
  restSec?: number;
  note?: string;
}

export interface TemplateItem {
  id: string;
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  targetRir?: string;
  restSec?: number;
  supersetGroup?: string;
  note?: string;
}

export interface Template {
  id: TypeKey;
  name: string;
  color: string;
  isTraining: boolean;
  items: TemplateItem[];
}

export interface Gym { id: string; name: string }

export interface Session {
  id: string;
  date: string; // YYYY-MM-DD yerel
  templateId: TypeKey;
  gymId?: string;
  startedAt?: number;
  finishedAt?: number;
  note?: string;
  plan: TemplateItem[]; // o günkü programın kopyası
  custom?: boolean;     // o güne özel değişiklik (hareket değiştir / sıra): canlı program uygulanmaz
}

export type SetKind = 'warmup' | 'work' | 'drop';

export interface SetLog {
  id: string;
  sessionId: string;
  exerciseId: string;
  planItemId: string;
  order: number;
  kg: number | null;
  reps: number | null;
  rir?: number;
  kind: SetKind;
  done: boolean;
  doneAt?: number;
}

export interface CardioLog {
  id: string;
  date: string;
  type: string;
  minutes: number;
  distanceKm?: number;
  avgHr?: number;
}

export interface Pill { id: string; t: string; c: string }

export interface ScheduleItem {
  id: string;
  dayKind: SchedKind;
  time: string;
  title: string;
  pills: Pill[];
}

export interface Meal {
  id: string;
  dayKind: DayKind;
  time: string;
  title: string;
  body: string;
  macro: string;
}

export interface Check { id: string; date: string; key: string }

export const METRIC_KEYS = ['kilo', 'gogus', 'bel', 'kalca', 'kol', 'bacak', 'omuz', 'yag'] as const;
export type MetricKey = typeof METRIC_KEYS[number];

export type Measurement = { id: string; date: string; notes?: string } & Partial<Record<MetricKey, number>>;

export interface Macros { kcal: string; protein: string; carb: string; fat: string }

export interface Settings {
  id: 'app';
  restSec: number;
  days: Record<number, TypeKey>;
  dateWorkoutType: Record<string, TypeKey>;
  macros: { train: Macros; rest: Macros };
  gyms: Gym[];
  currentGymId?: string;
  lastBackupAt?: number;
  backupReminderDays?: number;
  /** Yedek hatırlatması bu zamana kadar ertelendi */
  backupSnoozeUntil?: number;
  notifications?: boolean;
  /** Haftanın günü → sabah/akşam antrenmanı (yoksa akşam) */
  slotDays?: Record<number, Slot>;
  /** Tek güne özel sabah/akşam seçimi */
  dateSlot?: Record<string, Slot>;
}

export interface DataV4 {
  exercises: Exercise[];
  templates: Template[];
  sessions: Session[];
  sets: SetLog[];
  cardio: CardioLog[];
  schedule: ScheduleItem[];
  meals: Meal[];
  checks: Check[];
  measurements: Measurement[];
  settings: Settings[];
}

export const TABLES = ['exercises', 'templates', 'sessions', 'sets', 'cardio', 'schedule', 'meals', 'checks', 'measurements', 'settings'] as const;
export type TableName = typeof TABLES[number];

export const SCHEMA_VERSION = 4;

export interface BackupV4 {
  app: 'spor';
  schemaVersion: number;
  exportedAt: string;
  data: DataV4;
}

export const WORKOUT_TYPE_META: Record<TypeKey, { name: string; color: string; isTraining: boolean; short: string }> = {
  push:      { name: 'Push',          color: 'push', isTraining: true,  short: 'PUSH' },
  pull:      { name: 'Pull',          color: 'pull', isTraining: true,  short: 'PULL' },
  legs:      { name: 'Legs + Push 2', color: 'legs', isTraining: true,  short: 'LEGS' },
  pull2legs: { name: 'Pull 2 + Legs', color: 'pull', isTraining: true,  short: 'PL+L' },
  rest:      { name: 'Dinlenme',      color: 'swim', isTraining: false, short: 'DİNL' },
};
export const TYPE_KEYS = Object.keys(WORKOUT_TYPE_META) as TypeKey[];

export const COLOR_HEX: Record<string, string> = {
  push: '#f08aa0', pull: '#8fb4ff', legs: '#8fe0ae', swim: '#8fdcec', cardio: '#e8b86b',
};

export const DEFAULT_GYMS: Gym[] = [
  { id: 'macfit', name: 'MacFit' },
  { id: 'akyurt', name: 'Akyurt' },
];
