import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  IdtfCustomProduct,
  IdtfNewsletter,
  ProductEntry,
  RiskNature,
} from '../types/domain';

const SNAPSHOT_KEY = 'vracconform_idtf_snapshot_v1';
const SEEN_KEY = 'vracconform_idtf_seen_v1';
const CUSTOM_PRODUCTS_KEY = 'vracconform_idtf_custom_products_v1';
const STATIC_SNAPSHOT_URL = './api/idtf-updates.json';

function isGitHubPages(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.location.hostname.endsWith('.github.io')
  );
}

interface StoredSnapshot {
  fetchedAt: string;
  sourceUrl: string;
  newsletters: IdtfNewsletter[];
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('Erreur stockage local IDTF:', err);
  }
}

function mapCustomToProductEntry(item: IdtfCustomProduct): ProductEntry {
  const riskNatures: RiskNature[] =
    item.category === 'LR0'
      ? ['chimique']
      : item.category === 'LR1'
      ? ['biologique', 'chimique']
      : item.category === 'LR2'
      ? ['biologique']
      : item.category === 'LR3'
      ? ['chimique']
      : ['neutre'];
  if (item.allergens.length > 0 && !riskNatures.includes('allergene')) {
    riskNatures.push('allergene');
  }

  return {
    id: item.id,
    name: item.idtfCode ? `${item.name} [IDTF ${item.idtfCode}]` : item.name,
    family: item.family || 'Mise à jour IDTF locale',
    category: item.category,
    riskNatures,
    allergens: item.allergens,
    idtfRegime: item.idtfRegime,
    mandatoryDetergent: item.mandatoryDetergent,
    source: item.sourceRef || 'ICRT / IDTF (maj locale)',
    notes: [
      item.mandatoryFrom ? `Applicable dès le ${item.mandatoryFrom}` : '',
      item.notes,
    ]
      .filter(Boolean)
      .join(' · '),
  };
}

export function useIdtfUpdates() {
  const [snapshot, setSnapshot] = useState<StoredSnapshot | null>(() =>
    readJson<StoredSnapshot | null>(SNAPSHOT_KEY, null)
  );
  const [seenIds, setSeenIds] = useState<string[]>(() =>
    readJson<string[]>(SEEN_KEY, [])
  );
  const [customProducts, setCustomProducts] = useState<IdtfCustomProduct[]>(() =>
    readJson<IdtfCustomProduct[]>(CUSTOM_PRODUCTS_KEY, [])
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastCached, setLastCached] = useState(false);

  useEffect(() => {
    writeJson(CUSTOM_PRODUCTS_KEY, customProducts);
  }, [customProducts]);

  const checkUpdates = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const onStaticHosting = isGitHubPages();
      const url = onStaticHosting
        ? STATIC_SNAPSHOT_URL
        : forceRefresh
        ? '/api/idtf-updates?refresh=1'
        : '/api/idtf-updates';
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(
          onStaticHosting
            ? 'Aucun instantané IDTF publié pour le moment.'
            : `Le serveur IDTF a répondu HTTP ${res.status}.`
        );
      }
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Le serveur IDTF n’a pas renvoyé de données JSON.');
      }
      const data = await res.json();

      if (Array.isArray(data?.newsletters) && data.newsletters.length > 0) {
        const nextSnapshot: StoredSnapshot = {
          fetchedAt: data.fetchedAt || new Date().toISOString(),
          sourceUrl: data.sourceUrl || 'https://www.icrt-idtf.com/news/',
          newsletters: data.newsletters,
        };
        setSnapshot(nextSnapshot);
        setLastCached(Boolean(data.cached));
        writeJson(SNAPSHOT_KEY, nextSnapshot);

        // Premier chargement : initialise silencieusement les bulletins existants sauf le plus récent
        setSeenIds((prev) => {
          if (prev.length > 0) return prev;
          const initialSeen = nextSnapshot.newsletters
            .slice(1)
            .map((n) => n.id);
          writeJson(SEEN_KEY, initialSeen);
          return initialSeen;
        });
      }

      if (data?.error) {
        setError(String(data.error));
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Erreur réseau : ${err.message}`
          : 'Erreur lors de la synchronisation IDTF.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Vérification initiale au montage si aucun instantané récent (< 30 min)
  useEffect(() => {
    const stale =
      !snapshot?.fetchedAt ||
      Date.now() - new Date(snapshot.fetchedAt).getTime() > 30 * 60 * 1000;
    if (stale) {
      void checkUpdates(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markAllSeen = useCallback(() => {
    if (!snapshot) return;
    const allIds = Array.from(
      new Set([...seenIds, ...snapshot.newsletters.map((n) => n.id)])
    );
    setSeenIds(allIds);
    writeJson(SEEN_KEY, allIds);
  }, [snapshot, seenIds]);

  const unseenIds = useMemo(() => {
    if (!snapshot) return new Set<string>();
    const seen = new Set(seenIds);
    return new Set(
      snapshot.newsletters.filter((n) => !seen.has(n.id)).map((n) => n.id)
    );
  }, [snapshot, seenIds]);

  const addCustomProduct = useCallback(
    (payload: Omit<IdtfCustomProduct, 'id' | 'addedAtIso'>) => {
      const entry: IdtfCustomProduct = {
        ...payload,
        id: `idtf_local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        addedAtIso: new Date().toISOString(),
      };
      setCustomProducts((prev) => [entry, ...prev]);
    },
    []
  );

  const deleteCustomProduct = useCallback((id: string) => {
    setCustomProducts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const customAsProductEntries = useMemo(
    () => customProducts.map(mapCustomToProductEntry),
    [customProducts]
  );

  return {
    newsletters: snapshot?.newsletters ?? [],
    fetchedAt: snapshot?.fetchedAt ?? null,
    sourceUrl: snapshot?.sourceUrl ?? 'https://www.icrt-idtf.com/news/',
    lastCached,
    loading,
    error,
    unseenIds,
    unseenCount: unseenIds.size,
    checkUpdates,
    markAllSeen,
    customProducts,
    customAsProductEntries,
    addCustomProduct,
    deleteCustomProduct,
    canRefresh: !isGitHubPages(),
  };
}
