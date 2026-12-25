// tokens.css'teki etiket/grafik renklerinin TS karşılığı (SVG ve saydamlık eki için hex gerekir).
// Değiştirirken tokens.css ile birlikte değiştir.
export const LABEL = {
  push: '#f08aa0', pull: '#8fb4ff', legs: '#8fe0ae', swim: '#8fdcec', cardio: '#e8b86b',
  supp: '#b9e08a', drug: '#e9d28a', violet: '#b9a0f0', accent: '#d6b46a',
} as const;
export const hex = (c: string, fallback = '#ffffff') => (LABEL as Record<string, string>)[c] || fallback;

/** Dinamik değer yalnızca CSS değişkeni olarak geçer (ör. --c: tip rengi); görünüm stil dosyasında kalır */
export const cvar = (vars: Record<string, string | number>) =>
  Object.entries(vars).map(([k, v]) => `--${k}:${v}`).join(';');
