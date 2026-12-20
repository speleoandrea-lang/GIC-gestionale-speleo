import { useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { RoleProvider, useRole } from '@/lib/RoleContext';
import { ConfigurazioneProvider, useConfigurazione } from '@/lib/ConfigurazioneContext';
import Login from '@/components/Login';
import Layout, { type PageKey } from '@/components/Layout';
import Magazzino from '@/pages/Magazzino';
import CaricoScarico from '@/pages/CaricoScarico';
import Progetti from '@/pages/Progetti';
import Attivita from '@/pages/Attivita';
import Soci from '@/pages/Soci';
import Magazzinieri from '@/pages/Magazzinieri';
import Rendiconto from '@/pages/Rendiconto';
import Pianificazione from '@/pages/Pianificazione';
import TipologieArticoli from '@/pages/TipologieArticoli';
import Configurazione from '@/pages/Configurazione';
import { supabase } from '@/lib/supabase';
import { Compass, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import AvvioGuidato from '@/components/AvvioGuidato';
import WizardMovimenta from '@/components/WizardMovimenta';
import { SceltaProgettoModal, SceltaArticoloModal } from '@/components/SceltaRapidaModal';
import type { AzioneRapida, AzioneRapidaTipo } from '@/lib/azioniRapide';
import type { MaterialeV } from '@/lib/types';

export interface DettaglioRichiesto {
  tipo: 'attivita' | 'progetto';
  id: string;
  tab?: 'uscite' | 'materiale';
  apriTrasforma?: boolean;
}

function ScegliPassword() {
  const [password, setPassword] = useState('');
  const [conferma, setConferma] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setError(null);
    if (password.length < 8) { setError('La password deve essere di almeno 8 caratteri.'); return; }
    if (password !== conferma) { setError('Le due password non coincidono.'); return; }
    setSaving(true);
    const { error: err } = await supabase.auth.updateUser({
      password,
      data: { must_change_password: false },
    });
    setSaving(false);
    if (err) { setError(err.message); return; }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-blu-sfondo px-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8 gap-3">
          <div className="w-16 h-16 rounded-2xl bg-giallo-logo flex items-center justify-center shadow-lg">
            <KeyRound className="w-8 h-8 text-blu-logo" />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-bold text-blu-logo tracking-tight">Scegli la tua password</h1>
            <p className="text-blu-logo/70 text-sm mt-1">
              Al primo accesso devi scegliere una nuova password per continuare.
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-xl shadow-blu-logo/15 p-8 border border-blu-logo/10">
          <div className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-blu-logo mb-1.5">Nuova password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-blu-logo focus:outline-none focus:ring-2 focus:ring-blu-logo/30 focus:border-blu-logo/40 transition"
              />
              <p className="text-xs text-slate-500 mt-1">Minimo 8 caratteri.</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-blu-logo mb-1.5">Conferma password</label>
              <input
                type="password"
                value={conferma}
                onChange={(e) => setConferma(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-blu-logo focus:outline-none focus:ring-2 focus:ring-blu-logo/30 focus:border-blu-logo/40 transition"
              />
            </div>
            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}
            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-giallo-logo text-blu-logo font-semibold shadow-md hover:brightness-95 focus:outline-none focus:ring-2 focus:ring-blu-logo/30 disabled:opacity-60 disabled:cursor-not-allowed transition"
            >
              {saving && <Loader2 className="w-5 h-5 animate-spin" />}
              Salva e continua
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
function AccettaPrivacy({ userId, email, onAccettata }: { userId: string; email: string; onAccettata: () => void }) {
  const [trattamento, setTrattamento] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConferma = async () => {
    setError(null);
    if (!trattamento) {
      setError('Devi accettare il trattamento dei dati personali per poter accedere al gestionale.');
      return;
    }
    setSaving(true);
    const { error: errInsert } = await supabase
      .from('registro_autorizzazioni_privacy')
      .insert({
        user_id: userId,
        email: email,
        versione_informativa: 'v1.0',
        consenso_trattamento: true,
        consenso_marketing: marketing,
        data_accettazione: new Date().toISOString(),
        user_agent: navigator.userAgent,
        stato: 'accettato',
      });
    setSaving(false);
    if (errInsert) {
      setError('Errore nel salvataggio del consenso: ' + errInsert.message);
      return;
    }
    onAccettata();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-blu-sfondo px-4 py-8">
      <div className="w-full max-w-lg">
        <div className="flex flex-col items-center mb-6 gap-3">
          <div className="w-16 h-16 rounded-2xl bg-giallo-logo flex items-center justify-center shadow-lg">
            <ShieldCheck className="w-8 h-8 text-blu-logo" />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-bold text-blu-logo tracking-tight">Informativa Privacy e Consenso</h1>
            <p className="text-blu-logo/70 text-sm mt-1">
              Prima di continuare, prendi visione dell'informativa e conferma il consenso al trattamento dei dati.
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-xl shadow-blu-logo/15 p-6 sm:p-8 border border-blu-logo/10 space-y-5">
                    <div className="h-52 overflow-y-auto rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 space-y-2.5 leading-relaxed">
            <p className="font-semibold text-blu-logo">
              Informativa sul trattamento dei dati personali (Art. 13 Regolamento UE 2016/679 - GDPR)
            </p>
            <p>
              <strong>Titolare del trattamento:</strong> Speleo Club Teramo E.T.S., con sede legale in Via Nazionale, 64039 Penna Sant'Andrea (TE) – Email: <span className="underline">segreteria@speleoclubteramo.it</span>.
            </p>
            <p>
              <strong>Finalità e base giuridica:</strong> I dati personali conferiti (anagrafica, recapiti, partecipazioni ad attività, uscite ed escursioni, movimenti e prestiti di materiale tecnico) sono trattati esclusivamente per l'esecuzione del rapporto associativo (art. 6, par. 1, lett. b GDPR) e per adempiere agli obblighi di legge, fiscali e assicurativi previsti per gli Enti del Terzo Settore (art. 6, par. 1, lett. c GDPR).
            </p>
            <p>
              <strong>Modalità di trattamento e destinatari:</strong> Il trattamento avviene tramite strumenti informatici protetti da credenziali personali. I dati non saranno diffusi; potranno essere comunicati esclusivamente a compagnie assicurative, enti di promozione sportiva/speleologica (es. SSI, CAI, CNSAS) o consulenti fiscali/legali nei limiti strettamente necessari alle finalità istituzionali.
            </p>
            <p>
              <strong>Conservazione e diritti dell'interessato:</strong> I dati sono conservati per tutta la durata del vincolo associativo e, successivamente, per il tempo richiesto dagli obblighi normativi. In qualsiasi momento puoi esercitare i diritti di accesso, rettifica, cancellazione, limitazione e opposizione (artt. 15-22 GDPR) scrivendo a <strong>segreteria@speleoclubteramo.it</strong>.
            </p>
          </div>

          <div className="space-y-3">
            <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition">
              <input
                type="checkbox"
                checked={trattamento}
                onChange={(e) => setTrattamento(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-blu-logo focus:ring-blu-logo"
              />
              <span className="text-sm text-blu-logo">
                <strong>Dichiaro di aver letto l'informativa</strong> e autorizzo il trattamento dei miei dati personali per le finalità associative e gestionali. <span className="text-red-600">*</span>
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition">
              <input
                type="checkbox"
                checked={marketing}
                onChange={(e) => setMarketing(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-blu-logo focus:ring-blu-logo"
              />
              <span className="text-sm text-slate-600">
                (Facoltativo) Acconsento all'invio di comunicazioni informative, newsletter ed eventi organizzati dall'associazione.
              </span>
            </label>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={() => void supabase.auth.signOut()}
              type="button"
              className="w-full sm:w-1/3 py-3 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition text-sm"
            >
              Esci
            </button>
            <button
              onClick={handleConferma}
              disabled={saving}
              className="w-full sm:w-2/3 flex items-center justify-center gap-2 py-3 rounded-xl bg-giallo-logo text-blu-logo font-semibold shadow-md hover:brightness-95 focus:outline-none focus:ring-2 focus:ring-blu-logo/30 disabled:opacity-60 disabled:cursor-not-allowed transition"
            >
              {saving && <Loader2 className="w-5 h-5 animate-spin" />}
              Accetta e continua
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AppInner() {
  const { session, loading } = useAuth();
  const { loadingRole, idSocio, isAdmin } = useRole();
  const { config, ricaricaConfigurazione } = useConfigurazione();
  const [page, setPage] = useState<PageKey>('rendiconto');
  const [dettaglio, setDettaglio] = useState<DettaglioRichiesto | null>(null);
  const [privacyAccettata, setPrivacyAccettata] = useState<boolean | null>(null);

  const navigaConDettaglio = (p: PageKey, d: DettaglioRichiesto) => {
    setDettaglio(d);
    setPage(p);
  };
  const [azione, setAzione] = useState<AzioneRapida | null>(null);
  const [sceltaProgetto, setSceltaProgetto] = useState(false);
  const [sceltaRelazione, setSceltaRelazione] = useState(false);
  const [sceltaArticolo, setSceltaArticolo] = useState(false);
  const [articoloWizard, setArticoloWizard] = useState<MaterialeV | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [socioRichiesto, setSocioRichiesto] = useState<{ id: number; ts: number } | null>(null);

  const [avvio, setAvvio] = useState<{ stato: 'chiuso' | 'aperto' | 'ridotto'; passo: number }>({ stato: 'chiuso', passo: 0 });
  const avvioProposto = useRef(false);

  const idUtente = session?.user?.id;
  useEffect(() => {
    if (idUtente) {
      void ricaricaConfigurazione();
      supabase
        .from('registro_autorizzazioni_privacy')
        .select('stato')
        .eq('user_id', idUtente)
        .eq('stato', 'accettato')
        .limit(1)
        .then(({ data }) => {
          setPrivacyAccettata(Boolean(data && data.length > 0));
        });
    } else {
      setPrivacyAccettata(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idUtente]);

  useEffect(() => {
    if (avvioProposto.current || loading || loadingRole || !session || !isAdmin || !privacyAccettata) return;
    if (!config.avvio_completato) {
      avvioProposto.current = true;
      setAvvio({ stato: 'aperto', passo: 0 });
    }
  }, [loading, loadingRole, session, isAdmin, config.avvio_completato, privacyAccettata]);

  const apriProfilo = () => {
    if (idSocio == null) return;
    setDettaglio(null);
    setPage('soci');
    setSocioRichiesto({ id: idSocio, ts: Date.now() });
  };

  const consumaAzione = () => setAzione(null);

  const avviaAzione = (tipo: AzioneRapidaTipo) => {
    if (tipo === 'nuova-relazione') { setSceltaRelazione(true); return; }
    if (tipo === 'registra-uscita') { setSceltaProgetto(true); return; }
    if (tipo === 'movimenta') { setSceltaArticolo(true); return; }
    const pagina: PageKey =
      tipo === 'nuova-attivita' ? 'attivita'
      : tipo === 'nuovo-progetto' ? 'progetti'
      : tipo === 'nuova-pianificazione' ? 'pianificazione'
      : tipo === 'registra-movimento' ? 'carico-scarico'
      : 'magazzino';
    setDettaglio(null);
    setPage(pagina);
    setAzione({ tipo, ts: Date.now() });
  };

  if (loading || loadingRole || (session && privacyAccettata === null)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-blu-sfondo gap-4">
        <img
          src="/caricamento.png"
          alt="Caricamento"
          className="w-32 h-32 object-contain animate-pulse"
        />
        <p className="text-blu-logo text-sm font-semibold">Caricamento…</p>
      </div>
    );
  }

  if (!session) return <Login />;

  if (session.user.user_metadata?.must_change_password) {
    return <ScegliPassword />;
  }

  if (!privacyAccettata) {
    return (
      <AccettaPrivacy
        userId={session.user.id}
        email={session.user.email ?? ''}
        onAccettata={() => setPrivacyAccettata(true)}
      />
    );
  }
  return (
    <>
      <Layout currentPage={page} onNavigate={setPage} onAzioneRapida={avviaAzione} onProfilo={apriProfilo}>
        <div key={refreshKey}>
          {page === 'magazzino' && (
            <Magazzino
              onNavigate={(p, d) => {
                setDettaglio(null);
                navigaConDettaglio(p, d);
              }}
              azione={azione}
              onConsumaAzione={consumaAzione}
            />
          )}
          {page === 'carico-scarico' && <CaricoScarico azione={azione} onConsumaAzione={consumaAzione} />}
          {page === 'progetti' && (
            <Progetti
              dettaglioIniziale={page === 'progetti' ? dettaglio : null}
              onConsumaDettaglio={() => setDettaglio(null)}
              azione={azione}
              onConsumaAzione={consumaAzione}
            />
          )}
          {page === 'attivita' && (
            <Attivita
              dettaglioIniziale={page === 'attivita' ? dettaglio : null}
              onApriProgetto={(id) => navigaConDettaglio('progetti', { tipo: 'progetto', id, tab: 'uscite' })}
              onConsumaDettaglio={() => setDettaglio(null)}
              azione={azione}
              onConsumaAzione={consumaAzione}
            />
          )}
          {page === 'soci' && (
            <Soci
              socioRichiesto={socioRichiesto}
              onConsumaSocio={() => setSocioRichiesto(null)}
              onApriDettaglio={(tipo, id, tab) =>
                navigaConDettaglio(tipo === 'attivita' ? 'attivita' : 'progetti', { tipo, id, tab })
              }
            />
          )}
          {page === 'magazzinieri' && <Magazzinieri />}
          {page === 'tipologie' && <TipologieArticoli />}
          {page === 'configurazione' && <Configurazione onApriAvvio={() => setAvvio({ stato: 'aperto', passo: 0 })} />}
          {page === 'rendiconto' && <Rendiconto onApri={(pagina, d) => navigaConDettaglio(pagina, d)} />}
          {page === 'pianificazione' && (
            <Pianificazione
              onApri={(pagina, d) => navigaConDettaglio(pagina, d)}
              azione={azione}
              onConsumaAzione={consumaAzione}
            />
          )}
        </div>
      </Layout>

      {isAdmin && avvio.stato === 'aperto' && (
        <AvvioGuidato
          passo={avvio.passo}
          onPasso={(p) => setAvvio({ stato: 'aperto', passo: p })}
          onVai={(pagina) => {
            setDettaglio(null);
            setPage(pagina);
            setAvvio((a) => ({ ...a, stato: 'ridotto' }));
          }}
          onPiuTardi={() => setAvvio((a) => ({ ...a, stato: 'chiuso' }))}
          onConcludi={async () => {
            await ricaricaConfigurazione();
            setAvvio({ stato: 'chiuso', passo: 0 });
          }}
        />
      )}
      {isAdmin && avvio.stato === 'ridotto' && (
        <button
          onClick={() => setAvvio((a) => ({ ...a, stato: 'aperto' }))}
          className="fixed bottom-4 right-4 z-[60] flex items-center gap-2 px-4 py-3 rounded-full bg-giallo-logo text-blu-logo text-sm font-semibold shadow-lg hover:brightness-95 transition"
        >
          <Compass className="w-4 h-4" />
          Torna all'avvio guidato · passo {avvio.passo + 1}
        </button>
      )}

      {sceltaRelazione && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-blu-logo/50" onClick={() => setSceltaRelazione(false)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-blu-logo">Nuova relazione</h3>
            <p className="text-sm text-slate-600">Per che cosa vuoi scrivere la relazione?</p>
            <button
              onClick={() => { setSceltaRelazione(false); avviaAzione('nuova-attivita'); }}
              className="w-full text-left px-4 py-3 rounded-xl border border-slate-200 hover:bg-giallo-sfondo transition"
            >
              <span className="block font-semibold text-blu-logo">Un'attività singola</span>
              <span className="block text-xs text-slate-500 mt-0.5">Uscita o attività non legata a un progetto</span>
            </button>
            <button
              onClick={() => { setSceltaRelazione(false); setSceltaProgetto(true); }}
              className="w-full text-left px-4 py-3 rounded-xl border border-slate-200 hover:bg-giallo-sfondo transition"
            >
              <span className="block font-semibold text-blu-logo">Un'uscita di progetto</span>
              <span className="block text-xs text-slate-500 mt-0.5">Poi scegli il progetto a cui appartiene</span>
            </button>
            <button onClick={() => setSceltaRelazione(false)} className="w-full py-2 text-sm font-semibold text-slate-500 hover:text-slate-800 transition">Annulla</button>
          </div>
        </div>
      )}

      {sceltaProgetto && (
        <SceltaProgettoModal
          onClose={() => setSceltaProgetto(false)}
          onScegli={(idProgetto) => {
            setSceltaProgetto(false);
            setDettaglio(null);
            setPage('progetti');
            setAzione({ tipo: 'registra-uscita', ts: Date.now(), idProgetto });
          }}
        />
      )}

      {sceltaArticolo && (
        <SceltaArticoloModal
          onClose={() => setSceltaArticolo(false)}
          onScegli={(articolo) => {
            setSceltaArticolo(false);
            setArticoloWizard(articolo);
          }}
        />
      )}

      {articoloWizard && (
        <WizardMovimenta
          open
          articolo={articoloWizard}
          onClose={() => setArticoloWizard(null)}
          onSaved={() => setRefreshKey((k) => k + 1)}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <ConfigurazioneProvider>
      <AuthProvider>
        <RoleProvider>
          <AppInner />
        </RoleProvider>
      </AuthProvider>
    </ConfigurazioneProvider>
  );
}
