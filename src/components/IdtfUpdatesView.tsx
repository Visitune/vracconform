import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  CheckCheck,
  ExternalLink,
  FileDown,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { CATEGORY_META, MAJOR_ALLERGENS } from '../data/referenceData';
import {
  IdtfCustomProduct,
  IdtfNewsletter,
  RiskCategory,
} from '../types/domain';

interface IdtfUpdatesViewProps {
  newsletters: IdtfNewsletter[];
  fetchedAt: string | null;
  sourceUrl: string;
  lastCached: boolean;
  loading: boolean;
  error: string | null;
  canRefresh: boolean;
  unseenIds: Set<string>;
  onRefresh: () => void;
  onMarkAllSeen: () => void;
  customProducts: IdtfCustomProduct[];
  onAddCustomProduct: (
    payload: Omit<IdtfCustomProduct, 'id' | 'addedAtIso'>
  ) => void;
  onDeleteCustomProduct: (id: string) => void;
}

const REGIME_OPTIONS = [
  'Interdit (IDTF)',
  'A',
  'B',
  'C',
  'D',
  'C+D',
  'Procédure E / Libération',
];

function formatDateTimeFr(iso: string | null): string {
  if (!iso) return 'Jamais synchronisé';
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function IdtfUpdatesView({
  newsletters,
  fetchedAt,
  sourceUrl,
  lastCached,
  loading,
  error,
  canRefresh,
  unseenIds,
  onRefresh,
  onMarkAllSeen,
  customProducts,
  onAddCustomProduct,
  onDeleteCustomProduct,
}: IdtfUpdatesViewProps) {
  const [idtfCode, setIdtfCode] = useState('');
  const [name, setName] = useState('');
  const [family, setFamily] = useState('Mise à jour ICRT / IDTF');
  const [category, setCategory] = useState<RiskCategory>('LR3');
  const [idtfRegime, setIdtfRegime] = useState('C');
  const [mandatoryDetergent, setMandatoryDetergent] = useState(true);
  const [mandatoryFrom, setMandatoryFrom] = useState('');
  const [sourceRef, setSourceRef] = useState(
    newsletters[0]?.title ? newsletters[0].title.slice(0, 60) : 'IDTF Newsletter'
  );
  const [selectedAllergens, setSelectedAllergens] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [formMsg, setFormMsg] = useState<string | null>(null);

  const toggleAllergen = (label: string) => {
    setSelectedAllergens((prev) =>
      prev.includes(label) ? prev.filter((a) => a !== label) : [...prev, label]
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormMsg('Veuillez renseigner le nom du produit.');
      return;
    }
    onAddCustomProduct({
      idtfCode: idtfCode.trim(),
      name: name.trim(),
      family: family.trim() || 'Mise à jour ICRT / IDTF',
      category,
      idtfRegime,
      mandatoryDetergent,
      allergens: selectedAllergens,
      mandatoryFrom,
      sourceRef: sourceRef.trim() || 'ICRT / IDTF',
      notes: notes.trim(),
    });
    setIdtfCode('');
    setName('');
    setNotes('');
    setSelectedAllergens([]);
    setFormMsg('Produit intégré localement et immédiatement disponible dans la vérification.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5">
          <p className="text-xs text-slate-500 font-medium">
            Flux officiel icrt-idtf.com · Détection automatique des bulletins · Intégration locale BYOD
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            Veille & mises à jour ICRT / IDTF
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Captez les derniers bulletins officiels de l’International Committee for Road Transport, téléchargez les tables PDF de nouveaux produits ou modifications, et intégrez immédiatement une classification dans votre moteur de vérification local.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unseenIds.size > 0 && (
            <button
              type="button"
              onClick={onMarkAllSeen}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors min-h-[42px]"
            >
              <CheckCheck className="w-4 h-4 text-[#0F5C4D]" />
              Tout marquer lu ({unseenIds.size})
            </button>
          )}
          {canRefresh ? (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F5C4D] hover:bg-[#0B463B] disabled:opacity-60 rounded-lg transition-colors min-h-[42px]"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Vérification...' : 'Vérifier les mises à jour'}
            </button>
          ) : (
            <span className="inline-flex items-center px-3.5 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg min-h-[42px]">
              Instantané statique sur GitHub Pages
            </span>
          )}
        </div>
      </div>

      {/* Statut de synchronisation */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
          <span className="font-semibold text-slate-900">
            Dernière capture : {formatDateTimeFr(fetchedAt)}
          </span>
          <span>·</span>
          <span>{newsletters.length} bulletin(s) chargé(s)</span>
          {lastCached && (
            <>
              <span>·</span>
              <span className="text-slate-500">Cache serveur (15 min)</span>
            </>
          )}
          {!canRefresh && (
            <>
              <span>·</span>
              <span className="text-slate-500">Actualisation depuis le serveur local</span>
            </>
          )}
          {unseenIds.size > 0 && (
            <>
              <span>·</span>
              <span className="font-bold text-amber-800">
                {unseenIds.size} nouveauté(s) non lue(s)
              </span>
            </>
          )}
        </div>
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-semibold text-[#0F5C4D] hover:underline"
        >
          Ouvrir icrt-idtf.com/news
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {error && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-950">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Bulletins officiels captés */}
        <section className="xl:col-span-7 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">
            Bulletins officiels ICRT / IDTF captés en direct
          </h2>

          {newsletters.length === 0 && !loading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
              <p className="text-sm text-slate-600">
                Aucun bulletin chargé pour le moment.
              </p>
              {canRefresh && (
                <button
                  type="button"
                  onClick={onRefresh}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F5C4D] rounded-lg hover:bg-[#0B463B]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Lancer la capture
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {newsletters.map((n) => {
                const isNew = unseenIds.has(n.id);
                return (
                  <article
                    key={n.id}
                    className={`bg-white border rounded-xl p-4 md:p-5 space-y-3 ${
                      isNew ? 'border-[#0F5C4D]/50 ring-1 ring-[#0F5C4D]/15' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-slate-600 tabular-nums">
                            {n.publishedDate || 'Date N/C'}
                          </span>
                          {isNew && (
                            <span className="font-bold text-[#0F5C4D] uppercase tracking-wide text-[10px]">
                              Nouveau
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 leading-snug">
                          {n.title}
                        </h3>
                      </div>
                      <a
                        href={n.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg whitespace-nowrap shrink-0 self-start"
                      >
                        Bulletin
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </a>
                    </div>

                    {n.summary && (
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {n.summary}
                      </p>
                    )}

                    {n.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {n.attachments.map((att, idx) => (
                          <a
                            key={idx}
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                              att.kind === 'new_products'
                                ? 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                                : att.kind === 'modifications'
                                ? 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <FileDown className="w-3.5 h-3.5 shrink-0" />
                            {att.label}
                          </a>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Intégration locale des produits issus des Tables 1 & 2 */}
        <section className="xl:col-span-5 space-y-5">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900">
                Intégrer une mise à jour produit IDTF
              </h2>
              <p className="text-xs text-slate-600">
                Après lecture d’une Table 1 ou Table 2 PDF, ajoutez ici le produit : il devient immédiatement sélectionnable dans la vérification des bons de lavage et visible dans le catalogue.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  Code IDTF
                </span>
                <input
                  type="text"
                  value={idtfCode}
                  onChange={(e) => setIdtfCode(e.target.value)}
                  placeholder="ex: 40520"
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 min-h-[40px]"
                />
              </label>
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs font-semibold text-slate-700">
                  Nom du produit *
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ex: Farine d’insectes dégraissée"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 min-h-[40px]"
                  required
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  Catégorie GPH équivalente
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as RiskCategory)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg min-h-[40px]"
                >
                  <option value="LR0">LR0 — Interdit</option>
                  <option value="LR1">LR1 — Requalification E</option>
                  <option value="LR2">LR2 — Risque microbiologique</option>
                  <option value="LR3">LR3 — Risque chimique / physique</option>
                  <option value="LR4">LR4 — Neutre</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  Régime IDTF
                </span>
                <select
                  value={idtfRegime}
                  onChange={(e) => setIdtfRegime(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg min-h-[40px]"
                >
                  {REGIME_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  Date d’application (mandatory from)
                </span>
                <input
                  type="date"
                  value={mandatoryFrom}
                  onChange={(e) => setMandatoryFrom(e.target.value)}
                  className="w-full px-3 py-2 text-xs tabular-nums bg-white border border-slate-200 rounded-lg min-h-[40px]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  Référence bulletin
                </span>
                <input
                  type="text"
                  value={sourceRef}
                  onChange={(e) => setSourceRef(e.target.value)}
                  placeholder="ex: Newsletter 2/2026"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg min-h-[40px]"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={mandatoryDetergent}
                onChange={(e) => setMandatoryDetergent(e.target.checked)}
                className="accent-[#0F5C4D]"
              />
              Exiger systématiquement un détergent alimentaire (niveau C)
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                Famille / groupe
              </span>
              <input
                type="text"
                value={family}
                onChange={(e) => setFamily(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg min-h-[40px]"
              />
            </label>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 block">
                Allergènes majeurs associés (optionnel)
              </span>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 border border-slate-200 rounded-lg bg-slate-50/50">
                {MAJOR_ALLERGENS.map((al) => {
                  const active = selectedAllergens.includes(al.name);
                  return (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => toggleAllergen(al.name)}
                      className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                        active
                          ? 'bg-amber-100 text-amber-950 border-amber-300'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {al.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Conditions particulières de la fiche IDTF..."
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            />

            {formMsg && (
              <p className="text-xs font-medium text-[#0F5C4D]">{formMsg}</p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F5C4D] hover:bg-[#0B463B] rounded-lg transition-colors min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              Ajouter au référentiel local
            </button>
          </form>

          {/* Liste des produits IDTF locaux */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">
                Ajouts & modifications IDTF enregistrés sur cet appareil (
                {customProducts.length})
              </h3>
            </div>
            {customProducts.length === 0 ? (
              <p className="p-4 text-xs text-slate-500">
                Aucune règle locale personnalisée pour l’instant.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {customProducts.map((p) => (
                  <div
                    key={p.id}
                    className="p-3.5 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`font-mono font-bold px-1.5 py-0.5 rounded border text-[10px] ${CATEGORY_META[p.category].badgeClass}`}
                        >
                          {p.category}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {p.name}
                        </span>
                        {p.idtfCode && (
                          <span className="font-mono text-slate-500">
                            #{p.idtfCode}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 tabular-nums">
                        Régime : <strong className="font-mono">{p.idtfRegime}</strong>
                        {p.mandatoryFrom ? ` · Dès le ${p.mandatoryFrom}` : ''}
                        {p.sourceRef ? ` · ${p.sourceRef}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomProduct(p.id)}
                      className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg shrink-0"
                      title="Supprimer cette règle locale"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
