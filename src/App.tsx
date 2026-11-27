/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {onAuthStateChanged, type User} from 'firebase/auth';
import {ShieldCheck, WifiOff} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {ActiveGameView} from './components/ActiveGameView';
import {DashboardView} from './components/DashboardView';
import {ErrorBoundary} from './components/ErrorBoundary';
import {GameSetupView} from './components/GameSetupView';
import {LeaderboardView} from './components/LeaderboardView';
import {PrivacyGdprModal} from './components/PrivacyGdprModal';
import {RulesView} from './components/RulesView';
import {TopNav} from './components/TopNav';
import {CATEGORY_LIST} from './data/wordBank';
import {
  createDefaultConfig,
  createDefaultTeams,
  createMatchState,
  generateSecureId,
  getFastestGuessInMatch,
  getRankedTeams,
  sanitizeUserText,
  toPersianDigits,
} from './game/engine';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {auth, signInWithGoogle, signOutUser} from './services/firebase';
import {
  deleteAllUserData,
  deleteCloudMatchResult,
  deleteCloudSpeedRecord,
  exportAllUserData,
  fetchAllLeaderboardData,
  flushOfflineSyncQueue,
  loadActiveMatch,
  loadCustomWords,
  loadLocalStats,
  loadOfflineQueue,
  loadPrivacyPreferences,
  pushMatchResultToCloud,
  pushSpeedRecordToCloud,
  saveActiveMatch,
  saveCustomWords,
  saveLocalMatchResult,
  saveLocalSpeedRecord,
  savePrivacyPreferences,
  updateCloudPrivacySettings,
  updateLocalStats,
  type LocalCumulativeStats,
  type PrivacyPreferences,
} from './services/storage';
import type {
  ActiveMatchState,
  AppTab,
  GameConfig,
  MatchResultSummary,
  PublicProfileSummary,
  SpeedRecord,
  Team,
  TurnLogEntry,
  WordItem,
} from './types/game';

function AppShell() {
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [setupCategoryPreset, setSetupCategoryPreset] = useState<string | undefined>(undefined);

  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Game & Data states
  const [savedMatch, setSavedMatch] = useState<ActiveMatchState | null>(() => loadActiveMatch());
  const [inActiveGame, setInActiveGame] = useState(false);
  const [customWords, setCustomWords] = useState<WordItem[]>(() => loadCustomWords());
  const [localStats, setLocalStats] = useState<LocalCumulativeStats>(() => loadLocalStats());
  const [speedRecords, setSpeedRecords] = useState<SpeedRecord[]>([]);
  const [matchResults, setMatchResults] = useState<MatchResultSummary[]>([]);
  const [profiles, setProfiles] = useState<PublicProfileSummary[]>([]);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => loadOfflineQueue().length);
  const [isSyncing, setIsSyncing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // EU GDPR Privacy & Consent states
  const [privacyPrefs, setPrivacyPrefs] = useState<PrivacyPreferences>(() => loadPrivacyPreferences());
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [privacyModalTab, setPrivacyModalTab] = useState<'controls' | 'policy' | 'about'>('controls');
  const [pendingSignInPrompt, setPendingSignInPrompt] = useState(false);

  const openPrivacyModal = useCallback(
    (tab: 'controls' | 'policy' | 'about' = 'controls', forSignIn = false) => {
      setPrivacyModalTab(tab);
      setPendingSignInPrompt(forSignIn);
      setPrivacyModalOpen(true);
    },
    [],
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  // Refresh leaderboard data (merges online Firestore + local offline records + community seeds)
  const refreshLeaderboard = useCallback(async () => {
    const data = await fetchAllLeaderboardData(isOnline);
    setSpeedRecords(data.speedRecords);
    setMatchResults(data.matchResults);
    setProfiles(data.profiles);
    setPendingSyncCount(loadOfflineQueue().length);
  }, [isOnline]);

  // Listen to Firebase Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  // Load initial leaderboard data & refresh when auth user changes
  useEffect(() => {
    void refreshLeaderboard();
  }, [refreshLeaderboard, user]);

  const handleSyncNow = useCallback(async () => {
    if (!isOnline) {
      showToast('در حالت آفلاین هستید؛ نتایج به محض اتصال همگام‌سازی می‌شوند.');
      return;
    }
    setIsSyncing(true);
    try {
      const result = privacyPrefs.cloudSyncConsent ? await flushOfflineSyncQueue() : {synced: 0, remaining: loadOfflineQueue().length};
      await refreshLeaderboard();
      if (result.synced > 0) {
        showToast(`${toPersianDigits(result.synced)} رکورد با موفقیت به دیتابیس آنلاین منتقل شد.`);
      } else if (user && !privacyPrefs.cloudSyncConsent && loadOfflineQueue().length > 0) {
        showToast('برای ارسال رکوردها به فضای ابری، رضایت همگام‌سازی را در تنظیمات GDPR فعال کنید.');
      } else {
        showToast('جدول امتیازات آنلاین بروزرسانی شد.');
      }
    } catch {
      showToast('خطا در همگام‌سازی آنلاین؛ اطلاعات محلی شما محفوظ است.');
    } finally {
      setIsSyncing(false);
    }
  }, [isOnline, user, privacyPrefs.cloudSyncConsent, refreshLeaderboard, showToast]);

  useEffect(() => {
    if (isOnline && user && privacyPrefs.cloudSyncConsent && loadOfflineQueue().length > 0) {
      void handleSyncNow();
    }
  }, [isOnline, user, privacyPrefs.cloudSyncConsent, handleSyncNow]);

  // Support ?autostart=1 for automated testing & quick jump straight into active play
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const existingMatch = loadActiveMatch();
      if (existingMatch && existingMatch.phase !== 'gameover') {
        setSavedMatch(existingMatch);
        setInActiveGame(true);
      } else {
        const quickMatch = createMatchState(createDefaultTeams(2), createDefaultConfig());
        setSavedMatch(quickMatch);
        saveActiveMatch(quickMatch);
        setInActiveGame(true);
      }
      params.delete('autostart');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  // Mirror state to document.body.dataset.state for accessibility & testing
  useEffect(() => {
    if (inActiveGame && savedMatch) {
      document.body.dataset.state =
        savedMatch.phase === 'paused'
          ? 'paused'
          : savedMatch.phase === 'gameover'
            ? 'gameover'
            : 'playing';
    } else {
      document.body.dataset.state = 'title';
    }
  }, [inActiveGame, savedMatch]);

  const executeGoogleSignIn = useCallback(async () => {
    if (!isOnline) {
      showToast('برای ورود به حساب گوگل نیاز به اتصال اینترنت است.');
      return;
    }
    setAuthLoading(true);
    try {
      await signInWithGoogle();
      showToast('ورود با موفقیت انجام شد. تنظیمات حریم خصوصی شما اعمال گردید.');
    } catch {
      showToast('ورود با گوگل لغو شد یا با خطا مواجه گردید.');
    } finally {
      setAuthLoading(false);
    }
  }, [isOnline, showToast]);

  const handleSignIn = async () => {
    if (!isOnline) {
      showToast('برای ورود به حساب گوگل نیاز به اتصال اینترنت است.');
      return;
    }
    // GDPR Art. 6(1)(a) & Art. 7: Require explicit informed consent before Google Sign-In & cloud sync
    if (!privacyPrefs.cloudSyncConsent) {
      openPrivacyModal('controls', true);
      return;
    }
    await executeGoogleSignIn();
  };

  const handleSavePrivacyPreferences = async (
    next: PrivacyPreferences,
    triggerSignInAfter = false,
  ) => {
    const saved = savePrivacyPreferences(next);
    setPrivacyPrefs(saved);
    if (user && isOnline && saved.cloudSyncConsent) {
      await updateCloudPrivacySettings({
        publicLeaderboardOptIn: saved.publicLeaderboardOptIn,
        customDisplayName: saved.customDisplayName,
      });
      await refreshLeaderboard();
    }
    if (triggerSignInAfter) {
      await executeGoogleSignIn();
    } else {
      showToast('تنظیمات حریم خصوصی (GDPR) با موفقیت ذخیره شد.');
    }
  };

  const handleAcknowledgeNotice = () => {
    const next = savePrivacyPreferences({
      ...privacyPrefs,
      noticeAcknowledged: true,
      consentTimestamp: Date.now(),
    });
    setPrivacyPrefs(next);
  };

  const handleExportUserData = async () => {
    const data = await exportAllUserData();
    const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pantochi-gdpr-data-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('فایل کامل داده‌های شما (JSON) با موفقیت دانلود شد.');
  };

  const handleDeleteAllUserData = async () => {
    await deleteAllUserData();
    if (user) {
      try {
        await signOutUser();
      } catch {
        // ignore
      }
    }
    setSavedMatch(null);
    setInActiveGame(false);
    setCustomWords([]);
    setLocalStats(loadLocalStats());
    setPendingSyncCount(0);
    setPrivacyPrefs(loadPrivacyPreferences());
    await refreshLeaderboard();
    showToast('تمام داده‌های محلی و ابری شما طبق حق فراموش شدن GDPR حذف شدند.');
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      showToast('از حساب کاربری خارج شدید. بازی همچنان در حالت آفلاین در دسترس است.');
    } catch {
      // ignore
    }
  };

  const handleStartNewSetup = (preselectedCategoryId?: string) => {
    setSetupCategoryPreset(preselectedCategoryId);
    setActiveTab('setup');
  };

  const handleStartMatch = (teams: Team[], config: GameConfig) => {
    const match = createMatchState(teams, config);
    setSavedMatch(match);
    saveActiveMatch(match);
    setInActiveGame(true);
  };

  const handleUpdateMatch = useCallback((next: ActiveMatchState) => {
    setSavedMatch(next);
    saveActiveMatch(next);
  }, []);

  const handleRecordSpeedGuess = useCallback(
    (entry: TurnLogEntry) => {
      const preferredActorName =
        entry.actorName || privacyPrefs.customDisplayName || user?.displayName || 'بازیکن';
      const record: SpeedRecord = {
        id: generateSecureId('sr'),
        ownerId: user?.uid || 'local_user',
        playerName: sanitizeUserText(preferredActorName, 60) || 'بازیکن',
        teamName: sanitizeUserText(entry.teamName, 60) || 'تیم ۱',
        word: sanitizeUserText(entry.word, 100) || 'کلمه',
        categoryId: entry.categoryId,
        difficulty: entry.difficulty,
        points: Math.max(1, Math.min(12, Math.round(entry.netPoints || entry.basePoints))),
        durationMs: Math.max(500, Math.min(300000, Math.round(entry.durationMs))),
        fouls: Math.max(0, Math.min(10, Math.round(entry.fouls))),
        isPublic: privacyPrefs.publicLeaderboardOptIn,
        createdAt: Date.now(),
        source: user && isOnline && privacyPrefs.cloudSyncConsent ? 'online' : 'local',
        pendingSync: privacyPrefs.cloudSyncConsent && !(user && isOnline),
      };

      saveLocalSpeedRecord(record);
      const nextStats = updateLocalStats({
        wordsGuessed: 1,
        score: Math.max(0, entry.netPoints),
        guessTimeMs: entry.durationMs,
      });
      setLocalStats(nextStats);

      void pushSpeedRecordToCloud(record).then(() => {
        void refreshLeaderboard();
      });
    },
    [user, isOnline, privacyPrefs, refreshLeaderboard],
  );

  const handleMatchCompleted = useCallback(
    (completedMatch: ActiveMatchState) => {
      const ranked = getRankedTeams(completedMatch.teams);
      const winner = ranked[0];
      const fastest = getFastestGuessInMatch(completedMatch.turnHistory);
      const totalGuessed = completedMatch.turnHistory.filter((t) => t.outcome === 'guessed').length;

      const summary: MatchResultSummary = {
        id: completedMatch.matchId,
        ownerId: user?.uid || 'local_user',
        winnerTeamName: winner?.name || 'تیم برنده',
        winnerScore: winner?.score ?? 0,
        teamCount: completedMatch.teams.length,
        rounds: completedMatch.config.rounds,
        totalGuessed,
        fastestGuessMs: fastest?.durationMs ?? 0,
        isPublic: privacyPrefs.publicLeaderboardOptIn,
        createdAt: Date.now(),
        source: user && isOnline && privacyPrefs.cloudSyncConsent ? 'online' : 'local',
        pendingSync: privacyPrefs.cloudSyncConsent && !(user && isOnline),
      };

      saveLocalMatchResult(summary);
      const nextStats = updateLocalStats({gamesPlayed: 1});
      setLocalStats(nextStats);

      void pushMatchResultToCloud(summary).then(() => {
        void refreshLeaderboard();
      });
    },
    [user, isOnline, privacyPrefs, refreshLeaderboard],
  );

  const handleAddCustomWord = (wordData: Omit<WordItem, 'id' | 'isCustom'>) => {
    const cleanText = sanitizeUserText(wordData.text, 80);
    if (cleanText.length < 2) return;
    if (customWords.length >= 200) {
      showToast('سقف ۲۰۰ کلمه اختصاصی تکمیل شده است؛ ابتدا یکی از کلمات قبلی را حذف کنید.');
      return;
    }
    if (customWords.some((w) => w.text === cleanText)) {
      showToast('این کلمه قبلاً به فهرست اختصاصی شما اضافه شده است.');
      return;
    }
    const validCat = CATEGORY_LIST.some((c) => c.id === wordData.categoryId)
      ? wordData.categoryId
      : CATEGORY_LIST[0].id;
    const validDiff =
      wordData.difficulty === 'easy' || wordData.difficulty === 'medium' || wordData.difficulty === 'hard'
        ? wordData.difficulty
        : 'medium';

    const nextWord: WordItem = {
      text: cleanText,
      categoryId: validCat,
      difficulty: validDiff,
      id: generateSecureId('custom'),
      isCustom: true,
    };
    const nextList = [nextWord, ...customWords];
    setCustomWords(nextList);
    saveCustomWords(nextList);
    showToast(`کلمه «${cleanText}» به بانک کلمات اضافه شد.`);
  };

  const handleDeleteCustomWord = (id: string) => {
    const nextList = customWords.filter((w) => w.id !== id);
    setCustomWords(nextList);
    saveCustomWords(nextList);
  };

  const handleDeleteSpeedRecord = async (id: string) => {
    await deleteCloudSpeedRecord(id);
    await refreshLeaderboard();
    showToast('رکورد زمانی حذف شد.');
  };

  const handleDeleteMatchResult = async (id: string) => {
    await deleteCloudMatchResult(id);
    await refreshLeaderboard();
    showToast('نتیجه مسابقه حذف شد.');
  };

  const handlePlayAgain = () => {
    if (!savedMatch) return;
    const resetMatch = createMatchState(savedMatch.teams, savedMatch.config);
    setSavedMatch(resetMatch);
    saveActiveMatch(resetMatch);
    setInActiveGame(true);
  };

  const handleExitToDashboard = () => {
    if (savedMatch?.phase === 'gameover') {
      saveActiveMatch(null);
      setSavedMatch(null);
    }
    setInActiveGame(false);
    setActiveTab('dashboard');
    void refreshLeaderboard();
  };

  return (
    <div className="min-h-dvh bg-[#0D101B] text-[#F8FAFC] flex flex-col">
      {/* Game Shell Mode vs Main App Dashboard Chrome */}
      {inActiveGame && savedMatch ? (
        <ActiveGameView
          match={savedMatch}
          customWords={customWords}
          onUpdateMatch={handleUpdateMatch}
          onRecordSpeedGuess={handleRecordSpeedGuess}
          onMatchCompleted={handleMatchCompleted}
          onExitToDashboard={handleExitToDashboard}
          onPlayAgain={handlePlayAgain}
        />
      ) : (
        <>
          <TopNav
            activeTab={activeTab}
            onSelectTab={(tab) => {
              setSetupCategoryPreset(undefined);
              setActiveTab(tab);
            }}
            user={user}
            authLoading={authLoading}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
          />

          <main className="flex-1">
            {activeTab === 'dashboard' && (
              <DashboardView
                isOnline={isOnline}
                user={user}
                pendingSyncCount={pendingSyncCount}
                isSyncing={isSyncing}
                onSyncNow={handleSyncNow}
                onSignIn={handleSignIn}
                savedMatch={savedMatch}
                onResumeMatch={() => setInActiveGame(true)}
                onDiscardSavedMatch={() => {
                  saveActiveMatch(null);
                  setSavedMatch(null);
                }}
                onStartNewSetup={handleStartNewSetup}
                onOpenLeaderboard={() => setActiveTab('leaderboard')}
                localStats={localStats}
                speedRecords={speedRecords}
                matchResults={matchResults}
                customWords={customWords}
                onAddCustomWord={handleAddCustomWord}
                onDeleteCustomWord={handleDeleteCustomWord}
                onOpenPrivacy={(tab) => openPrivacyModal(tab, false)}
              />
            )}

            {activeTab === 'setup' && (
              <GameSetupView
                initialCategoryId={setupCategoryPreset}
                onStartMatch={handleStartMatch}
                onCancel={() => setActiveTab('dashboard')}
              />
            )}

            {activeTab === 'leaderboard' && (
              <LeaderboardView
                user={user}
                isOnline={isOnline}
                isSyncing={isSyncing}
                pendingSyncCount={pendingSyncCount}
                onSyncNow={handleSyncNow}
                onSignIn={handleSignIn}
                speedRecords={speedRecords}
                matchResults={matchResults}
                profiles={profiles}
                onDeleteSpeedRecord={handleDeleteSpeedRecord}
                onDeleteMatchResult={handleDeleteMatchResult}
              />
            )}

            {activeTab === 'rules' && (
              <RulesView
                onStartNewGame={() => handleStartNewSetup()}
                onOpenPrivacy={(tab) => openPrivacyModal(tab, false)}
              />
            )}
          </main>

          {/* Compact Legal & Ownership Footer (EU GDPR / Impressum) */}
          <footer className="border-t border-white/[0.08] bg-[#0B0E18] mb-16 md:mb-0">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
              <p className="text-center sm:text-right leading-relaxed">
                © پانتوچی — مالکیت اپلیکیشن متعلق به{' '}
                <strong className="text-slate-200">رضا عالمی</strong> و وب‌سایت{' '}
                <a
                  href="https://www.dotMind.de"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-teal-400 hover:text-teal-300 underline font-semibold"
                >
                  www.dotMind.de
                </a>
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => openPrivacyModal('controls', false)}
                  className="inline-flex items-center gap-1.5 text-slate-300 hover:text-teal-300 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
                  <span>مدیریت داده‌ها (GDPR)</span>
                </button>
                <button
                  type="button"
                  onClick={() => openPrivacyModal('policy', false)}
                  className="text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  سیاست حریم خصوصی
                </button>
                <button
                  type="button"
                  onClick={() => openPrivacyModal('about', false)}
                  className="text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  مالکیت و Impressum
                </button>
              </div>
            </div>
          </footer>
        </>
      )}

      {/* Non-intrusive First-Visit EU GDPR Privacy Notice Bar */}
      {!inActiveGame && !privacyPrefs.noticeAcknowledged && (
        <div
          role="region"
          aria-label="اعلان حریم خصوصی GDPR"
          className="fixed bottom-16 md:bottom-4 inset-x-4 z-40 max-w-4xl mx-auto rounded-2xl bg-[#151A2C]/98 border border-teal-500/35 px-4 py-3.5 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs text-slate-200 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              پانتوچی مطابق مقررات <strong className="text-white">GDPR اتحادیه اروپا</strong> عمل می‌کند: بدون تبلیغات، بدون ردیاب و با فونت‌های ۱۰۰٪ محلی. ذخیره محلی فقط برای اجرای بازی است و همگام‌سازی آنلاین تنها با رضایت صریح شما فعال می‌شود.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openPrivacyModal('controls', false)}
              className="min-h-[38px] px-3.5 rounded-xl border border-white/15 hover:bg-white/5 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              تنظیمات GDPR
            </button>
            <button
              type="button"
              onClick={handleAcknowledgeNotice}
              className="min-h-[38px] px-4 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0D101B] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              متوجه شدم
            </button>
          </div>
        </div>
      )}

      {/* GDPR Privacy, Consent, Export & Erasure Modal */}
      <PrivacyGdprModal
        isOpen={privacyModalOpen}
        initialTab={privacyModalTab}
        pendingSignInPrompt={pendingSignInPrompt}
        user={user}
        privacyPrefs={privacyPrefs}
        onClose={() => {
          setPrivacyModalOpen(false);
          setPendingSignInPrompt(false);
        }}
        onSavePreferences={handleSavePrivacyPreferences}
        onExportData={handleExportUserData}
        onDeleteAllData={handleDeleteAllUserData}
      />

      {/* Non-intrusive Offline Connectivity Notice (only shown when actually offline) */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-[#0D101B] shadow-lg"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>حالت آفلاین فعال — بازی و ثبت رکورد محلی بدون وقفه ادامه دارد</span>
        </div>
      )}

      {/* Ephemeral Action Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] rounded-xl bg-[#1E253D] border border-teal-400/40 px-4 py-3 text-center text-xs sm:text-sm font-medium text-white shadow-2xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
