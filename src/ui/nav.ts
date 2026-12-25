import { box } from './signals';

export type Page = 'home' | 'track' | 'edit' | 'settings';
export const currentPage = box<Page>('home');
export function switchPage(p: Page) { currentPage.set(p); }
