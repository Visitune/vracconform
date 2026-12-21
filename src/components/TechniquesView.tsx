import { useState } from 'react';
import { Droplets, ExternalLink, FileText, Lock, ShieldCheck } from 'lucide-react';
import {
  CLEAN_WATER_CRITERIA,
  CLEANING_LEVEL_SPECS,
  EFTCO_CODES,
  PDF_SOURCES,
} from '../data/referenceData';

interface TechniquesViewProps {
  initialCode?: string;
}

const TANK_HOTSPOTS: {
  id: string;
  label: string;
  codes: string[];
  cx: number;
  cy: number;
}[] = [
  { id: 'manholes', label: 'Trous d’homme & joints', codes: ['E78', 'E79'], cx: 290, cy: 88 },
  { id: 'vent', label: 'Soupape de dégazage', codes: ['E77'], cx: 430, cy: 88 },
  { id: 'air_top', label: 'Conduite d’air supérieure', codes: ['E64'], cx: 515, cy: 112 },
  { id: 'tank_inside', label: 'Intérieur cuve & séchage', codes: ['P01', 'P10', 'P30', 'E35'], cx: 360, cy: 162 },
  { id: 'air_bottom', label: 'Conduite d’air inférieure', codes: ['E63'], cx: 215, cy: 230 },
  { id: 'manifold', label: 'Clarinette & jonctions air', codes: ['E61', 'E62'], cx: 365, cy: 236 },
  { id: 'microfilter', label: 'Micro-filtre rampe air', codes: ['E72'], cx: 470, cy: 236 },
  { id: 'hose_tube', label: 'Flexibles & porte-flexibles', codes: ['E56', 'E57'], cx: 295, cy: 280 },
  { id: 'pump_acc', label: 'Accessoires & pompe liquide', codes: ['E58', 'E65'], cx: 550, cy: 215 },
  { id: 'seals', label: 'Plombage & contrôle T01', codes: ['E90', 'T01'], cx: 560, cy: 145 },
];

export function TechniquesView({ initialCode }: TechniquesViewProps) {
  const [selectedCode, setSelectedCode] = useState<string>(initialCode || 'E78');
  const [activeTab, setActiveTab] = useState<'diagram' | 'levels' | 'water' | 'ecd'>('diagram');

  const activeEftco = EFTCO_CODES.find((c) => c.code === selectedCode) ?? EFTCO_CODES[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5">
          <p className="text-xs text-slate-500 font-medium">
            FNTR / APLICA (26 juillet 2022) · GPH Annexe 9 & Annexe 10
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            Techniques de lavage & Codes EFTCO
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Explorez les points critiques d’une citerne alimentaire, les protocoles détaillés des niveaux A à E, les critères « eau propre » et les règles du certificat ECD.
          </p>
        </div>
        <a
          href={PDF_SOURCES.fntr.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <FileText className="w-4 h-4 text-[#0F5C4D]" />
          Ouvrir le guide FNTR/APLICA (PDF)
          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
        </a>
      </div>

      {/* Navigation par onglets segmentés */}
      <div className="inline-flex flex-wrap gap-1 p-1 bg-slate-200/70 rounded-lg">
        {(
          [
            { id: 'diagram', label: 'Schéma citerne & codes EFTCO' },
            { id: 'levels', label: 'Niveaux A, B, C, D & E' },
            { id: 'water', label: 'Eau propre (Annexe 10)' },
            { id: 'ecd', label: 'Certificat ECD & Plombage' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'diagram' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Schéma SVG interactif de la citerne */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Points critiques d’une citerne vrac alimentaire
                </h2>
                <span className="text-xs text-slate-500">
                  Cliquez sur une zone pour détailler le code
                </span>
              </div>

              <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-3 overflow-x-auto">
                <svg
                  viewBox="0 0 660 320"
                  className="w-full h-auto min-w-[520px]"
                  role="img"
                  aria-label="Schéma technique interactif d'une citerne alimentaire pulvérulente et liquide"
                >
                  {/* Route / sol */}
                  <line x1="20" y1="296" x2="640" y2="296" stroke="#CBD5E1" strokeWidth="2" />

                  {/* Tracteur stylisé */}
                  <path
                    d="M40 245 L40 165 L105 165 L125 200 L145 200 L145 245 Z"
                    fill="#E2E8F0"
                    stroke="#64748B"
                    strokeWidth="2"
                  />
                  <rect x="52" y="175" width="46" height="32" rx="3" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.5" />
                  <circle cx="80" cy="264" r="24" fill="#334155" />
                  <circle cx="80" cy="264" r="10" fill="#CBD5E1" />

                  {/* Châssis remorque */}
                  <rect x="145" y="232" width="430" height="14" rx="2" fill="#94A3B8" />
                  {/* Roues remorque */}
                  {[435, 488, 541].map((wx) => (
                    <g key={wx}>
                      <circle cx={wx} cy="264" r="24" fill="#334155" />
                      <circle cx={wx} cy="264" r="10" fill="#CBD5E1" />
                    </g>
                  ))}

                  {/* Corps de citerne */}
                  <rect
                    x="165"
                    y="102"
                    width="390"
                    height="122"
                    rx="58"
                    fill="#FFFFFF"
                    stroke="#334155"
                    strokeWidth="2.5"
                  />
                  {/* Cônes internes pulvérulent */}
                  <path
                    d="M235 224 L275 186 L315 224 M340 224 L380 186 L420 224"
                    fill="none"
                    stroke="#CBD5E1"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />

                  {/* Trous d'homme sur dôme */}
                  <rect x="270" y="84" width="40" height="18" rx="3" fill="#E2E8F0" stroke="#334155" strokeWidth="2" />
                  <rect x="345" y="84" width="40" height="18" rx="3" fill="#E2E8F0" stroke="#334155" strokeWidth="2" />
                  <rect x="420" y="86" width="22" height="16" rx="3" fill="#E2E8F0" stroke="#334155" strokeWidth="2" />

                  {/* Ligne d'air supérieure */}
                  <path d="M442 94 L525 94 L525 128" fill="none" stroke="#64748B" strokeWidth="3" />
                  {/* Ligne d'air inférieure */}
                  <path d="M180 230 L500 230" fill="none" stroke="#64748B" strokeWidth="3" />
                  {/* Tube porte-flexible */}
                  <rect x="200" y="268" width="185" height="22" rx="6" fill="#E2E8F0" stroke="#475569" strokeWidth="1.5" />
                  {/* Coffre arrière / pompe */}
                  <rect x="540" y="185" width="38" height="44" rx="3" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />

                  {/* Zones interactives cliquables */}
                  {TANK_HOTSPOTS.map((spot) => {
                    const isSelected = spot.codes.includes(selectedCode);
                    return (
                      <g
                        key={spot.id}
                        className="cursor-pointer"
                        onClick={() => setSelectedCode(spot.codes[0])}
                      >
                        <circle
                          cx={spot.cx}
                          cy={spot.cy}
                          r={isSelected ? 17 : 13}
                          fill={isSelected ? '#0F5C4D' : '#FFFFFF'}
                          stroke={isSelected ? '#0B473C' : '#0F5C4D'}
                          strokeWidth="2"
                        />
                        <text
                          x={spot.cx}
                          y={spot.cy + 4}
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="700"
                          fontFamily="IBM Plex Mono, monospace"
                          fill={isSelected ? '#FFFFFF' : '#0F5C4D'}
                        >
                          {spot.codes[0]}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {EFTCO_CODES.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setSelectedCode(c.code)}
                    className={`px-2.5 py-1 text-xs font-mono font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                      selectedCode === c.code
                        ? 'bg-[#0F5C4D] text-white border-[#0F5C4D]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {c.code}
                  </button>
                ))}
              </div>
            </div>

            {/* Fiche détail code EFTCO sélectionné */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-xs font-semibold text-[#0F5C4D]">
                    Code EFTCO · {activeEftco.zone}
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 mt-1">
                    {activeEftco.code} — {activeEftco.label}
                  </h3>
                </div>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {activeEftco.description}
              </p>
              <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-3.5 space-y-1">
                <div className="text-xs font-semibold text-slate-900">Point de contrôle clé</div>
                <div className="text-xs text-slate-600 leading-relaxed">{activeEftco.keyCheck}</div>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <div className="text-xs font-semibold text-slate-900 mb-1.5">
                  Référentiel d’origine
                </div>
                <p className="text-xs text-slate-500">
                  FNTR / APLICA — Guide de bonnes pratiques de nettoyage intérieur de citernes vrac alimentaires (26 juillet 2022, Annexe 2 §4). Tout accessoire présenté par le chauffeur doit être automatiquement lavé.
                </p>
              </div>
            </div>
          </div>

          {/* Tableau complet des codes EFTCO */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 whitespace-nowrap">Code</th>
                    <th className="py-3 px-4">Intitulé</th>
                    <th className="py-3 px-4">Zone</th>
                    <th className="py-3 px-4">Description technique</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {EFTCO_CODES.map((c) => (
                    <tr
                      key={c.code}
                      onClick={() => setSelectedCode(c.code)}
                      className={`cursor-pointer transition-colors ${
                        selectedCode === c.code ? 'bg-[#ECF6F3]/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#0F5C4D] whitespace-nowrap">
                        {c.code}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {c.label}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500 capitalize whitespace-nowrap">
                        {c.zone}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 leading-relaxed">
                        {c.description}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'levels' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {CLEANING_LEVEL_SPECS.map((spec) => (
            <div
              key={spec.level}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-bold text-slate-900">{spec.title}</h3>
                  <span
                    className={`font-mono text-xs font-bold px-2.5 py-1 rounded border shrink-0 ${spec.colorClass}`}
                  >
                    {spec.level}
                  </span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{spec.summary}</p>
                <ol className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                  {spec.steps.map((s, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="font-mono font-semibold text-slate-500">{idx + 1}.</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="pt-3 border-t border-slate-100 space-y-1 text-xs text-slate-500">
                <div>
                  <span className="font-semibold text-slate-700">Eau :</span> {spec.waterRequirement}
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Preuve :</span> {spec.documentation}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'water' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Droplets className="w-4 h-4 text-[#0F5C4D]" />
                Critères de qualification de l’« eau propre » (CSNA)
              </h2>
              <p className="text-xs text-slate-600">
                GPH Annexe 10 (p.120–121) — Pour les citernes alimentaires (FNTR/APLICA), l’eau potable reste obligatoire. Les réseaux d’eau potable et d’eau propre doivent être totalement séparés.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Famille</th>
                  <th className="py-3 px-4">Paramètre analysé</th>
                  <th className="py-3 px-4 whitespace-nowrap">Fréquence</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Limite maximale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {CLEAN_WATER_CRITERIA.map((row) => (
                  <tr key={row.param} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {row.group}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">{row.param}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {row.freq}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-slate-900 text-right tabular-nums whitespace-nowrap">
                      {row.limit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'ecd' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#0F5C4D]" />
              Certificat ECD (EFTCO Cleaning Document)
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Émis par une station évaluée <strong>EFTCO Food Assessment</strong> ou certifiée <strong>ISO 22000</strong> (et déclarée/autorisée ICPE rubrique 2795). Le certificat ECD est établi en <strong>4 exemplaires</strong> :
            </p>
            <ul className="space-y-2.5 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-semibold text-[#0F5C4D] bg-[#ECF6F3] px-2 py-0.5 rounded shrink-0">
                  2×
                </span>
                <span>
                  Remis au conducteur : l’un conservé par le transporteur, l’autre remis au <strong>chargeur suivant</strong> avant chargement.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-semibold text-[#0F5C4D] bg-[#ECF6F3] px-2 py-0.5 rounded shrink-0">
                  2×
                </span>
                <span>
                  Conservés par la station : l’un archivé à la station, l’autre envoyé au transporteur avec la facture.
                </span>
              </li>
            </ul>
            <p className="text-xs text-slate-500 pt-2 border-t border-slate-100 leading-relaxed">
              Définition EFTCO du terme « propre » : « aucune trace visible ou d’odeur du dernier produit ou produit de lavage lors d’une inspection par les trous d’homme ».
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Lock className="w-5 h-5 text-[#0F5C4D]" />
              Plombage & prévention des actes malveillants
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Conformément au Chapitre V du guide FNTR / APLICA (2022), la station de lavage procède avec le conducteur au plombage intégral des éléments nettoyés :
            </p>
            <ul className="space-y-2 text-sm text-slate-700">
              <li>• Ensemble des ouvertures de la citerne ou conteneur (trous d’homme, vidanges).</li>
              <li>• Rampes d’air supérieures et inférieures (si réalisable).</li>
              <li>• Coffres et fourreaux contenant les accessoires et flexibles (raccords, coude).</li>
              <li>• Report obligatoire de tous les numéros de plombs/scellés sur le certificat ECD.</li>
              <li>• Vérification de l’intégrité des plombs à chaque arrêt par le transporteur (suivi GPS requis).</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
