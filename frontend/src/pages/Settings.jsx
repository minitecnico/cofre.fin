import { useState, useEffect } from 'react';
import { Mail, User as UserIcon, CheckCircle2, X, Shuffle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTour } from '../context/TourContext';
import ChangePasswordModal from '../components/ChangePasswordModal';
import GoogleIcon from '../components/GoogleIcon';
import FeedbackModal from '../components/FeedbackModal';
import AppIcon from '../components/AppIcon';
import Avatar from '../components/Avatar';
import { useAvatars, shuffleMyAvatar } from '../hooks/useAvatars';

/**
 * Página de Ajustes — versão minimalista.
 * Conta + Importar/Exportar + Alterar senha + Sair.
 */
export default function Settings() {
  const { user, logout, listIdentities, linkGoogle, unlinkIdentity } = useAuth();
  const { start: startTour } = useTour();
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [toast, setToast] = useState(null); // { text } | null
  const [shuffling, setShuffling] = useState(false);
  const avatarOf = useAvatars([user?.id]);

  async function handleShuffleAvatar() {
    setShuffling(true);
    try {
      await shuffleMyAvatar(user.id);
    } catch {
      setToast({ text: 'Não deu pra salvar o avatar. Tente de novo.' });
    } finally {
      setShuffling(false);
    }
  }
  const [identities, setIdentities] = useState(null); // null = carregando
  const [linkBusy, setLinkBusy] = useState(false);

  // Auto-dismiss do toast em 4 segundos
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  // Carrega as identidades vinculadas (email/senha, google, ...)
  useEffect(() => {
    let alive = true;
    listIdentities()
      .then((list) => { if (alive) setIdentities(list); })
      .catch(() => { if (alive) setIdentities([]); });
    return () => { alive = false; };
  }, [listIdentities]);

  const googleIdentity = identities?.find((i) => i.provider === 'google') ?? null;

  async function handleLinkGoogle() {
    setLinkBusy(true);
    try {
      await linkGoogle(); // redireciona para o Google; volta para /settings
    } catch (err) {
      setToast({ text: err.message || 'Não foi possível vincular o Google' });
      setLinkBusy(false);
    }
  }

  async function handleUnlinkGoogle() {
    if (!googleIdentity) return;
    // Trava: não deixa remover o último meio de login.
    if ((identities?.length ?? 0) <= 1) {
      setToast({ text: 'Defina uma senha antes de desvincular o Google.' });
      return;
    }
    setLinkBusy(true);
    try {
      await unlinkIdentity(googleIdentity);
      setIdentities((prev) => prev.filter((i) => i.provider !== 'google'));
      setToast({ text: 'Conta Google desvinculada.' });
    } catch (err) {
      setToast({ text: err.message || 'Não foi possível desvincular' });
    } finally {
      setLinkBusy(false);
    }
  }

  function handlePasswordChangeSuccess() {
    setChangePasswordOpen(false);
    setToast({ text: 'Senha alterada com sucesso!' });
  }

  return (
    <div className="space-y-4 md:space-y-6 max-w-2xl">
      <div>
        <p className="text-[10px] md:text-xs uppercase tracking-widest text-ink-500 font-semibold">
          Configurações
        </p>
        <h1 className="font-display text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold mt-1 leading-tight tracking-tight flex items-center gap-2 md:gap-3">
          <AppIcon name="settings" size={40} className="w-8 h-8 md:w-11 md:h-11" />
          <span>Ajustes</span>
        </h1>
      </div>

      {/* Conta */}
      <div className="card-flat p-5 md:p-6">
        <h3 className="font-display text-lg md:text-xl font-bold mb-4 tracking-tight">Sua conta</h3>

        <div className="flex items-center gap-4 mb-5">
          <Avatar seed={avatarOf(user?.id)} size={64} className="shadow-soft" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-bold text-ink-900 truncate">{user?.name}</p>
            <p className="text-sm text-ink-500 truncate">{user?.email}</p>
            <button
              type="button"
              onClick={handleShuffleAvatar}
              disabled={shuffling}
              className="mt-2 inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-full bg-ink-100 text-ink-800 text-xs font-bold hover:bg-ink-200 transition-colors disabled:opacity-60"
            >
              <Shuffle className="w-3.5 h-3.5" /> Sortear outro avatar
            </button>
          </div>
        </div>

        <div className="space-y-2 pt-4 border-t border-ink-100">
          <div className="flex items-center gap-3 px-3 py-2 rounded-xl">
            <UserIcon className="w-4 h-4 text-ink-400" strokeWidth={2} />
            <span className="text-[10px] uppercase tracking-widest text-ink-500 font-semibold w-16">
              Nome
            </span>
            <span className="text-sm font-semibold text-ink-900 truncate">{user?.name}</span>
          </div>
          <div className="flex items-center gap-3 px-3 py-2 rounded-xl">
            <Mail className="w-4 h-4 text-ink-400" strokeWidth={2} />
            <span className="text-[10px] uppercase tracking-widest text-ink-500 font-semibold w-16">
              E-mail
            </span>
            <span className="text-sm font-semibold text-ink-900 truncate">{user?.email}</span>
          </div>
        </div>
      </div>

      {/* Contas vinculadas */}
      <div data-tour="link-accounts" className="card-flat p-5 md:p-6">
        <h3 className="font-display text-lg md:text-xl font-bold mb-1 tracking-tight">Contas vinculadas</h3>
        <p className="text-xs md:text-sm text-ink-500 mb-4">
          Conecte o Google para entrar com um toque, sem digitar senha.
        </p>

        <div className="flex items-center justify-between gap-4 px-3 py-3 rounded-xl bg-ink-50">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white shadow-soft flex items-center justify-center flex-shrink-0">
              <GoogleIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm text-ink-900">Google</p>
              <p className="text-xs text-ink-500 truncate">
                {identities === null
                  ? 'Verificando…'
                  : googleIdentity
                    ? (googleIdentity.identity_data?.email || 'Vinculado')
                    : 'Não vinculado'}
              </p>
            </div>
          </div>

          {identities !== null && (
            googleIdentity ? (
              <button
                onClick={handleUnlinkGoogle}
                disabled={linkBusy}
                className="text-xs font-semibold text-negative hover:underline disabled:opacity-50 flex-shrink-0"
              >
                Desvincular
              </button>
            ) : (
              <button
                onClick={handleLinkGoogle}
                disabled={linkBusy}
                className="text-xs font-semibold text-accent-dark hover:underline disabled:opacity-50 flex-shrink-0"
              >
                {linkBusy ? 'Aguarde…' : 'Vincular'}
              </button>
            )
          )}
        </div>
      </div>

      {/* Alterar senha */}
      <button
        onClick={() => setChangePasswordOpen(true)}
        className="w-full card-flat p-5 md:p-6 text-left transition-all duration-200 hover:border-ink-900/40 group"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <AppIcon name="password" size={48} />
            <div className="min-w-0">
              <p className="font-display font-bold text-base md:text-lg text-ink-900">
                Alterar senha
              </p>
              <p className="text-xs md:text-sm text-ink-500 truncate">
                Troque sua senha de acesso ao Cofre
              </p>
            </div>
          </div>
          <span className="text-ink-400 text-xl flex-shrink-0">→</span>
        </div>
      </button>

      {/* Importar / Exportar */}
      <Link
        to="/import-export"
        className="block w-full card-flat p-5 md:p-6 transition-all duration-200 hover:border-ink-900/40 group"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <AppIcon name="import" size={48} />
            <div className="min-w-0">
              <p className="font-display font-bold text-base md:text-lg text-ink-900">
                Importar e exportar
              </p>
              <p className="text-xs md:text-sm text-ink-500 truncate">
                Baixe seus dados em CSV ou suba uma planilha preenchida
              </p>
            </div>
          </div>
          <span className="text-ink-400 text-xl flex-shrink-0">→</span>
        </div>
      </Link>

      {/* Rever tour guiado */}
      <button
        onClick={startTour}
        className="w-full card-flat p-5 md:p-6 text-left transition-all duration-200 hover:border-ink-900/40 group"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <AppIcon name="tour" size={48} />
            <div className="min-w-0">
              <p className="font-display font-bold text-base md:text-lg text-ink-900">
                Rever tour guiado
              </p>
              <p className="text-xs md:text-sm text-ink-500 truncate">
                Refaça a apresentação interativa do app
              </p>
            </div>
          </div>
          <span className="text-ink-400 text-xl flex-shrink-0">→</span>
        </div>
      </button>

      {/* Problema ou sugestão → aba Mensagens da central do administrador */}
      <button
        onClick={() => setFeedbackOpen(true)}
        className="w-full card-flat p-5 md:p-6 text-left transition-all duration-200 hover:border-ink-900/40 group"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <AppIcon name="feedback" size={48} />
            <div className="min-w-0">
              <p className="font-display font-bold text-base md:text-lg text-ink-900">
                Relatar problema ou sugerir
              </p>
              <p className="text-xs md:text-sm text-ink-500 truncate">
                Algo deu errado ou tem uma ideia? Conte pra gente
              </p>
            </div>
          </div>
          <span className="text-ink-400 text-xl flex-shrink-0">→</span>
        </div>
      </button>

      {/* Sair */}
      <button
        onClick={logout}
        className="w-full card-flat p-5 md:p-6 text-left transition-all duration-200 hover:border-negative/40 group"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <AppIcon name="logout" size={48} />
            <div className="min-w-0">
              <p className="font-display font-bold text-base md:text-lg text-ink-900">
                Sair da conta
              </p>
              <p className="text-xs md:text-sm text-ink-500 truncate">
                Encerra esta sessão neste dispositivo
              </p>
            </div>
          </div>
          <span className="text-ink-400 text-xl flex-shrink-0">→</span>
        </div>
      </button>

      {/* Sobre — bem discreto no rodapé */}
      <p className="text-center text-[10px] uppercase tracking-widest text-ink-400 pt-4">
        Cofre · controle financeiro pessoal
      </p>
      {/* Crédito exigido pela licença CC BY 4.0 dos avatares. */}
      <p className="text-center text-[10px] text-ink-400 !mt-1">
        Avatares: <a href="https://www.dicebear.com/styles/personas/" target="_blank" rel="noreferrer" className="underline">Personas</a> por Draftbit (CC BY 4.0), via DiceBear · Ícones: Fluent Emoji (MIT)
      </p>

      {/* Modal de alterar senha */}
      <ChangePasswordModal
        isOpen={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
        onSuccess={handlePasswordChangeSuccess}
      />

      <FeedbackModal
        isOpen={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        onSent={() => { setFeedbackOpen(false); setToast({ text: 'Mensagem enviada. Obrigado!' }); }}
      />

      {/* Toast flutuante de sucesso */}
      {toast && (
        <div className="fixed top-4 md:top-6 !mt-0 left-1/2 -translate-x-1/2 z-[60] animate-fade-in px-2 max-w-md w-full">
          <div className="bg-gradient-accent text-ink-900 px-4 py-3 rounded-2xl shadow-soft-lg flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-ink-900 flex items-center justify-center flex-shrink-0">
              <CheckCircle2 className="w-5 h-5 text-accent" strokeWidth={2.5} />
            </div>
            <p className="font-bold text-sm flex-1">{toast.text}</p>
            <button
              onClick={() => setToast(null)}
              className="w-6 h-6 rounded-md hover:bg-ink-900/15 flex items-center justify-center transition-colors flex-shrink-0"
              aria-label="Fechar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
