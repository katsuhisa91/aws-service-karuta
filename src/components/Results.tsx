import { useEffect, useRef, useState } from 'react';
import { SERVICES, getService } from '../data/services';
import { verifyDaily } from '../lib/amplifyBackend';
import { copyText } from '../lib/clipboard';
import { getContrast } from '../lib/contrast';
import { shareText } from '../lib/daily';
import { bestStreak, medalFor, totalScore, type Outcome } from '../lib/scoring';
import { useApp } from './AppContext';
import { ServiceIcon } from './ServiceIcon';

/** `whenToPick` is written to follow "Pick it when"; in the table it stands alone. */
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function Results({ title, outcomes, dailyDate, canReview, onAgain, onReview, onHome, toast }: {
  title: string;
  outcomes: Outcome[];
  /** Set only for the official daily attempt. */
  dailyDate: string | null;
  canReview: boolean;
  onAgain: () => void;
  onReview: () => void;
  onHome: () => void;
  toast: (message: string) => void;
}) {
  const { s, tx, settings } = useApp();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [verified, setVerified] = useState<boolean | null>(null);
  const missed = outcomes.filter((o) => !o.correct);
  const met = new Set(outcomes.flatMap((o) => [o.answerId, o.pickedId]));
  const rows = SERVICES.filter((service) => met.has(service.id));
  const share = dailyDate ? shareText(dailyDate, outcomes, window.location.origin) : null;

  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    if (!dailyDate) return;
    let live = true;
    void verifyDaily({ dateKey: dailyDate, outcomes }).then((v) => live && setVerified(v));
    return () => { live = false; };
  }, [dailyDate, outcomes]);

  return (
    <main className="results">
      <section className="summary">
        <div>
          <p className="quiet">{title}</p>
          <h1 ref={headingRef} tabIndex={-1}>{s.roundDone}</h1>
          <dl className="stats">
            <div><dt>{s.score}</dt><dd>{totalScore(outcomes)}</dd></div>
            <div><dt>{s.accuracy}</dt><dd>{outcomes.filter((o) => o.correct).length}/{outcomes.length}</dd></div>
            <div><dt>{s.bestCombo}</dt><dd>{bestStreak(outcomes)}</dd></div>
          </dl>
          <div className="actions">
            <button type="button" className="btn primary" onClick={onAgain}>{dailyDate ? s.practiceAgain : s.again}</button>
            {canReview && <button type="button" className="btn" onClick={onReview}>{s.reviewTitle}</button>}
            <button type="button" className="btn" onClick={onHome}>{s.home}</button>
          </div>
        </div>
        {share && (
          <div className="share">
            <h2>{s.share}</h2>
            <pre>{share}</pre>
            <button
              type="button"
              className="btn primary"
              onClick={async () => toast((await copyText(share)) ? s.copied : s.copyFailed)}
            >
              {s.copy}
            </button>
            {verified !== null && <p className="quiet">{verified ? s.verified : s.notVerified}</p>}
          </div>
        )}
      </section>

      <section>
        <h2>{s.perCard}</h2>
        <ol className="card-log">
          {outcomes.map((o) => (
            <li key={o.answerId}>
              <span className="medal" role="img" aria-label={o.correct ? `${s.correct} ${s.hint(o.tier)}` : s.wrong}>{medalFor(o)}</span>
              <span>{getService(o.answerId).name}</span>
              <span className="log-points">{o.base + o.bonus}</span>
            </li>
          ))}
        </ol>
      </section>

      {missed.length > 0 && (
        <section>
          <h2>{s.missedTitle}</h2>
          <ul className="missed">
            {missed.map((o) => (
              <li key={o.answerId}>
                <p className="contrast-pair">{getService(o.answerId).name} <span>{s.versus}</span> {getService(o.pickedId).name}</p>
                <p>{tx(getContrast(o.answerId, o.pickedId).text)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>{s.matrixTitle}</h2>
        <p className="quiet">{s.matrixIntro}</p>
        <table className="matrix">
          <thead>
            <tr>
              <th scope="col">{s.colService}</th>
              <th scope="col">{s.colResponsibility}</th>
              <th scope="col">{s.colWhen}</th>
              <th scope="col">{s.colConfused}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((service) => (
              <tr key={service.id}>
                <th scope="row">
                  <span className="matrix-service">
                    {settings.cardMode === 'icon' && <ServiceIcon id={service.id} size={32} />}
                    {service.name}
                  </span>
                </th>
                <td data-label={s.colResponsibility}>{tx(service.responsibility)}</td>
                <td data-label={s.colWhen}>
                  {capitalize(tx(service.whenToPick))}
                  {service.note && <span className="note">{tx(service.note)}</span>}
                </td>
                <td data-label={s.colConfused}>
                  {service.confusedWith.slice(0, 3).map((id) => getService(id).name).join(settings.lang === 'ja' ? '、' : ', ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
