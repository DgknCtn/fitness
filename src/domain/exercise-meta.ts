import type { Equipment } from './types';

// Hareket adından kas grubu, ekipman ve kg artış adımı tahmini. Kullanıcı Düzenle'den değiştirebilir.

export const MUSCLES: Record<string, string> = {
  chest: 'Göğüs', back: 'Sırt', shoulders: 'Omuz', rear_delts: 'Arka omuz', biceps: 'Biceps',
  triceps: 'Triceps', quads: 'Ön bacak', hamstrings: 'Arka bacak', glutes: 'Kalça', calves: 'Kalf',
  core: 'Karın', other: 'Diğer',
};
export const EQUIPMENT: Record<Equipment, string> = {
  machine: 'Makine', cable: 'Kablo', dumbbell: 'Dambıl', barbell: 'Bar', bodyweight: 'Vücut ağırlığı',
};

const rules: [RegExp, string][] = [
  [/rear delt|face pull|reverse fly/i, 'rear_delts'],
  [/leg curl|romanian|rdl|stiff|hamstring|nordic/i, 'hamstrings'],
  [/leg press|squat|leg extension|lunge|hack|bulgarian/i, 'quads'],
  [/hip thrust|glute|kickback/i, 'glutes'],
  [/calf/i, 'calves'],
  [/crunch|plank|ab |abs|leg raise/i, 'core'],
  [/triceps|pushdown|skull|overhead.*extension|rope extension|dip/i, 'triceps'],
  [/curl/i, 'biceps'],
  [/lateral|shoulder|overhead press|military|upright/i, 'shoulders'],
  [/pulldown|pull-up|pull up|chin|row|pullover|deadlift|lat /i, 'back'],
  [/chest|bench|fly|incline|press|push-up|pec/i, 'chest'],
];

export function guessMuscle(name: string): string {
  for (const [re, m] of rules) if (re.test(name + ' ')) return m;
  return 'other';
}

export function guessEquipment(name: string): Equipment {
  if (/dumbbell|\bdb\b|lateral raise|hammer/i.test(name)) return 'dumbbell';
  if (/cable|rope|pushdown|pulldown|face pull/i.test(name)) return 'cable';
  if (/barbell|deadlift|\bbar\b/i.test(name) && !/smith/i.test(name)) return 'barbell';
  if (/push-up|pull-up|chin|dip|plank|crunch/i.test(name)) return 'bodyweight';
  return 'machine';
}

export function defaultIncrement(eq: Equipment): number {
  return eq === 'dumbbell' ? 2 : eq === 'bodyweight' ? 0 : 2.5;
}
