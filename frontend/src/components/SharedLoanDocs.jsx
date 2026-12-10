import { useEffect, useState } from 'react';
import { Paperclip, FileText, Loader2, Check } from 'lucide-react';
import { loanService } from '../services';
import { RECEIPT_ACCEPT } from '../constants';
import { formatDate } from '../utils/format';

const NAME_KEY = 'cofre_doc_sender';

/**
 * Documentos do empréstimo para quem NÃO é o dono — link público (`code`) ou
 * quem acompanha pelo @nick (`groupId`). Só aparece com o envio ligado pelo
 * dono (`statement.share_docs`): lista o que já existe e deixa enviar mais.
 * No link (sem login) pede um nome opcional, lembrado neste aparelho.
 */
export default function SharedLoanDocs({ statement, code = null, groupId = null, onUploaded }) {
  const [docs, setDocs] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);
  const [sender, setSender] = useState(() => {
    try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; }
  });

  useEffect(() => {
    if (!statement?.share_docs) return;
    loanService.sharedDocUrls(statement.documents).then(setDocs).catch(() => setDocs(statement.documents || []));
  }, [statement]);

  if (!statement?.share_docs) return null;

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      if (code) { try { localStorage.setItem(NAME_KEY, sender.trim()); } catch { /* só não lembra */ } }
      await loanService.uploadSharedDoc({ code, groupId }, file, sender.trim());
      setSent(true);
      setTimeout(() => setSent(false), 2500);
      await onUploaded?.();
    } catch (err) {
      setError(err.message || 'Não foi possível enviar. Tente de novo.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-hairline-light bg-white p-4 space-y-3">
      <div>
        <p className="font-display font-bold flex items-center gap-1.5"><Paperclip className="w-4 h-4" /> Documentos</p>
        <p className="text-sm text-ink-500 mt-0.5">Comprovantes e documentos do empréstimo. Você também pode enviar — imagem ou PDF, até 5 MB.</p>
      </div>

      <div className={`grid gap-2 ${code ? 'grid-cols-1 sm:grid-cols-[1fr_auto]' : 'grid-cols-1'}`}>
        {code && (
          <input className="input-field" value={sender} onChange={(e) => setSender(e.target.value)} maxLength={80}
            placeholder="Seu nome (opcional)" />
        )}
        <label className={`flex items-center justify-center gap-2 px-4 min-h-[44px] border border-dashed border-ink-300 rounded-xl text-sm font-bold text-ink-700 transition-colors ${
          uploading ? 'opacity-60 pointer-events-none' : 'hover:bg-ink-50 cursor-pointer'}`}>
          {uploading ? <><Loader2 className="w-4 h-4 animate-spin" /> Enviando…</>
            : sent ? <><Check className="w-4 h-4 text-positive" /> Enviado</>
              : <><Paperclip className="w-4 h-4" /> Enviar documento</>}
          <input type="file" accept={RECEIPT_ACCEPT} onChange={handleFile} disabled={uploading} className="sr-only" />
        </label>
      </div>

      {error && <div className="px-4 py-3 bg-red-50 border border-negative text-negative text-sm rounded-xl">{error}</div>}

      {docs === null ? (
        <div className="h-14 bg-ink-100 animate-pulse rounded-xl" />
      ) : docs.length === 0 ? (
        <p className="text-sm text-ink-500 text-center py-2">Nenhum documento ainda.</p>
      ) : (
        <ul className="space-y-2">
          {docs.map((d) => (
            <li key={d.path}>
              <a href={d.url || undefined} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-3 p-2 rounded-xl border border-ink-200 hover:bg-ink-50 min-w-0">
                <div className="w-12 h-12 rounded-lg bg-ink-100 overflow-hidden flex items-center justify-center flex-shrink-0">
                  {d.mime?.startsWith('image/') && d.url
                    ? <img src={d.url} alt="" className="w-full h-full object-cover" />
                    : <FileText className="w-5 h-5 text-ink-500" />}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{d.name}</p>
                  <p className="text-xs text-ink-500 truncate">
                    {[d.sender && `Enviado por ${d.sender}`, formatDate(new Date(d.created_at), 'long')].filter(Boolean).join(' · ')}
                  </p>
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
