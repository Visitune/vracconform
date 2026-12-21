import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Printer,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { CATEGORY_META, VEHICLE_TYPE_LABELS } from '../data/referenceData';
import { ReceptionDecision, ReceptionRecord } from '../types/domain';
import { getDecisionMeta, getRegimeBadgeClass } from '../lib/validationEngine';
import { StoredCertificate } from '../lib/attachmentVault';

interface ArchiveViewProps {
  records: ReceptionRecord[];
  onDelete: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
  onSeedDemos: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => Promise<number>;
  onLoadCertificate: (id: string) => Promise<StoredCertificate | null>;
  onGoVerify: () => void;
}

function escapeCsv(val: string | number | boolean): string {
  const s = String(val ?? '');
  if (/[",\n;]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function ArchiveView({
  records,
  onDelete,
  onClearAll,
  onSeedDemos,
  onExportJson,
  onImportJson,
  onLoadCertificate,
  onGoVerify,
}: ArchiveViewProps) {
  const [search, setSearch] = useState('');
  const [decisionFilter, setDecisionFilter] = useState<'ALL' | ReceptionDecision>('ALL');
  const [selected, setSelected] = useState<ReceptionRecord | null>(null);
  const [certUrl, setCertUrl] = useState<string | null>(null);
  const [certLoading, setCertLoading] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    if (!selected || !selected.hasCertificateFile) {
      setCertUrl(null);
      return;
    }
    setCertLoading(true);
    onLoadCertificate(selected.id)
      .then((stored) => {
        if (cancelled) return;
        setCertUrl(stored?.dataUrl ?? null);
      })
      .finally(() => {
        if (!cancelled) setCertLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selected, onLoadCertificate]);

  const stats = useMemo(() => {
    const total = records.length;
    const conforme = records.filter((r) => r.decision === 'CONFORME').length;
    const reserve = records.filter((r) => r.decision === 'SOUS_RESERVE').length;
    const refuse = records.filter((r) => r.decision === 'REFUSE').length;
    return { total, conforme, reserve, refuse };
  }, [records]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (decisionFilter !== 'ALL' && r.decision !== decisionFilter) return false;
      if (!q) return true;
      return (
        r.reference.toLowerCase().includes(q) ||
        r.driverName.toLowerCase().includes(q) ||
        r.carrierName.toLowerCase().includes(q) ||
        r.vehiclePlate.toLowerCase().includes(q) ||
        r.ecdNumber.toLowerCase().includes(q) ||
        r.previousProductName.toLowerCase().includes(q) ||
        r.declaredProductName.toLowerCase().includes(q)
      );
    });
  }, [records, search, decisionFilter]);

  const handleExportCsv = () => {
    const headers = [
      'Reference',
      'Date',
      'Decision',
      'Chauffeur',
      'Transporteur',
      'Immatriculation',
      'Precedent_N1',
      'Categorie',
      'Produit_N',
      'Regime_exige',
      'Regime_applique',
      'N_ECD',
      'Station',
      'EFTCO_requis',
      'EFTCO_appliques',
      'Plombs',
      'Controleur',
    ];
    const rows = records.map((r) =>
      [
        r.reference,
        r.arrivalDate,
        r.decision,
        r.driverName,
        r.carrierName,
        r.vehiclePlate,
        r.previousProductName,
        r.previousCategory,
        r.declaredProductName,
        r.requiredRegime,
        r.appliedRegime,
        r.ecdNumber,
        r.washStationName,
        r.eftcoCodesRequired.join(' '),
        r.eftcoCodesApplied.join(' '),
        r.sealNumbers,
        r.inspectorName,
      ]
        .map(escapeCsv)
        .join(';')
    );
    const csv = `\uFEFF${headers.join(';')}\n${rows.join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vracconform-archive-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (file: File | null) => {
    if (!file) return;
    try {
      const count = await onImportJson(file);
      setBanner(`${count} fiche(s) importée(s) et fusionnée(s) dans l’archive locale.`);
    } catch (err) {
      setBanner(
        err instanceof Error ? `Erreur d’import : ${err.message}` : 'Fichier JSON invalide.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5 print:hidden">
        <div className="space-y-1.5">
          <p className="text-xs text-slate-500 font-medium">
            Stockage local navigateur (localStorage + IndexedDB) · Aucun cloud externe
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            Archive locale des bons vérifiés
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Retrouvez l’historique complet des vérifications réalisées sur cet appareil, consultez les photos/PDF des certificats ECD archivés et sauvegardez vos données en JSON ou CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              void handleImportFile(e.target.files?.[0] ?? null);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg min-h-[40px]"
          >
            <Upload className="w-3.5 h-3.5" />
            Restaurer JSON
          </button>
          <button
            type="button"
            onClick={onExportJson}
            disabled={records.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5" />
            Sauvegarde JSON
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={records.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {banner && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-xs text-emerald-900 font-medium print:hidden">
          {banner}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 print:hidden">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <p className="text-xs text-slate-500 font-medium">Total archivés</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <p className="text-xs text-emerald-700 font-medium">Conformes</p>
          <p className="text-2xl font-bold text-emerald-800 tabular-nums">
            {stats.conforme}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <p className="text-xs text-amber-700 font-medium">Sous réserve</p>
          <p className="text-2xl font-bold text-amber-800 tabular-nums">
            {stats.reserve}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <p className="text-xs text-red-700 font-medium">Refusés</p>
          <p className="text-2xl font-bold text-red-800 tabular-nums">
            {stats.refuse}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 print:hidden">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher N° ECD, plaque, chauffeur, produit..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(['ALL', 'CONFORME', 'SOUS_RESERVE', 'REFUSE'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDecisionFilter(d)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  decisionFilter === d
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d === 'ALL' ? 'Tous' : getDecisionMeta(d).short}
              </button>
            ))}
          </div>
          {records.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg"
            >
              Tout effacer
            </button>
          )}
          {confirmClear && (
            <div className="flex items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={async () => {
                  await onClearAll();
                  setConfirmClear(false);
                  setSelected(null);
                }}
                className="px-3 py-1.5 font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg"
              >
                Confirmer suppression
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Annuler
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Table or Empty */}
      {records.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              Aucun bon vérifié sur cet appareil
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Commencez une vérification terrain pour archiver vos premiers bons de lavage, ou chargez 3 exemples réalistes pour tester l’audit et l’impression.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={onGoVerify}
              className="px-4 py-2.5 text-xs font-semibold text-white bg-[#0F5C4D] hover:bg-[#0B463B] rounded-lg min-h-[42px]"
            >
              Vérifier un premier bon
            </button>
            <button
              type="button"
              onClick={onSeedDemos}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg min-h-[42px]"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#0F5C4D]" />
              Charger 3 exemples
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print:hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Réf. / Date</th>
                  <th className="py-3 px-4">Véhicule / Transporteur</th>
                  <th className="py-3 px-4">Précédent N-1 → Déclaré N</th>
                  <th className="py-3 px-4 whitespace-nowrap">Appliqué / Exigé</th>
                  <th className="py-3 px-4 whitespace-nowrap">Décision</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((r) => {
                  const meta = getDecisionMeta(r.decision);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">
                          {r.reference}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {r.arrivalDate}
                          {r.ecdNumber ? ` · ${r.ecdNumber}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {r.vehiclePlate} · {r.carrierName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {r.driverName} · {VEHICLE_TYPE_LABELS[r.vehicleType].short}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border ${CATEGORY_META[r.previousCategory].badgeClass}`}
                          >
                            {r.previousCategory}
                          </span>
                          <span className="font-medium text-slate-800">
                            {r.previousProductName}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          → {r.declaredProductName}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-mono">
                        <span className="font-bold text-slate-900">
                          {r.appliedRegime}
                        </span>
                        <span className="text-slate-400"> / </span>
                        <span
                          className={`font-bold px-1.5 py-0.5 rounded border ${getRegimeBadgeClass(
                            r.requiredRegime
                          )}`}
                        >
                          {r.requiredRegime}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`font-bold px-2 py-0.5 rounded border ${meta.className}`}
                        >
                          {meta.short}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelected(r)}
                            className="p-2 text-slate-600 hover:text-[#0F5C4D] hover:bg-slate-100 rounded-lg"
                            title="Consulter et imprimer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await onDelete(r.id);
                              if (selected?.id === r.id) setSelected(null);
                            }}
                            className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modale détail / impression */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 md:p-6 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-xl print:max-h-none print:shadow-none print:border-0">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 sticky top-0 bg-white print:static">
              <div>
                <p className="text-xs font-mono text-slate-500">
                  {selected.reference} · {selected.arrivalDate}
                </p>
                <h2 className="text-base font-bold text-slate-900">
                  Fiche d’audit — Bon de lavage {selected.ecdNumber || '(non numéroté)'}
                </h2>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0F5C4D] hover:bg-[#0B463B] rounded-lg"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimer
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div className="space-y-1">
                  <p className="font-bold text-slate-900">Transport & contenant</p>
                  <p className="text-slate-700">
                    {selected.carrierName} — {selected.driverName}
                  </p>
                  <p className="font-mono text-slate-700">
                    {selected.vehiclePlate} / {selected.trailerId}
                  </p>
                  <p className="text-slate-600">
                    {VEHICLE_TYPE_LABELS[selected.vehicleType].label}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="font-bold text-slate-900">Décision & protocoles</p>
                  <p>
                    <span
                      className={`font-bold px-2 py-0.5 rounded border ${
                        getDecisionMeta(selected.decision).className
                      }`}
                    >
                      {getDecisionMeta(selected.decision).label}
                    </span>
                  </p>
                  <p className="text-slate-700 font-mono">
                    Appliqué : <strong>{selected.appliedRegime}</strong> · Exigé :{' '}
                    <strong>{selected.requiredRegime}</strong>
                  </p>
                  <p className="text-slate-600">
                    Référentiels : {selected.referentials.join(', ')}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-700">
                <div className="border border-slate-200 rounded-lg p-3 space-y-1">
                  <p className="font-semibold text-slate-900">Précédent N-1 → Déclaré N</p>
                  <p>
                    [{selected.previousCategory}] {selected.previousProductName}
                  </p>
                  <p className="text-slate-500">→ {selected.declaredProductName}</p>
                </div>
                <div className="border border-slate-200 rounded-lg p-3 space-y-1">
                  <p className="font-semibold text-slate-900">Station & scellés</p>
                  <p>{selected.washStationName || 'Station non renseignée'}</p>
                  <p className="font-mono text-slate-600">
                    {selected.sealNumbers || 'Aucun numéro de plomb saisi'}
                  </p>
                </div>
              </div>

              {/* Codes EFTCO */}
              {selected.eftcoCodesRequired.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-bold text-slate-900">
                    Comparaison des codes EFTCO
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.eftcoCodesRequired.map((code) => {
                      const ok = selected.eftcoCodesApplied.includes(code);
                      return (
                        <span
                          key={code}
                          className={`font-mono font-bold px-2 py-1 rounded border ${
                            ok
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-red-50 text-red-800 border-red-200'
                          }`}
                        >
                          {code} {ok ? '✓' : '✗'}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Constats d'audit */}
              <div className="space-y-2">
                <p className="font-bold text-slate-900">
                  Constats de vérification ({selected.auditFindings.length})
                </p>
                {selected.auditFindings.map((f) => (
                  <div
                    key={f.id}
                    className={`p-2.5 rounded-lg border flex items-start gap-2 ${
                      f.severity === 'bloquant'
                        ? 'bg-red-50/70 border-red-200'
                        : f.severity === 'majeur'
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-emerald-50/50 border-emerald-200'
                    }`}
                  >
                    {f.severity === 'bloquant' ? (
                      <XCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    ) : f.severity === 'majeur' ? (
                      <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="font-semibold text-slate-900">{f.title}</p>
                      <p className="text-[11px] text-slate-600">{f.detail}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Justificatif archivé */}
              {selected.hasCertificateFile && (
                <div className="space-y-2 border-t border-slate-200 pt-4">
                  <p className="font-bold text-slate-900">
                    Bon de lavage archivé ({selected.certificateFileName})
                  </p>
                  {certLoading ? (
                    <p className="text-slate-500">Chargement de la pièce locale...</p>
                  ) : certUrl ? (
                    selected.certificateFileMime.startsWith('image/') ? (
                      <img
                        src={certUrl}
                        alt="Bon de lavage archivé"
                        className="max-h-96 rounded-lg border border-slate-200 object-contain bg-slate-50"
                      />
                    ) : (
                      <a
                        href={certUrl}
                        download={selected.certificateFileName || 'bon-lavage.pdf'}
                        className="inline-flex items-center gap-2 px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold text-slate-800"
                      >
                        <FileText className="w-4 h-4 text-[#0F5C4D]" />
                        Télécharger le PDF archivé
                      </a>
                    )
                  ) : (
                    <p className="text-slate-500">
                      Pièce jointe introuvable dans le stockage local de ce navigateur.
                    </p>
                  )}
                </div>
              )}

              {selected.notes && (
                <div className="border-t border-slate-200 pt-3">
                  <p className="font-bold text-slate-900 mb-1">Observations</p>
                  <p className="text-slate-700">{selected.notes}</p>
                </div>
              )}

              <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-3">
                Contrôleur : {selected.inspectorName} · Enregistré le{' '}
                {new Intl.DateTimeFormat('fr-FR', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                }).format(new Date(selected.savedAtIso))}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
