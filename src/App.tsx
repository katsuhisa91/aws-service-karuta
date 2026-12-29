import { Translation } from './components/Translation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppContext } from './components/AppContext';
import { Game } from './components/Game';
import { Home } from './components/Home';
import { NotebookDialog } from './components/NotebookDialog';
import { Results } from './components/Results';
import { LanguageToggle } from './components/Toggles';
import { FAMILIES } from './data/services';
import {
  clearRemoteNotebook, isSignedIn, mergeNotebooks, pullNotebook, pushNotebook, saveDailyScore,
} from './lib/amplifyBackend';
import { buildDailyRound, utcDateKey } from './lib/daily';
import { buildReviewRound, buildRound, type DeckId, type Question } from './lib/deck';
import type { Outcome } from './lib/scoring';
import { localDateKey, recordSlap, reviewQueue, type Notebook } from './lib/srs';
import {
  loadDaily, loadNotebook, loadSettings, saveDaily, saveNotebook, saveSettings, type Settings,
} from './lib/storage';

interface Round {
  /** Distinguishes consecutive rounds of the same deck. */
  key: number;
  deck: DeckId;
  questions: Question[];
  /** Set for daily rounds, fixed at the start in case midnight passes mid-round. */
  dateKey: string | null;
  /** A daily replay: playable, but the first attempt stays on record. */
  practice: boolean;
}

type Screen =
  | { kind: 'home' }
  | { kind: 'game'; round: Round }
  | { kind: 'results'; deck: DeckId; outcomes: Outcome[]; dailyDate: string | null };

export function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [notebook, setNotebook] = useState<Notebook>(loadNotebook);
  const [screen, setScreen] = useState<Screen>({ kind: 'home' });
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [toastState, setToast] = useState<{ id: number; message: string } | null>(null);
  const roundCount = useRef(0);

  const today = localDateKey();
  const dateKey = utcDateKey();
  const records = Object.values(notebook);

  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveNotebook(notebook), [notebook]);
  useEffect(() => { document.documentElement.lang = settings.lang; }, [settings.lang]);

  useEffect(() => {
    let live = true;
    void (async () => {
      if (!(await isSignedIn()) || !live) return;
      setSignedIn(true);
      const remote = await pullNotebook();
      if (remote && live) setNotebook((local) => mergeNotebooks(local, remote));
    })();
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!toastState) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toastState]);

  const toast = useCallback((message: string) => setToast({ id: Date.now(), message }), []);
  const update = useCallback((patch: Partial<Settings>) => setSettings((prev) => ({ ...prev, ...patch })), []);
  const context = useMemo(() => ({ settings, update }), [settings, update]);

  function go(next: Screen) {
    setScreen(next);
    setNotebookOpen(false);
    window.scrollTo(0, 0);
  }

  function play(deck: DeckId) {
    const isDaily = deck === 'daily';
    const questions = isDaily ? buildDailyRound(dateKey)
      : deck === 'review' ? buildReviewRound(reviewQueue(notebook, today), Math.random)
      : buildRound(deck, Math.random);
    if (questions.length === 0) return;
    roundCount.current += 1;
    go({
      kind: 'game',
      round: {
        key: roundCount.current,
        deck,
        questions,
        dateKey: isDaily ? dateKey : null,
        practice: isDaily && loadDaily(dateKey) !== null,
      },
    });
  }

  function finish(round: Round, outcomes: Outcome[]) {
    const dailyDate = round.practice ? null : round.dateKey;
    if (dailyDate) {
      const result = { dateKey: dailyDate, outcomes };
      saveDaily(result);
      if (signedIn) void saveDailyScore(result);
    }
    if (signedIn) void pushNotebook(notebook);
    go({ kind: 'results', deck: round.deck, outcomes, dailyDate });
  }

  function viewDaily() {
    const result = loadDaily(dateKey);
    if (result) go({ kind: 'results', deck: 'daily', outcomes: result.outcomes, dailyDate: dateKey });
  }

  function deckTitle(deck: DeckId) {
    if (deck === 'all') return <Translation value={s => s.allTitle} />;
    if (deck === 'daily') return <Translation value={s => s.dailyTitle} />;
    if (deck === 'review') return <Translation value={s => s.reviewTitle} />;
    return <Translation value={FAMILIES[deck].title} />;
  }

  return (
    <AppContext value={context}>
      <header className="site-header">
        <button type="button" className="brand" onClick={() => go({ kind: 'home' })}>
          <img src="/favicon.svg" width="26" height="26" alt="" />
          <span>AWS Service Karuta</span>
        </button>
        <div className="header-tools">
          <button type="button" className="btn quiet-btn" onClick={() => setNotebookOpen(true)}>
            <Translation value={s => s.notebookShort} />{records.length > 0 && <span className="count">{records.length}</span>}
          </button>
          <LanguageToggle />
        </div>
      </header>

      {screen.kind === 'home' && (
        <Home
          dateKey={dateKey}
          daily={loadDaily(dateKey)}
          reviewCount={reviewQueue(notebook, today).length}
          onPlay={play}
          onViewDaily={viewDaily}
        />
      )}
      {screen.kind === 'game' && (
        <Game
          key={screen.round.key}
          title={deckTitle(screen.round.deck)}
          questions={screen.round.questions}
          practice={screen.round.practice}
          onSlap={(o) => setNotebook((book) => recordSlap(book, o, today))}
          onFinish={(outcomes) => finish(screen.round, outcomes)}
          onExit={() => go({ kind: 'home' })}
        />
      )}
      {screen.kind === 'results' && (
        <Results
          title={deckTitle(screen.deck)}
          outcomes={screen.outcomes}
          dailyDate={screen.dailyDate}
          canReview={records.length > 0 && screen.deck !== 'review'}
          onAgain={() => (screen.deck === 'review' && records.length === 0 ? go({ kind: 'home' }) : play(screen.deck))}
          onReview={() => play('review')}
          onHome={() => go({ kind: 'home' })}
          toast={toast}
        />
      )}

      <footer className="site-footer"><Translation value={s => s.footer} /></footer>

      {notebookOpen && (
        <NotebookDialog
          notebook={notebook}
          today={today}
          signedIn={signedIn}
          onReview={() => play('review')}
          onClear={() => {
            setNotebook({});
            if (signedIn) void clearRemoteNotebook();
          }}
          onSignedOut={() => setSignedIn(false)}
          onClose={() => setNotebookOpen(false)}
        />
      )}
      <div className="toast-region" role="status">
        {toastState && <p key={toastState.id} className="toast">{toastState.message}</p>}
      </div>
    </AppContext>
  );
}
