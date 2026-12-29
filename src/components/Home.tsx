import { Translation } from './Translation';
import { FAMILIES, getService } from '../data/services';
import { DECK_IDS, ROUND_SIZE, deckServiceIds, type DeckId } from '../lib/deck';
import type { DailyResult } from '../lib/storage';
import { useApp } from './AppContext';
import { ServiceIcon } from './ServiceIcon';
import { PlayToggles } from './Toggles';

const displayCards = ['sqs', 'lambda', 's3', 'dynamodb', 'sns', 'cloudfront'];

export function Home({ dateKey, daily, reviewCount, onPlay, onViewDaily }: {
  dateKey: string;
  daily: DailyResult | null;
  reviewCount: number;
  onPlay: (deck: DeckId) => void;
  onViewDaily: () => void;
}) {
  const { s } = useApp();

  return (
    <main className="home">
      <section className="hero">
        <div className="tatami showcase">
          <div className="reading">
            <div className="reading-spine" lang="ja" aria-hidden="true">読み札</div>
            <h1><Translation value={s => s.tagline} /><Translation value={s => s.taglineAction} /></h1>
          </div>
          <div className="board" aria-hidden="true">
            {displayCards.map((id) => (
              <div className="torifuda" key={id}>
                <ServiceIcon id={id} size={72} />
                <span className="torifuda-name">{getService(id).name}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="start">
          <p>{daily ? <Translation value={s => s.allTitle} /> : <><Translation value={s => s.dailyTitle} /> · <time>{dateKey}</time></>}</p>
          <button type="button" className="btn primary" onClick={() => onPlay(daily ? 'all' : 'daily')}>{s.play}</button>
          {daily && <button type="button" className="btn quiet-btn" onClick={onViewDaily}>{s.dailyView}</button>}
        </div>
      </section>
      <section aria-labelledby="decks-title">
        <div className="section-head">
          <h2 id="decks-title"><Translation value={s => s.decksTitle} /></h2>
          <PlayToggles />
        </div>
        <ul className="deck-grid">
          {[...DECK_IDS, 'review' as const].map((id) => {
            if (id === 'review' && !reviewCount) return null;
            const count = id === 'review' ? reviewCount : deckServiceIds(id).length;
            return (
              <li key={id}>
                <button type="button" className="deck" disabled={!count} onClick={() => onPlay(id)}>
                  <span><Translation value={id === 'review' ? s => s.reviewTitle : id === 'all' ? s => s.allTitle : FAMILIES[id].title} /></span>
                  <span className="quiet"><Translation value={s => s.cards(Math.min(ROUND_SIZE, count))} /></span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
