import type {CategoryMeta, CategoryWordPack, Difficulty, WordItem} from '../types/game';
import {CATEGORIES_PART_1} from './categoriesPart1';
import {CATEGORIES_PART_2} from './categoriesPart2';
import {CATEGORIES_PART_3} from './categoriesPart3';

export const BUILT_IN_CATEGORIES: CategoryWordPack[] = [
  ...CATEGORIES_PART_1,
  ...CATEGORIES_PART_2,
  ...CATEGORIES_PART_3,
];

export const CATEGORY_LIST: CategoryMeta[] = BUILT_IN_CATEGORIES.map(({words: _words, ...meta}) => meta);

export function getCategoryById(categoryId: string): CategoryMeta | undefined {
  return CATEGORY_LIST.find((c) => c.id === categoryId);
}

export function getAllBuiltInWords(): WordItem[] {
  const seen = new Set<string>();
  const result: WordItem[] = [];

  for (const cat of BUILT_IN_CATEGORIES) {
    const levels: Difficulty[] = ['easy', 'medium', 'hard'];
    for (const difficulty of levels) {
      const list = cat.words[difficulty];
      list.forEach((rawText, idx) => {
        const text = rawText.trim();
        if (!text) return;
        const normalized = text.replace(/\s+/g, ' ');
        if (seen.has(normalized)) return;
        seen.add(normalized);
        result.push({
          id: `${cat.id}_${difficulty}_${idx}`,
          text: normalized,
          categoryId: cat.id,
          difficulty,
          isCustom: false,
        });
      });
    }
  }
  return result;
}

export const BUILT_IN_WORDS: WordItem[] = getAllBuiltInWords();

export function getWordBankStats(customWords: WordItem[] = []) {
  const combined = [...BUILT_IN_WORDS, ...customWords];
  const byCategory: Record<string, Record<Difficulty, number> & {total: number}> = {};

  for (const cat of CATEGORY_LIST) {
    byCategory[cat.id] = {easy: 0, medium: 0, hard: 0, total: 0};
  }

  let easyTotal = 0;
  let mediumTotal = 0;
  let hardTotal = 0;

  for (const w of combined) {
    if (!byCategory[w.categoryId]) {
      byCategory[w.categoryId] = {easy: 0, medium: 0, hard: 0, total: 0};
    }
    byCategory[w.categoryId][w.difficulty] += 1;
    byCategory[w.categoryId].total += 1;
    if (w.difficulty === 'easy') easyTotal += 1;
    else if (w.difficulty === 'medium') mediumTotal += 1;
    else hardTotal += 1;
  }

  return {
    totalWords: combined.length,
    builtInCount: BUILT_IN_WORDS.length,
    customCount: customWords.length,
    categoryCount: CATEGORY_LIST.length,
    byDifficulty: {easy: easyTotal, medium: mediumTotal, hard: hardTotal},
    byCategory,
  };
}

export function pickRandomWord(params: {
  categoryId: string;
  difficulty: Difficulty;
  usedWords: string[];
  customWords?: WordItem[];
  rng?: () => number;
}): WordItem | null {
  const {categoryId, difficulty, usedWords, customWords = [], rng = Math.random} = params;
  const usedSet = new Set(usedWords);
  const pool = [...BUILT_IN_WORDS, ...customWords].filter(
    (w) => w.categoryId === categoryId && w.difficulty === difficulty,
  );
  if (pool.length === 0) return null;

  const unused = pool.filter((w) => !usedSet.has(w.text));
  const candidates = unused.length > 0 ? unused : pool;
  const index = Math.floor(rng() * candidates.length);
  return candidates[Math.min(index, candidates.length - 1)];
}

export const DIFFICULTY_META: Record<
  Difficulty,
  {label: string; shortLabel: string; description: string; defaultPoints: number; color: string}
> = {
  easy: {
    label: 'آسان',
    shortLabel: 'سطح ۱',
    description: 'کلمات ملموس و سرراست برای شروع گرم و سریع',
    defaultPoints: 2,
    color: '#10B981',
  },
  medium: {
    label: 'متوسط',
    shortLabel: 'سطح ۲',
    description: 'ترکیب‌ها، موقعیت‌ها و چهره‌های جذاب',
    defaultPoints: 4,
    color: '#F59E0B',
  },
  hard: {
    label: 'سخت',
    shortLabel: 'سطح ۳',
    description: 'ضرب‌المثل‌های پیچیده، مفاهیم انتزاعی و چالش‌های حرفه‌ای',
    defaultPoints: 6,
    color: '#F43F5E',
  },
};
