import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { getService } from '../data/services';
import { getContrast } from '../lib/contrast';
import type { Question } from '../lib/deck';
import { TIER_POINTS, scoreSlap, totalScore, type Outcome, type Tier } from '../lib/scoring';
import { hasSlapped, rememberSlap } from '../lib/storage';
import { speak, stopSpeaking } from '../lib/speech';
import { useApp } from './AppContext';
import { Translation } from './Translation';
import { ServiceIcon } from './ServiceIcon';
import { PlayToggles } from './Toggles';

const TIERS: readonly Tier[] = [1, 2, 3];

export function Game({ title, questions, practice, onSlap, onFinish, onExit }: {
  title: React.ReactNode;
  questions: Question[];
  practice: boolean;
  onSlap: (outcome: Outcome) => void;
  onFinish: (outcomes: Outcome[]) => void;
  onExit: () => void;
}) {
  const { s } = useApp();
  const [coach] = useState(() => !hasSlapped());
  const [index, setIndex] = useState(0);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const question = questions[index]!;
  const outcome = outcomes[index];
  const streak = outcomes.at(-1)?.streak ?? 0;

  function slap(pickedId: string, tier: Tier) {
    const result = scoreSlap({ answerId: question.answerId, pickedId, tier }, streak);
    if (coach && index === 0) rememberSlap();
    setOutcomes([...outcomes, result]);
    onSlap(result);
  }

  function next() {
    if (index + 1 < questions.length) setIndex(index + 1);
    else onFinish(outcomes);
  }

  return (
    <main className="game">
      <div className="game-bar">
        <button type="button" className="btn quiet-btn" aria-label={s.exitLabel} onClick={onExit}>{s.exit}</button>
        <h1 className="game-title">{title}{practice && <span className="tag"><Translation value={s => s.practice} /></span>}</h1>
        <PlayToggles />
      </div>
      <div className="score-bar">
        <span><Translation value={s => s.progress(index + 1, questions.length)} /></span>
        <span className="score-group">
          <span><Translation value={s => s.combo} /> <b>{streak}</b></span>
          <span><Translation value={s => s.score} /> <b>{totalScore(outcomes)}</b></span>
        </span>
      </div>
      {coach && index === 0 && <p className="coach" aria-hidden={!!outcome}><Translation value={s => s.coach} /></p>}
      <Turn
        key={index}
        question={question}
        outcome={outcome}
        isLast={index + 1 === questions.length}
        onSlap={slap}
        onNext={next}
      />
    </main>
  );
}

function Turn({ question, outcome, isLast, onSlap, onNext }: {
  question: Question;
  outcome: Outcome | undefined;
  isLast: boolean;
  onSlap: (pickedId: string, tier: Tier) => void;
  onNext: () => void;
}) {
  const { s, tx, lang, settings } = useApp();
  const [phone, setPhone] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  const [clueHeight, setClueHeight] = useState<number>();
  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)');
    const resize = () => setPhone(media.matches);
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);
  const [tier, setTier] = useState<Tier>(1);
  const [paused, setPaused] = useState(false);
  const [inspected, setInspected] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const clueRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const answered = outcome !== undefined;
  const answer = getService(question.answerId);

  const revealNext = () => setTier((t) => (t < 3 ? ((t + 1) as Tier) : t));

  function choose(id: string) {
    if (!answered) {
      setClueHeight(clueRef.current?.getBoundingClientRect().height);
      onSlap(id, tier);
    }
    else if (id !== question.answerId) setInspected(id);
  }

  // Focus follows the round so keyboard and screen-reader players never lose their place.
  useEffect(() => {
    (answered ? nextRef : clueRef).current?.focus({ preventScroll: true });
    const root = rootRef.current;
    if (!answered && root && root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start' });
  }, [answered]);

  const clue = tx(answer.clues[tier - 1]!);
  useEffect(() => {
    if (!settings.voice || answered) return;
    speak(clue, lang);
    return stopSpeaking;
  }, [clue, lang, settings.voice, answered]);

  // Re-subscribed on every render, so the handler always sees current state.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
      const target = e.target instanceof Element ? e.target : null;
      const onControl = target?.closest('button, summary, a') ?? null;
      if (e.repeat) {
        // A held key must not slap a card and then skip its explanation.
        if (e.key === 'Enter' || e.key === ' ') e.preventDefault();
        return;
      }
      if (/^[1-9]$/.test(e.key)) {
        const id = question.board[Number(e.key) - 1];
        if (id) choose(id);
      } else if (e.key === 'Enter') {
        if (answered && !onControl) onNext();
      } else if (!answered && (e.key.toLowerCase() === 'n' || (e.key === ' ' && !onControl))) {
        e.preventDefault();
        revealNext();
      } else if (!answered && e.key.toLowerCase() === 'p' && tier < 3) {
        setPaused((p) => !p);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  /** After a mouse or touch click, release focus so Space and Enter act as game shortcuts. */
  function releasePointerFocus(e: MouseEvent) {
    if (e.detail > 0 && document.activeElement instanceof HTMLElement && document.activeElement !== nextRef.current) {
      document.activeElement.blur();
    }
  }

  const compareId = inspected
    ?? (outcome && !outcome.correct ? outcome.pickedId : question.board.find((id) => answer.confusedWith[0] === id))
    ?? question.board.find((id) => id !== answer.id)!;

  const explanation = outcome && (
    <>
      {phone && (
        <>
          {!outcome.correct && <p className="quiet"><Translation value={s => s.youPicked(getService(outcome.pickedId).name)} /></p>}
          <p><Translation value={answer.responsibility} /></p>
        </>
      )}
      <div className="contrast">
        <h3><Translation value={s => s.whyNot} /></h3>
        <p className="contrast-pair">{answer.name} <span>{s.versus}</span> {getService(compareId).name}</p>
        <p className="contrast-text" aria-live="polite"><Translation value={getContrast(answer.id, compareId).text} /></p>
        <p className="quiet"><Translation value={s => s.whyNotHint} /></p>
      </div>
      {answer.note && <p className="note"><Translation value={answer.note} /></p>}
      <details>
        <summary>{s.clueRecap}</summary>
        <ol className="recap">{answer.clues.map((c, i) => <li key={i}><Translation value={c} /></li>)}</ol>
      </details>
    </>
  );

  return (
    <div className="turn" ref={rootRef} onClick={releasePointerFocus}>
      <section className={`reading ${answered ? (outcome.correct ? 'is-correct' : 'is-wrong') : ''}`} aria-label={s.readingCard}>
        <div className="reading-spine" lang="ja" aria-hidden="true">{answered ? '答え' : '読み札'}</div>
        {!outcome ? (
          <div className="reading-body" ref={clueRef} tabIndex={-1}>
            <ol className="clues" aria-live="polite">
              {TIERS.slice(0, tier).map((n) => (
                <li key={n} className={n === tier ? 'current' : 'read'}>
                  <span className="clue-label">{s.hint(n)} · {s.pts(TIER_POINTS[n])}</span>
                  <p><Translation value={answer.clues[n - 1]!} /></p>
                </li>
              ))}
            </ol>
            {tier < 3 ? (
              <>
                <div className="timer" aria-hidden="true">
                  <div key={tier} className="timer-fill" style={{ animationPlayState: paused ? 'paused' : 'running' }} onAnimationEnd={revealNext} />
                </div>
                <div className="reading-actions">
                  <button type="button" className="btn" onClick={revealNext}>{s.nextHint}</button>
                  <button type="button" className="btn" aria-pressed={paused} onClick={() => setPaused(!paused)}>
                    <Translation value={s => paused ? s.resume : s.pause} />
                  </button>
                </div>
              </>
            ) : (
              <p className="quiet last-hint"><Translation value={s => s.lastHint} /></p>
            )}
          </div>
        ) : (
          <div className="reading-body" style={{ minHeight: phone ? clueHeight : undefined }}>
            <div className="verdict" role="status">
              <p className="verdict-word">
                <Translation value={s => outcome.correct ? s.correct : s.wrong} />
                {outcome.correct && (
                  <span className="verdict-points">
                    +{outcome.base}{outcome.bonus > 0 && <small> <Translation value={s => s.comboPart(outcome.bonus)} /></small>}
                  </span>
                )}
              </p>
              {!phone && !outcome.correct && <p className="quiet"><Translation value={s => s.youPicked(getService(outcome.pickedId).name)} /></p>}
              <div className="answer-line">
                {settings.cardMode === 'icon' && <ServiceIcon id={answer.id} size={44} />}
                <div>
                  <h2>{answer.name}</h2>
                  {!phone && <p><Translation value={answer.responsibility} /></p>}
                </div>
              </div>
            </div>
            {!phone && explanation}
            <button type="button" className="btn primary next" ref={nextRef} onClick={onNext}>
              <Translation value={s => isLast ? s.seeResults : s.nextCard} />
            </button>
          </div>
        )}
      </section>

      <section className="tatami" aria-label={s.board}>
        <ul className={`board size-${question.board.length}`}>
          {question.board.map((id, i) => {
            const service = getService(id);
            const isAnswer = answered && id === answer.id;
            const isMiss = answered && !outcome.correct && id === outcome.pickedId;
            const state = [
              answered && 'done',
              isAnswer && 'answer',
              isAnswer && outcome.correct && 'slapped',
              isMiss && 'miss',
              answered && id === compareId && 'compared',
            ].filter(Boolean).join(' ');
            return (
              <li key={id}>
                <button type="button" className={`torifuda ${settings.cardMode} ${state}`} onClick={() => choose(id)}>
                  <kbd aria-hidden="true">{i + 1}</kbd>
                  {settings.cardMode === 'icon' && <ServiceIcon id={id} size={52} />}
                  <span className="torifuda-name">{service.name}</span>
                  {settings.cardMode === 'text' && <span className="badge"><Translation value={service.category} /></span>}
                  {(isAnswer || isMiss) && <span className="stamp"><Translation value={s => isAnswer ? s.answer : s.yourSlap} /></span>}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="keys" aria-hidden="true">
          <span><kbd>1</kbd>–<kbd>{question.board.length}</kbd> <Translation value={s => answered ? s.keysAfter[0] : s.keysPlay[0]} /></span>
          {answered ? (
            <span><kbd>Enter</kbd> <Translation value={s => s.keysAfter[1]} /></span>
          ) : (
            <>
              <span><kbd>Space</kbd> <Translation value={s => s.keysPlay[1]} /></span>
              <span><kbd>P</kbd> <Translation value={s => s.keysPlay[2]} /></span>
            </>
          )}
        </p>
      </section>
      {phone && outcome && <div className="explanation">{explanation}</div>}
    </div>
  );
}
