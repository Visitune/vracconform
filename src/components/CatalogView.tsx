import { useMemo, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { CATEGORY_META, PDF_SOURCES, PREVIOUS_PRODUCTS } from '../data/referenceData';
import { ProductEntry, RiskCategory } from '../types/domain';

const MATRIX_ROWS = [
  {
    cat: 'LR0' as RiskCategory,
    desc: 'Produits interdits (ADR, matières à haut risque, radioactifs, non listés IDTF)',
    state: 'Non applicable',
    seq: 'Transport non autorisé',
  },
  {
    cat: 'LR1' as RiskCategory,
    desc: 'Produits à très haut risque (déjections, ordures, hydrocarbures liquides, boues...)',
    state: 'Non applicable',
    seq: 'Non autorisé (sauf Procédure E)',
  },
  {
    cat: 'LR2' as RiskCategory,
    desc: 'Contamination microbiologique (salmonelle, putréfaction)',
    state: 'Propre après déchargement',
    seq: 'A + D',
  },
  {
    cat: 'LR2' as RiskCategory,
    desc: 'Contamination microbiologique',
    state: 'Résidus restant après nettoyage à sec',
    seq: 'B + D',
  },
  {
    cat: 'LR2' as RiskCategory,
    desc: 'Contamination microbiologique',
    state: 'Résidus (ou odeur) après lavage à l’eau',
    seq: 'C + D',
  },
  {
    cat: 'LR3' as RiskCategory,
    desc: 'Risque physique ou chimique (engrais liquides, charbon, produits humides...)',
    state: 'Propre après déchargement',
    seq: 'B',
  },
  {
    cat: 'LR3' as RiskCategory,
    desc: 'Risque physique ou chimique (ou matières grasses : C systématique)',
    state: 'Résidus (ou odeur) après lavage à l’eau',
    seq: 'C',
  },
  {
    cat: 'LR4' as RiskCategory,
    desc: 'Produits neutres (céréales, oléagineux, protéagineux, sucre, farines...)',
    state: 'Propre après déchargement',
    seq: '—',
  },
  {
    cat: 'LR4' as RiskCategory,
    desc: 'Produits neutres',
    state: 'Résidus après déchargement',
    seq: 'A',
  },
  {
    cat: 'LR4' as RiskCategory,
    desc: 'Produits neutres',
    state: 'Résidus restant après nettoyage à sec',
    seq: 'B',
  },
  {
    cat: 'LR4' as RiskCategory,
    desc: 'Produits neutres',
    state: 'Résidus (odeur) après lavage à l’eau',
    seq: 'C',
  },
];

interface CatalogViewProps {
  customProducts?: ProductEntry[];
}

export function CatalogView({ customProducts = [] }: CatalogViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'ALL' | RiskCategory>('ALL');

  const allProducts = useMemo(
    () => [...customProducts, ...PREVIOUS_PRODUCTS],
    [customProducts]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allProducts.filter((p) => {
      if (category !== 'ALL' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.family.toLowerCase().includes(q) ||
        p.idtfRegime.toLowerCase().includes(q) ||
        p.source.toLowerCase().includes(q) ||
        p.allergens.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [allProducts, search, category]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5">
          <p className="text-xs text-slate-500 font-medium">
            GPH Annexe 9 (p.114–118) · Base internationale ICRT / IDTF
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            Base produits & Matrice des séquences
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Consultez la classification des précédents N-1 selon le niveau de risque (LR0 à LR4) et le tableau officiel des séquences de nettoyage recommandées.
          </p>
        </div>
        <a
          href={PDF_SOURCES.idtf.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Base officielle ICRT / IDTF
          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
        </a>
      </div>

      {/* Matrice officielle GPH p.118 */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-bold text-slate-900">
            Tableau officiel des séquences recommandées (GPH Annexe 9, p.118)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4 whitespace-nowrap">Catégorie</th>
                <th className="py-2.5 px-4">Type de précédent (N-1)</th>
                <th className="py-2.5 px-4">État du compartiment</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Séquence requise</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {MATRIX_ROWS.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <span
                      className={`font-mono font-bold px-2 py-0.5 rounded border ${CATEGORY_META[row.cat].badgeClass}`}
                    >
                      {row.cat}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{row.desc}</td>
                  <td className="py-2.5 px-4 text-slate-600">{row.state}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                    {row.seq}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Catalogue filtrable */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un produit, une famille ou un allergène..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D]"
            />
          </div>
          <div className="flex flex-wrap gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(['ALL', 'LR0', 'LR1', 'LR2', 'LR3', 'LR4'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'ALL' ? 'Toutes' : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Cat.</th>
                  <th className="py-3 px-4">Produit / Substance (N-1)</th>
                  <th className="py-3 px-4">Famille</th>
                  <th className="py-3 px-4 whitespace-nowrap">Régime minimal</th>
                  <th className="py-3 px-4">Allergènes / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`font-mono text-xs font-bold px-2 py-0.5 rounded border ${CATEGORY_META[p.category].badgeClass}`}
                      >
                        {p.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{p.name}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{p.family}</td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                      {p.idtfRegime}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {p.allergens.length > 0 && (
                        <span className="font-semibold text-amber-800">
                          {p.allergens.join(', ')}
                        </span>
                      )}
                      {p.allergens.length > 0 && p.notes && ' · '}
                      {p.notes}
                      {p.allergens.length === 0 && !p.notes && (
                        <span className="text-slate-400">{p.source}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
