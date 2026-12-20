import { useEffect, useState, useCallback } from 'react';
import { Award, Check, Loader2, AlertCircle, ShieldAlert, Vote } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/AuthContext';
import { useRole } from '@/lib/RoleContext';
import PageLoader from '@/components/PageLoader';

interface RigaSocioProfilo {
  user_id: string;
  id_socio: number | null;
  ruolo: string;
  is_magazziniere: boolean;
  is_istruttore: boolean;
  is_admin: boolean;
  is_superadmin: boolean;
  nome_completo: string;
}

interface VotoRevoca {
  id: string;
  target_user_id: string;
  nuovo_superadmin_user_id: string | null;
  voter_user_id: string;
  creato_il: string;
}

export default function GestioneQualifiche() {
  const { session } = useAuth();
  const { isAdmin, isSuperadmin, ricaricaProfilo } = useRole();
  const myUserId = session?.user?.id ?? '';

  const [elenco, setElenco] = useState<RigaSocioProfilo[]>([]);
  const [voti, setVoti] = useState<VotoRevoca[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [messaggio, setMessaggio] = useState<{ ok: boolean; testo: string } | null>(null);

  const [targetRevoca, setTargetRevoca] = useState('');
  const [successoreRevoca, setSuccessoreRevoca] = useState('');
  const [votando, setVotando] = useState(false);

  const caricaDati = useCallback(async () => {
    setLoading(true);
    const [{ data: profData, error: errProf }, { data: sociData }, { data: votiData }] = await Promise.all([
      supabase
        .from('profili_utenti')
        .select('user_id, id_socio, ruolo, is_magazziniere, is_istruttore, is_admin, is_superadmin'),
      supabase.from('soci').select('id_socio, nome, cognome, label_socio'),
      supabase.from('revoche_superadmin').select('id, target_user_id, nuovo_superadmin_user_id, voter_user_id, creato_il'),
    ]);

    if (errProf) {
      setMessaggio({ ok: false, testo: errProf.message });
      setLoading(false);
      return;
    }

    const mappaSoci = new Map<number, string>();
    (sociData ?? []).forEach((s: { id_socio: number; nome: string | null; cognome: string | null; label_socio: string | null }) => {
      const nome = s.label_socio || [s.cognome, s.nome].filter(Boolean).join(' ') || `Socio #${s.id_socio}`;
      mappaSoci.set(s.id_socio, nome);
    });

    const righe: RigaSocioProfilo[] = (profData ?? []).map((p: Record<string, unknown>) => {
      const idS = (p.id_socio as number | null) ?? null;
      return {
        user_id: String(p.user_id),
        id_socio: idS,
        ruolo: String(p.ruolo ?? 'utente'),
        is_magazziniere: Boolean(p.is_magazziniere),
        is_istruttore: Boolean(p.is_istruttore),
        is_admin: Boolean(p.is_admin) || p.ruolo === 'admin',
        is_superadmin: Boolean(p.is_superadmin),
        nome_completo: idS ? (mappaSoci.get(idS) ?? `Socio #${idS}`) : `Utente (${String(p.user_id).slice(0, 8)}…)`,
      };
    });

    righe.sort((a, b) => a.nome_completo.localeCompare(b.nome_completo));
    setElenco(righe);
    setVoti((votiData ?? []) as VotoRevoca[]);

    const primoSuper = righe.find((r) => r.is_superadmin);
    if (primoSuper && !targetRevoca) setTargetRevoca(primoSuper.user_id);
    setLoading(false);
  }, [targetRevoca]);

  useEffect(() => {
    void caricaDati();
  }, [caricaDati]);
  const toggleQualifica = async (riga: RigaSocioProfilo, campo: 'is_magazziniere' | 'is_istruttore' | 'is_admin' | 'is_superadmin') => {
    setMessaggio(null);
    const nuovoValore = !riga[campo];

    // Salvaguardia: non si può togliere l'ultimo superadmin direttamente
    if (campo === 'is_superadmin' && !nuovoValore) {
      const altriSuper = elenco.filter((r) => r.is_superadmin && r.user_id !== riga.user_id);
      if (altriSuper.length === 0) {
        setMessaggio({ ok: false, testo: 'Impossibile rimuovere l\'unico Superadmin attivo: nomina prima un altro Superadmin oppure usa la procedura di sostituzione del Direttivo.' });
        return;
      }
    }

    // Salvaguardia: solo un Superadmin (o il Direttivo se ci sono 0 superadmin) può assegnare/modificare Superadmin
    const totaleSuper = elenco.filter((r) => r.is_superadmin).length;
    if (campo === 'is_superadmin' && !isSuperadmin && totaleSuper > 0) {
      setMessaggio({ ok: false, testo: 'Solo un Superadmin può assegnare direttamente questa qualifica. Il Direttivo può sostituirlo tramite votazione a maggioranza qui sotto.' });
      return;
    }

    setSavingId(riga.user_id + campo);
    const nuovoIsAdmin = campo === 'is_admin' ? nuovoValore : riga.is_admin;
    const nuovoIsSuper = campo === 'is_superadmin' ? nuovoValore : riga.is_superadmin;
    const nuovoRuoloLegacy = nuovoIsAdmin || nuovoIsSuper ? 'admin' : 'utente';

    const { error } = await supabase
      .from('profili_utenti')
      .update({
        [campo]: nuovoValore,
        ruolo: nuovoRuoloLegacy,
      })
      .eq('user_id', riga.user_id);

    setSavingId(null);
    if (error) {
      setMessaggio({ ok: false, testo: error.message });
      return;
    }

    setElenco((prev) =>
      prev.map((r) =>
        r.user_id === riga.user_id
          ? { ...r, [campo]: nuovoValore, ruolo: nuovoRuoloLegacy }
          : r
      )
    );
    if (riga.user_id === myUserId) await ricaricaProfilo();
    setMessaggio({ ok: true, testo: `Qualifiche aggiornate per ${riga.nome_completo}` });
  };

  const esprimiVotoSostituzione = async () => {
    setMessaggio(null);
    if (!targetRevoca || !successoreRevoca) {
      setMessaggio({ ok: false, testo: 'Seleziona sia il Superadmin da sostituire sia il nuovo socio designato.' });
      return;
    }
    if (targetRevoca === successoreRevoca) {
      setMessaggio({ ok: false, testo: 'Il successore deve essere diverso dal Superadmin attuale.' });
      return;
    }

    setVotando(true);
    await supabase
      .from('revoche_superadmin')
      .delete()
      .eq('target_user_id', targetRevoca)
      .eq('voter_user_id', myUserId);

    const { error } = await supabase.from('revoche_superadmin').insert({
      target_user_id: targetRevoca,
      nuovo_superadmin_user_id: successoreRevoca,
      voter_user_id: myUserId,
    });
    setVotando(false);

    if (error) {
      setMessaggio({ ok: false, testo: error.message });
      return;
    }
    setMessaggio({ ok: true, testo: 'Voto del Direttivo registrato.' });
    await caricaDati();
    await ricaricaProfilo();
  };

  if (!isAdmin) return null;

  const membriDirettivo = elenco.filter((r) => r.is_admin);
  const superadminAttivi = elenco.filter((r) => r.is_superadmin);
  const maggioranzaNecessaria = membriDirettivo.length > 0 ? Math.floor(membriDirettivo.length / 2) + 1 : 0;
  const votiPerTarget = voti.filter((v) => v.target_user_id === targetRevoca);
  const ioSonoDirettivo = membriDirettivo.some((m) => m.user_id === myUserId);
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
      <div className="flex items-start gap-3">
        <Award className="w-5 h-5 text-blu-logo shrink-0 mt-0.5" />
        <div>
          <h4 className="font-semibold text-blu-logo">Qualifiche dei Soci e Gerarchia</h4>
          <p className="text-sm text-slate-500 mt-0.5">
            Tutti gli iscritti con utenza sono <strong>Soci</strong>. Ogni socio può ricoprire più qualifiche contemporaneamente (Magazziniere, Istruttore, Direttivo, Superadmin).
          </p>
        </div>
      </div>

      {loading && <PageLoader text="Caricamento soci e qualifiche…" />}

      {messaggio && (
        <div className={`flex items-start gap-2 rounded-xl px-4 py-3 text-sm border ${messaggio.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
          {messaggio.ok ? <Check className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />}
          <span>{messaggio.testo}</span>
        </div>
      )}

      {!loading && elenco.length > 0 && (
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-blu-logo font-semibold border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5">Socio</th>
                <th className="px-3 py-2.5 text-center">Socio</th>
                <th className="px-3 py-2.5 text-center">Magazziniere</th>
                <th className="px-3 py-2.5 text-center">Istruttore</th>
                <th className="px-3 py-2.5 text-center">Direttivo (Admin)</th>
                <th className="px-3 py-2.5 text-center">Superadmin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {elenco.map((r) => (
                <tr key={r.user_id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-medium text-slate-800">{r.nome_completo}</td>
                  <td className="px-3 py-2.5 text-center">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-600 font-medium">Attivo</span>
                  </td>
                  {(['is_magazziniere', 'is_istruttore', 'is_admin', 'is_superadmin'] as const).map((campo) => {
                    const isLoading = savingId === r.user_id + campo;
                    const disabilitato =
                      savingId !== null ||
                      (campo === 'is_superadmin' && !isSuperadmin && superadminAttivi.length > 0);
                    return (
                      <td key={campo} className="px-3 py-2.5 text-center">
                        {isLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin inline text-blu-logo" />
                        ) : (
                          <input
                            type="checkbox"
                            checked={r[campo]}
                            disabled={disabilitato}
                            onChange={() => void toggleQualifica(r, campo)}
                            className="h-4 w-4 rounded border-slate-300 text-blu-logo focus:ring-blu-logo cursor-pointer disabled:opacity-40"
                          />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && superadminAttivi.length > 0 && membriDirettivo.length > 0 && (
        <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h5 className="text-sm font-semibold text-amber-900">Garanzia Direttivo: Sostituzione Superadmin a maggioranza</h5>
              <p className="text-xs text-amber-800 mt-0.5">
                Per evitare blocchi del sito o accentramento dei poteri, la maggioranza assoluta del Direttivo ({maggioranzaNecessaria} su {membriDirettivo.length} membri) può votare il trasferimento automatico della qualifica di Superadmin a un altro socio.
              </p>
            </div>
          </div>

          {ioSonoDirettivo ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <select
                value={targetRevoca}
                onChange={(e) => setTargetRevoca(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs text-slate-800"
              >
                {superadminAttivi.map((s) => (
                  <option key={s.user_id} value={s.user_id}>Revoca: {s.nome_completo}</option>
                ))}
              </select>

              <select
                value={successoreRevoca}
                onChange={(e) => setSuccessoreRevoca(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs text-slate-800"
              >
                <option value="">-- Scegli nuovo Superadmin --</option>
                {elenco.filter((s) => s.user_id !== targetRevoca).map((s) => (
                  <option key={s.user_id} value={s.user_id}>Nuovo: {s.nome_completo}</option>
                ))}
              </select>

              <button
                type="button"
                disabled={votando || !successoreRevoca}
                onClick={() => void esprimiVotoSostituzione()}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 disabled:opacity-50 transition"
              >
                {votando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Vote className="w-3.5 h-3.5" />}
                Vota sostituzione ({votiPerTarget.length}/{maggioranzaNecessaria})
              </button>
            </div>
          ) : (
            <p className="text-xs text-amber-800 italic">Solo i membri del Direttivo possono esprimere il voto di sostituzione.</p>
          )}
        </div>
      )}
    </div>
  );
}
