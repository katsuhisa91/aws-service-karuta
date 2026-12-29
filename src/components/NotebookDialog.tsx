import { useEffect, useRef } from 'react';
import { getService } from '../data/services';
import { backendConfigured, signIn, signOut } from '../lib/amplifyBackend';
import { getContrast } from '../lib/contrast';
import { isDue, sortedRecords, type Notebook } from '../lib/srs';
import { useApp } from './AppContext';
import { Translation } from './Translation';
import { ServiceIcon } from './ServiceIcon';

export function NotebookDialog({ notebook, today, signedIn, onReview, onClear, onSignedOut, onClose }: {
  notebook: Notebook;
  today: string;
  signedIn: boolean;
  onReview: () => void;
  onClear: () => void;
  onSignedOut: () => void;
  onClose: () => void;
}) {
  const { s, settings } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const records = sortedRecords(notebook);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="notebook"
      aria-labelledby="notebook-title"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="notebook-inner">
        <header>
          <h2 id="notebook-title"><Translation value={s => s.notebook} /></h2>
          <button type="button" className="btn quiet-btn" onClick={onClose}>{s.close}</button>
        </header>
        {records.length === 0 ? (
          <div className="empty">
            <p><b><Translation value={s => s.nbEmptyTitle} /></b></p>
            <p className="quiet"><Translation value={s => s.nbEmpty} /></p>
          </div>
        ) : (
          <>
            <p className="quiet"><Translation value={s => s.nbIntro} /></p>
            <ul className="records">
              {records.map((r) => {
                const service = getService(r.serviceId);
                const top = Object.entries(r.confusions).sort((a, b) => b[1] - a[1])[0]?.[0];
                return (
                  <li key={r.serviceId}>
                    {settings.cardMode === 'icon' && <ServiceIcon id={service.id} size={36} />}
                    <div>
                      <p className="record-head">
                        <b>{service.name}</b>
                        <span className={isDue(r, today) ? 'due' : 'quiet'}><Translation value={s => isDue(r, today) ? s.nbDue : s.nbNext(r.due)} /></span>
                      </p>
                      <p className="record-meta">
                        <span className="boxes" aria-hidden="true">
                          {[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= r.box ? 'on' : ''} />)}
                        </span>
                        <Translation value={s => `${s.nbBox(r.box)} · ${s.nbMistakes(r.mistakes)}`} />
                        {top && <span className="record-confusion"><Translation value={s => s.nbConfused(getService(top).name)} /></span>}
                      </p>
                      {top && top !== service.id && <p><Translation value={getContrast(service.id, top).text} /></p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {(records.length > 0 || backendConfigured) && (
          <footer>
            {records.length > 0 && (
              <>
                <button type="button" className="btn primary" onClick={onReview}><Translation value={s => s.reviewPlay} /></button>
                <button type="button" className="btn" onClick={() => { if (window.confirm(s.nbClearConfirm)) onClear(); }}>
                  <Translation value={s => s.nbClear} />
                </button>
              </>
            )}
            {backendConfigured && (signedIn
              ? <button type="button" className="btn" onClick={() => void signOut().then(onSignedOut)}><Translation value={s => s.signOut} /></button>
              : <button type="button" className="btn" onClick={() => void signIn()}><Translation value={s => s.signIn} /></button>)}
          </footer>
        )}
      </div>
    </dialog>
  );
}
