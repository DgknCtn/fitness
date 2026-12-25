import Dexie, { type Table } from 'dexie';
import type {
  Exercise, Template, Session, SetLog, CardioLog, ScheduleItem, Meal, Check, Measurement, Settings,
} from '../domain/types';

export interface MetaRow { key: string; value: unknown }

export class SporDB extends Dexie {
  exercises!: Table<Exercise, string>;
  templates!: Table<Template, string>;
  sessions!: Table<Session, string>;
  sets!: Table<SetLog, string>;
  cardio!: Table<CardioLog, string>;
  schedule!: Table<ScheduleItem, string>;
  meals!: Table<Meal, string>;
  checks!: Table<Check, string>;
  measurements!: Table<Measurement, string>;
  settings!: Table<Settings, string>;
  meta!: Table<MetaRow, string>;

  constructor(name = 'spor') {
    super(name);
    // Şema değişikliği: yeni this.version(n) ekle, eskisini silme; upgrade() içinde veriyi taşı ve testini yaz.
    this.version(1).stores({
      exercises: 'id',
      templates: 'id',
      sessions: 'id, date',
      sets: 'id, sessionId, exerciseId',
      cardio: 'id, date',
      schedule: 'id',
      meals: 'id',
      checks: 'id, date',
      measurements: 'id, date',
      settings: 'id',
      meta: 'key',
    });
  }
}
