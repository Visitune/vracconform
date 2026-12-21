import { useState } from 'react';
import { ExternalLink, FileText, FlaskConical, ShieldAlert } from 'lucide-react';
import {
  ACCREDITED_LABS,
  ALLERGEN_KITS,
  HACCP_CCPS,
  MAJOR_ALLERGENS,
  PDF_SOURCES,
} from '../data/referenceData';

const VALIDATION_STEPS = [
  { num: 1, title: 'Identifier les allergènes', detail: 'Recenser les allergènes les plus fréquemment transportés et exigés par les chargeurs.' },
  { num: 2, title: 'Choisir les « traceurs »', detail: 'Sélectionner 3 à 5 cas représentatifs les plus difficiles à laver (poudre, liquide, pâteux).' },
  { num: 3, title: 'Définir les paramètres de lavage', detail: 'Enregistrer pression, température, concentration détergent et durée de chaque phase.' },
  { num: 4, title: 'Sélectionner un laboratoire accrédité', detail: 'Méthodes ELISA, PCR ou HPLC (PHYLOGENE, SGS, EUROFINS, SILLIKER/Biofortis, CARSO).' },
  { num: 5, title: 'Prélever les eaux de rinçage', detail: 'Échantillonner en fin de cycle dans un flacon adapté et étiqueté de façon indélébile.' },
  { num: 6, title: 'Interpréter les résultats', detail: 'Absence de trace : paramètres validés comme référence minimale quotidienne. Présence : ajuster et retester.' },
  { num: 7, title: 'Archiver le dossier de validation', detail: 'Conserver objectivement tous les rapports pour démontrer la maîtrise lors des audits clients.' },
];

export function AllergensView() {
  const [checkedSteps, setCheckedSteps] = useState<number[]>([1, 2]);

  function toggleStep(num: number) {
    setCheckedSteps((prev) =>
      prev.includes(num) ? prev.filter((n) => n !== num) : [...prev, num]
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5 space-y-1.5">
        <p className="text-xs text-slate-500 font-medium">
          Règlement (UE) n° 1169/2011 · FNTR / APLICA §7 (Avril 2015) · GPH Partie II HACCP
        </p>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
          Allergènes majeurs, HACCP & Guides officiels
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          Maîtrisez les contaminations croisées invisible à l’œil nu (seul SO₂ dispose d’un seuil chiffré à 10 mg/kg), suivez le protocole de validation en 7 étapes et accédez aux documents sources.
        </p>
      </div>

      {/* Les 14 allergènes majeurs */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-700" />
            Les 14 allergènes majeurs (Annexe II du Règlement UE 1169/2011)
          </h2>
          <span className="text-xs text-slate-500">Seuil européen : absence (sauf SO₂ 10 mg/kg)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4 w-12">N°</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Allergène</th>
                <th className="py-2.5 px-4">Périmètre</th>
                <th className="py-2.5 px-4">Dérogations réglementaires</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {MAJOR_ALLERGENS.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono font-semibold text-slate-500 tabular-nums">
                    {String(a.id).padStart(2, '0')}
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                    {a.name}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{a.detail}</td>
                  <td className="py-2.5 px-4 text-slate-500">{a.exception}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Validation en 7 étapes + Labos & Kits */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              Validation du lavage allergène (7 étapes)
            </h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {checkedSteps.length}/7 cochées
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            La <strong>validation</strong> démontre <em>a priori</em> l’efficacité du procédé sur des traceurs représentatifs ; la <strong>vérification</strong> confirme <em>a posteriori</em> un lavage donné (kits rapides sur site).
          </p>
          <div className="space-y-2">
            {VALIDATION_STEPS.map((st) => {
              const checked = checkedSteps.includes(st.num);
              return (
                <button
                  key={st.num}
                  type="button"
                  onClick={() => toggleStep(st.num)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors flex items-start gap-3 ${
                    checked
                      ? 'bg-[#ECF6F3] border-[#0F5C4D]/40'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`font-mono text-xs font-bold w-5 h-5 rounded flex items-center justify-center shrink-0 mt-0.5 tabular-nums ${
                      checked ? 'bg-[#0F5C4D] text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {st.num}
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-slate-900">{st.title}</div>
                    <div className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      {st.detail}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <div className="lg:col-span-6 space-y-5">
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-[#0F5C4D]" />
              Laboratoires accrédités (FNTR/APLICA Annexe II)
            </h2>
            <div className="divide-y divide-slate-100">
              {ACCREDITED_LABS.map((lab) => (
                <div key={lab.name} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="text-xs font-bold text-slate-900">{lab.name}</div>
                  <div className="text-xs text-slate-600">{lab.address}</div>
                  <div className="text-xs text-slate-500">{lab.contact}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              Fournisseurs de kits rapides allergènes (Annexe III)
            </h2>
            <div className="divide-y divide-slate-100">
              {ALLERGEN_KITS.map((kit) => (
                <div key={kit.name} className="py-2 first:pt-0 last:pb-0 flex items-start gap-3">
                  <span className="font-mono text-xs font-bold text-[#0F5C4D] w-32 shrink-0">
                    {kit.name}
                  </span>
                  <span className="text-xs text-slate-600">{kit.note}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Points critiques HACCP GPH */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-bold text-slate-900">
          Points d’attention & CCP du GPH Céréales, Oléagineux & Protéagineux
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {HACCP_CCPS.map((ccp) => (
            <div key={ccp.code} className="p-4 border border-slate-200 rounded-lg space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#0F5C4D]">{ccp.code}</span>
                <span className="text-xs text-slate-500">{ccp.step}</span>
              </div>
              <div className="text-xs font-semibold text-slate-900">{ccp.danger}</div>
              <p className="text-xs text-slate-600 leading-relaxed">{ccp.measures}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Documents officiels attachés */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[PDF_SOURCES.gph, PDF_SOURCES.fntr, PDF_SOURCES.idtf].map((doc) => (
          <a
            key={doc.title}
            href={doc.url}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-white border border-slate-200 hover:border-[#0F5C4D] rounded-xl p-4 flex flex-col justify-between gap-3 transition-colors"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0F5C4D]">
                <FileText className="w-4 h-4 shrink-0" />
                Document de référence
              </div>
              <div className="text-sm font-bold text-slate-900 leading-snug">{doc.title}</div>
              <div className="text-xs text-slate-500">{doc.issuer}</div>
            </div>
            <div className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
              Consulter
              <ExternalLink className="w-3.5 h-3.5" />
            </div>
          </a>
        ))}
      </section>
    </div>
  );
}
