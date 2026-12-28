import { FAMILIES } from '../data/services';
import { DECK_IDS, ROUND_SIZE, deckServiceIds, type DeckId } from '../lib/deck';
import { medalFor, totalScore } from '../lib/scoring';
import type { DailyResult } from '../lib/storage';
import { useApp } from './AppContext';
import { ServiceIcon } from './ServiceIcon';
import { PlayToggles } from './Toggles';

export function Home({ dateKey, daily, weakCount, dueCount, onPlay, onViewDaily }: {
  dateKey: string;
  daily: DailyResult | null;
  weakCount: number;
  dueCount: number;
  onPlay: (deck: DeckId) => void;
  onViewDaily: () => void;
}) {
  const { s, tx, settings } = useApp();

  return (
    <main className="home">
      <section className="hero">
        <div>
          <h1>{s.tagline}</h1>
          <p className="lede">{s.intro}</p>
        </div>
        <div className="daily-card">
          <h2>{s.dailyTitle}</h2>
          <p className="daily-date">{dateKey}</p>
          {daily ? (
            <>
              <p className="medals" aria-hidden="true">{daily.outcomes.map(medalFor).join('')}</p>
              <p>{s.dailyDone(totalScore(daily.outcomes))}</p>
              <button type="button" className="btn primary" onClick={onViewDaily}>{s.dailyView}</button>
            </>
          ) : (
            <>
              <p>{s.dailyBlurb}</p>
              <button type="button" className="btn primary" onClick={() => onPlay('daily')}>{s.dailyPlay}</button>
            </>
          )}
        </div>
      </section>

      <section className="how" aria-labelledby="how-title">
        <h2 id="how-title">{s.howTitle}</h2>
        <ol>
          {s.how.map(([points, title, text]) => (
            <li key={points}>
              <strong className="points">{s.pts(Number(points))}</strong>
              <span><b>{title}</b> {text}</span>
            </li>
          ))}
        </ol>
        <p className="quiet">{s.comboRule}</p>
      </section>

      <section aria-labelledby="decks-title">
        <div className="section-head">
          <h2 id="decks-title">{s.decksTitle}</h2>
          <PlayToggles />
        </div>
        <ul className="deck-grid">
          {DECK_IDS.map((id) => {
            const ids = deckServiceIds(id);
            const info = id === 'all'
              ? { title: s.allTitle, blurb: s.allBlurb, kanji: '全' }
              : { title: tx(FAMILIES[id].title), blurb: tx(FAMILIES[id].blurb), kanji: FAMILIES[id].kanji };
            return (
              <li key={id}>
                <button type="button" className="deck" onClick={() => onPlay(id)}>
                  <span className="deck-kanji" lang="ja" aria-hidden="true">{info.kanji}</span>
                  <span className="deck-body">
                    <span className="deck-title">{info.title}</span>
                    <span className="deck-blurb">{info.blurb}</span>
                    <span className="deck-foot">
                      <span>{s.cards(Math.min(ROUND_SIZE, ids.length))}</span>
                      {settings.cardMode === 'icon' && id !== 'all' && (
                        <span className="deck-icons">
                          {ids.slice(0, 6).map((sid) => <ServiceIcon key={sid} id={sid} size={20} />)}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
          <li>
            <button type="button" className="deck review" disabled={weakCount === 0} onClick={() => onPlay('review')}>
              <span className="deck-kanji" lang="ja" aria-hidden="true">復</span>
              <span className="deck-body">
                <span className="deck-title">{s.reviewTitle}</span>
                <span className="deck-blurb">
                  {weakCount === 0 ? s.reviewEmpty : dueCount > 0 ? s.reviewDue(dueCount) : s.reviewNoneDue(weakCount)}
                </span>
              </span>
            </button>
          </li>
        </ul>
        <p className="quiet">{s.textModeHint}</p>
      </section>
    </main>
  );
}
