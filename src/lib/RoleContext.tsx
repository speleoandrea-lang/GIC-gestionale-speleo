import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/AuthContext';

export type ChiavePermesso = 'tipi_articolo' | 'articoli' | 'carico_scarico' | 'movimentazione';

interface ProfiloCompleto {
  ruolo: string;
  id_socio: number | null;
  is_magazziniere: boolean;
  is_istruttore: boolean;
  is_admin: boolean;
  is_superadmin: boolean;
}

interface RoleContextValue {
  ruolo: string;
  isAdmin: boolean;
  isSuperadmin: boolean;
  isIstruttore: boolean;
  isMagazziniere: boolean;
  idSocio: number | null;
  loadingRole: boolean;
  puo: (chiave: ChiavePermesso) => boolean;
  ricaricaPermessi: () => Promise<void>;
  ricaricaProfilo: () => Promise<void>;
}

const RoleContext = createContext<RoleContextValue | undefined>(undefined);

export function RoleProvider({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const userId = session?.user.id ?? null;
  const [profilo, setProfilo] = useState<ProfiloCompleto>({
    ruolo: 'utente',
    id_socio: null,
    is_magazziniere: false,
    is_istruttore: false,
    is_admin: false,
    is_superadmin: false,
  });
  const [permessi, setPermessi] = useState<Record<string, boolean>>({});
  const [loadingRole, setLoadingRole] = useState(true);

  const caricaPermessi = async () => {
    const { data, error } = await supabase.rpc('permessi_correnti');
    if (error || !data) { setPermessi({}); return; }
    const mappa: Record<string, boolean> = {};
    (data as { chiave: string; consentito: boolean }[]).forEach((r) => { mappa[r.chiave] = r.consentito; });
    setPermessi(mappa);
  };

  const applicaDati = (data: Partial<ProfiloCompleto> | null) => {
    setProfilo({
      ruolo: data?.ruolo ?? 'utente',
      id_socio: data?.id_socio ?? null,
      is_magazziniere: Boolean(data?.is_magazziniere),
      is_istruttore: Boolean(data?.is_istruttore),
      is_admin: Boolean(data?.is_admin) || data?.ruolo === 'admin',
      is_superadmin: Boolean(data?.is_superadmin),
    });
  };

  const ricaricaProfilo = async () => {
    if (!userId) return;
    const { data } = await supabase
      .from('profili_utenti')
      .select('ruolo, id_socio, is_magazziniere, is_istruttore, is_admin, is_superadmin')
      .eq('user_id', userId)
      .maybeSingle();
    applicaDati(data as Partial<ProfiloCompleto> | null);
  };

  useEffect(() => {
    if (loading) return;
    if (!userId) {
      applicaDati(null);
      setPermessi({});
      setLoadingRole(false);
      return;
    }

    setLoadingRole(true);
    Promise.all([
      supabase
        .from('profili_utenti')
        .select('ruolo, id_socio, is_magazziniere, is_istruttore, is_admin, is_superadmin')
        .eq('user_id', userId)
        .maybeSingle(),
      caricaPermessi(),
    ]).then(([{ data }]) => {
      applicaDati(data as Partial<ProfiloCompleto> | null);
      setLoadingRole(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, loading]);

  const isSuperadmin = profilo.is_superadmin;
  const isAdmin = profilo.is_admin || profilo.is_superadmin;
  const isIstruttore = profilo.is_istruttore;
  const isMagazziniere = profilo.is_magazziniere;
  const puo = (chiave: ChiavePermesso) => isAdmin || permessi[chiave] === true;

  return (
    <RoleContext.Provider
      value={{
        ruolo: profilo.ruolo,
        isAdmin,
        isSuperadmin,
        isIstruttore,
        isMagazziniere,
        idSocio: profilo.id_socio,
        loadingRole,
        puo,
        ricaricaPermessi: caricaPermessi,
        ricaricaProfilo,
      }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole deve essere usato dentro RoleProvider');
  return ctx;
}
