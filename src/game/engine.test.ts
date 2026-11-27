import test from 'node:test';
import assert from 'node:assert/strict';
import {BUILT_IN_WORDS, CATEGORY_LIST, getWordBankStats, pickRandomWord} from '../data/wordBank';
import {
  advanceToNextTurn,
  applyTurnOutcome,
  calculateTurnScore,
  createDefaultConfig,
  createDefaultTeams,
  createMatchState,
  generateSecureId,
  getRankedTeams,
  isValidHexColor,
  sanitizeUserText,
  sortSpeedRecords,
  toPersianDigits,
  validateGameSetup,
} from './engine';
import type {SpeedRecord, TurnLogEntry} from '../types/game';

test('word bank satisfies >= 12 categories and >= 2000 unique Persian words across 3 levels', () => {
  const stats = getWordBankStats();
  assert.ok(CATEGORY_LIST.length >= 12, `Expected >= 12 categories, got ${CATEGORY_LIST.length}`);
  assert.ok(stats.builtInCount >= 2000, `Expected >= 2000 unique words, got ${stats.builtInCount}`);

  // Verify every single category has words in all 3 difficulty levels
  for (const cat of CATEGORY_LIST) {
    const counts = stats.byCategory[cat.id];
    assert.ok(counts, `Missing stats for category ${cat.id}`);
    assert.ok(counts.easy >= 40, `Category ${cat.id} easy count too low: ${counts.easy}`);
    assert.ok(counts.medium >= 40, `Category ${cat.id} medium count too low: ${counts.medium}`);
    assert.ok(counts.hard >= 40, `Category ${cat.id} hard count too low: ${counts.hard}`);
  }

  // Verify uniqueness
  const uniqueTexts = new Set(BUILT_IN_WORDS.map((w) => w.text));
  assert.equal(uniqueTexts.size, BUILT_IN_WORDS.length);
});

test('pickRandomWord avoids repeating already-used words', () => {
  const catId = CATEGORY_LIST[0].id;
  const first = pickRandomWord({categoryId: catId, difficulty: 'easy', usedWords: [], rng: () => 0});
  assert.ok(first);
  const second = pickRandomWord({
    categoryId: catId,
    difficulty: 'easy',
    usedWords: [first.text],
    rng: () => 0,
  });
  assert.ok(second);
  assert.notEqual(first.text, second.text);
});

test('scoring reflects 3 difficulty levels, speed bonus, foul and swap penalties', () => {
  const config = createDefaultConfig();

  // Easy fast guess with 0 fouls -> 2 + 1 speed bonus = 3
  const fastEasy = calculateTurnScore({
    difficulty: 'easy',
    outcome: 'guessed',
    durationMs: 12000,
    fouls: 0,
    swapsUsed: 0,
    config,
  });
  assert.equal(fastEasy.basePoints, 2);
  assert.equal(fastEasy.speedBonus, 1);
  assert.equal(fastEasy.netPoints, 3);

  // Hard guess with 1 foul and 1 swap (no speed bonus due to foul) -> 6 - 2 = 4
  const hardWithPenalties = calculateTurnScore({
    difficulty: 'hard',
    outcome: 'guessed',
    durationMs: 15000,
    fouls: 1,
    swapsUsed: 1,
    config,
  });
  assert.equal(hardWithPenalties.basePoints, 6);
  assert.equal(hardWithPenalties.speedBonus, 0);
  assert.equal(hardWithPenalties.penalties, 2);
  assert.equal(hardWithPenalties.netPoints, 4);

  // Timeout with 2 fouls -> -2 penalty
  const timeout = calculateTurnScore({
    difficulty: 'medium',
    outcome: 'timeout',
    durationMs: 90000,
    fouls: 2,
    swapsUsed: 0,
    config,
  });
  assert.equal(timeout.netPoints, -2);
});

test('validateGameSetup blocks empty names, duplicates, and empty categories', () => {
  const config = createDefaultConfig();
  const teams = createDefaultTeams(2);
  assert.equal(validateGameSetup(teams, config).valid, true);

  const dupTeams = [
    {...teams[0], name: 'تیم عقاب'},
    {...teams[1], name: 'تیم عقاب'},
  ];
  assert.equal(validateGameSetup(dupTeams, config).valid, false);

  const emptyCatConfig = {...config, selectedCategoryIds: []};
  assert.equal(validateGameSetup(teams, emptyCatConfig).valid, false);
});

test('match progression triggers tie-breaker when leaders tie after final round', () => {
  const config = {...createDefaultConfig(), rounds: 1};
  const teams = createDefaultTeams(2);
  let match = createMatchState(teams, config);

  const turn1: TurnLogEntry = {
    id: 't1',
    roundNumber: 1,
    isTieBreaker: false,
    teamId: teams[0].id,
    teamName: teams[0].name,
    actorName: 'بازیکن ۱',
    categoryId: 'cinema',
    difficulty: 'medium',
    word: 'تایتانیک',
    outcome: 'guessed',
    durationMs: 25000,
    fouls: 0,
    swapsUsed: 0,
    basePoints: 4,
    speedBonus: 0,
    penalties: 0,
    netPoints: 4,
    timestamp: Date.now(),
  };

  match = applyTurnOutcome(match, turn1);
  match = advanceToNextTurn(match);
  assert.equal(match.currentTeamIndex, 1);
  assert.equal(match.phase, 'handoff');

  const turn2: TurnLogEntry = {
    ...turn1,
    id: 't2',
    teamId: teams[1].id,
    teamName: teams[1].name,
    word: 'ماتریکس',
  };

  match = applyTurnOutcome(match, turn2);
  match = advanceToNextTurn(match);

  // Both teams have 4 points -> must enter Tie-Breaker!
  assert.equal(match.isTieBreaker, true);
  assert.equal(match.phase, 'handoff');
  assert.deepEqual(match.tieBreakerTeamIds, [teams[0].id, teams[1].id]);

  // Now Team 1 scores 6 and Team 2 misses -> Game Over with Team 1 ranked #1
  match = applyTurnOutcome(match, {...turn1, id: 't3', isTieBreaker: true, netPoints: 6});
  match = advanceToNextTurn(match);
  match = applyTurnOutcome(match, {...turn2, id: 't4', isTieBreaker: true, outcome: 'timeout', netPoints: 0});
  match = advanceToNextTurn(match);

  assert.equal(match.phase, 'gameover');
  const ranked = getRankedTeams(match.teams);
  assert.equal(ranked[0].id, teams[0].id);
  assert.equal(ranked[0].score, 10);
});

test('speed record sorting puts fastest times first and formats Persian digits', () => {
  const sample: SpeedRecord[] = [
    {
      id: 'r1',
      ownerId: 'u1',
      playerName: 'سارا',
      teamName: 'تیم ۱',
      word: 'شیر',
      categoryId: 'animals',
      difficulty: 'easy',
      points: 2,
      durationMs: 9500,
      fouls: 0,
      isPublic: true,
      createdAt: 1000,
      source: 'local',
    },
    {
      id: 'r2',
      ownerId: 'u2',
      playerName: 'امیر',
      teamName: 'تیم ۲',
      word: 'قورمه‌سبزی',
      categoryId: 'food',
      difficulty: 'hard',
      points: 6,
      durationMs: 4200,
      fouls: 0,
      isPublic: true,
      createdAt: 2000,
      source: 'local',
    },
  ];
  const sorted = sortSpeedRecords(sample);
  assert.equal(sorted[0].id, 'r2');
  assert.equal(toPersianDigits(2045), '۲۰۴۵');
});

test('security helpers strip control/bidi chars, validate hex colors, and generate unpredictable IDs', () => {
  // Control characters and Unicode bidirectional override characters are stripped
  assert.equal(sanitizeUserText('تیم\u202E\x00\x07  قهرمان\u2066', 40), 'تیم قهرمان');

  // Strict hex color allowlisting rejects arbitrary CSS values
  assert.equal(isValidHexColor('#14B8A6'), true);
  assert.equal(isValidHexColor('red; background:url(javascript:alert(1))'), false);
  assert.equal(isValidHexColor('#123'), false);

  // Cryptographic IDs match Firestore document ID regex and are unique
  const id1 = generateSecureId('sr');
  const id2 = generateSecureId('sr');
  assert.match(id1, /^sr_[a-zA-Z0-9_-]{16,64}$/);
  assert.notEqual(id1, id2);

  // createMatchState sanitizes tampered team properties
  const config = createDefaultConfig();
  const tamperedTeams = createDefaultTeams(2).map((t, i) => ({
    ...t,
    name: i === 0 ? 'تیم\u202Eتست\x00' : 'تیم دوم',
    color: 'expression(alert(1))',
    emblem: 'NonExistentIcon',
  }));
  const match = createMatchState(tamperedTeams, config);
  assert.equal(match.teams[0].name, 'تیمتست');
  assert.equal(isValidHexColor(match.teams[0].color), true);
  assert.notEqual(match.teams[0].emblem, 'NonExistentIcon');
});

