import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  FileCheck2,
  FileText,
  ListChecks,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  CATEGORY_META,
  CLEANING_LEVEL_SPECS,
  COMPARTMENT_STATES,
  DECLARED_PRODUCTS,
  EFTCO_CODES,
  PREVIOUS_PRODUCTS,
  VEHICLE_TYPE_LABELS,
} from '../data/referenceData';
import {
  AllergenControlStatus,
  CleaningLevelCode,
  CompartmentState,
  ProductEntry,
  ReceptionDecision,
  ReceptionRecord,
  ReferentialId,
  VehicleType,
  WaterQuality,
} from '../types/domain';
import {
  REFERENTIAL_OPTIONS,
  auditWashingCertificate,
  evaluateWashCompliance,
  getDecisionMeta,
  getRegimeBadgeClass,
  isRegimeSufficient,
} from '../lib/validationEngine';

interface VerifyCertificateViewProps {
  customProducts: ProductEntry[];
  onSaveRecord: (
    record: ReceptionRecord,
    certificateFile?: File | null
  ) => Promise<void>;
  onSavedNavigate: () => void;
  onOpenIdtfUpdates: () => void;
}

const APPLIED_REGIME_OPTIONS: { code: CleaningLevelCode; label: string }[] = [
  { code: 'AUCUN', label: 'Aucun lavage (sec / propre)' },
  { code: 'A', label: 'A — Nettoyage à sec' },
  { code: 'B', label: 'B — Lavage à l’eau' },
  { code: 'C', label: 'C — Détergent alimentaire' },
  { code: 'A+D', label: 'A + D — Sec + Désinfection' },
  { code: 'B+D', label: 'B + D — Eau + Désinfection' },
  { code: 'C+D', label: 'C + D — Détergent + Désinfection' },
  { code: 'E', label: 'E — Requalification LR1 (analyses)' },
];

const ALLERGEN_CONTROL_OPTIONS: { value: AllergenControlStatus; label: string }[] = [
  { value: 'non_requis', label: 'Non requis / Non fourni' },
  { value: 'validation_procede', label: 'Validation de procédé documentée' },
  { value: 'kit_rapide_negatif', label: 'Kit rapide négatif (3M, Neogen, etc.)' },
  { value: 'analyse_labo_conforme', label: 'Analyse laboratoire conforme (ELISA/PCR/HPLC)' },
  { value: 'en_attente', label: 'En attente de résultat' },
  { value: 'non_conforme', label: 'Positif / Non conforme' },
];

export function VerifyCertificateView({
  customProducts,
  onSaveRecord,
  onSavedNavigate,
  onOpenIdtfUpdates,
}: VerifyCertificateViewProps) {
  const allPreviousProducts = useMemo(
    () => [...customProducts, ...PREVIOUS_PRODUCTS],
    [customProducts]
  );

  // 1. Référentiels applicables
  const [referentials, setReferentials] = useState<ReferentialId[]>([
    'GPH',
    'IDTF',
    'FNTR_APLICA',
    'ALLERGENES_UE',
  ]);

  // 2. Contexte transport & produits N-1 / N
  const [vehicleType, setVehicleType] = useState<VehicleType>('citerne_pulverulent');
  const [prevSearch, setPrevSearch] = useState('');
  const [prevId, setPrevId] = useState<string>('lr4_farine_ble');
  const [compartmentState, setCompartmentState] =
    useState<CompartmentState>('residus_apres_sec');
  const [declaredId, setDeclaredId] = useState<string>('n_mais_sans_gluten');

  // 3. Bon de lavage / ECD présenté par le chauffeur
  const today = new Date().toISOString().slice(0, 10);
  const [certificateFile, setCertificateFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ecdNumber, setEcdNumber] = useState('');
  const [washDate, setWashDate] = useState(today);
  const [washStationName, setWashStationName] = useState('');
  const [washStationCertified, setWashStationCertified] = useState(false);
  const [ecdCopiesVerified, setEcdCopiesVerified] = useState(false);
  const [citAlimVerified, setCitAlimVerified] = useState(false);
  const [sealNumbers, setSealNumbers] = useState('');
  const [sealsIntact, setSealsIntact] = useState(true);
  const [waterQuality, setWaterQuality] = useState<WaterQuality>('potable');
  const [driverName, setDriverName] = useState('');
  const [carrierName, setCarrierName] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [trailerId, setTrailerId] = useState('');

  // 4. Audit contradictoire : ce qui figure sur le bon vs ce qui est exigé
  const [appliedRegime, setAppliedRegime] = useState<CleaningLevelCode>('B');
  const [eftcoApplied, setEftcoApplied] = useState<string[]>(['P01', 'T01']);
  const [visualCheckOk, setVisualCheckOk] = useState(true);
  const [olfactoryCheckOk, setOlfactoryCheckOk] = useState(true);
  const [noLeakOk, setNoLeakOk] = useState(true);
  const [foreignBodyCheckOk, setForeignBodyCheckOk] = useState(true);
  const [lr1ReleaseAttached, setLr1ReleaseAttached] = useState(false);
  const [allergenControl, setAllergenControl] =
    useState<AllergenControlStatus>('non_requis');
  const [allergenLabOrKit, setAllergenLabOrKit] = useState('');

  // Décision finale & sauvegarde
  const [decisionOverride, setDecisionOverride] = useState<ReceptionDecision | 'AUTO'>('AUTO');
  const [notes, setNotes] = useState('');
  const [inspectorName, setInspectorName] = useState(() => {
    try {
      return localStorage.getItem('vracconform_last_inspector') || '';
    } catch {
      return '';
    }
  });
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [verificationMode, setVerificationMode] = useState<'express' | 'complete'>('express');

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const prevProduct = useMemo(
    () =>
      allPreviousProducts.find((p) => p.id === prevId) ?? allPreviousProducts[0],
    [allPreviousProducts, prevId]
  );

  const declaredProduct = useMemo(
    () => DECLARED_PRODUCTS.find((d) => d.id === declaredId) ?? DECLARED_PRODUCTS[0],
    [declaredId]
  );

  const filteredPrevProducts = useMemo(() => {
    const q = prevSearch.trim().toLowerCase();
    if (!q) return allPreviousProducts;
    return allPreviousProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.family.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.source.toLowerCase().includes(q)
    );
  }, [allPreviousProducts, prevSearch]);

  const validation = useMemo(
    () =>
      evaluateWashCompliance(
        prevProduct,
        compartmentState,
        declaredProduct,
        vehicleType,
        referentials
      ),
    [prevProduct, compartmentState, declaredProduct, vehicleType, referentials]
  );

  const audit = useMemo(
    () =>
      auditWashingCertificate({
        referentials,
        vehicleType,
        validation,
        appliedRegime,
        eftcoCodesApplied: eftcoApplied,
        ecdNumber,
        washStationName,
        washStationCertified,
        ecdCopiesVerified,
        citAlimVerified,
        sealNumbers,
        sealsIntact,
        waterQuality,
        visualCheckOk,
        olfactoryCheckOk,
        noLeakOk,
        foreignBodyCheckOk,
        lr1ReleaseAttached,
        allergenControl,
        hasCertificateFile: Boolean(certificateFile),
      }),
    [
      referentials,
      vehicleType,
      validation,
      appliedRegime,
      eftcoApplied,
      ecdNumber,
      washStationName,
      washStationCertified,
      ecdCopiesVerified,
      citAlimVerified,
      sealNumbers,
      sealsIntact,
      waterQuality,
      visualCheckOk,
      olfactoryCheckOk,
      noLeakOk,
      foreignBodyCheckOk,
      lr1ReleaseAttached,
      allergenControl,
      certificateFile,
    ]
  );

  const isTank =
    vehicleType === 'citerne_pulverulent' || vehicleType === 'citerne_liquide';
  const finalDecision: ReceptionDecision =
    decisionOverride === 'AUTO' ? audit.verdict : decisionOverride;
  const finalDecisionMeta = getDecisionMeta(finalDecision);
  const expressBlockingReasons = useMemo(() => {
    const reasons: string[] = [];
    if (validation.requiredRegime === 'INTERDIT') {
      reasons.push('Le produit précédent est interdit par le référentiel sélectionné.');
    } else if (!isRegimeSufficient(appliedRegime, validation.requiredRegime)) {
      reasons.push(
        `Le niveau indiqué (${appliedRegime}) est inférieur au niveau exigé (${validation.requiredRegime}).`
      );
    }
    if (!visualCheckOk) reasons.push('Le contrôle visuel n’est pas conforme.');
    if (!olfactoryCheckOk) reasons.push('Une odeur résiduelle a été signalée.');
    if (!noLeakOk) reasons.push('Une fuite hydraulique ou de carburant a été signalée.');
    if (!foreignBodyCheckOk) reasons.push('Un corps étranger ou un nuisible a été signalé.');
    return reasons;
  }, [
    appliedRegime,
    foreignBodyCheckOk,
    noLeakOk,
    olfactoryCheckOk,
    validation.requiredRegime,
    visualCheckOk,
  ]);
  const expressHasBlockingIssue = expressBlockingReasons.length > 0;
  const expressTone = expressHasBlockingIssue ? 'REFUSE' : 'SOUS_RESERVE';
  const displayedTone = verificationMode === 'express' ? expressTone : audit.verdict;

  const toggleReferential = (id: ReferentialId) => {
    setReferentials((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((r) => r !== id);
      }
      return [...prev, id];
    });
  };

  const toggleEftcoCode = (code: string) => {
    setEftcoApplied((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const selectAllRequiredCodes = () => {
    setEftcoApplied((prev) =>
      Array.from(new Set([...prev, ...validation.requiredEftcoCodes]))
    );
  };

  const handleFileSelected = (file: File | null) => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setCertificateFile(file);
    if (file && file.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const resetForm = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setCertificateFile(null);
    setEcdNumber('');
    setWashDate(new Date().toISOString().slice(0, 10));
    setWashStationName('');
    setWashStationCertified(false);
    setEcdCopiesVerified(false);
    setCitAlimVerified(false);
    setSealNumbers('');
    setSealsIntact(true);
    setDriverName('');
    setCarrierName('');
    setVehiclePlate('');
    setTrailerId('');
    setAppliedRegime('B');
    setEftcoApplied(['P01', 'T01']);
    setVisualCheckOk(true);
    setOlfactoryCheckOk(true);
    setNoLeakOk(true);
    setForeignBodyCheckOk(true);
    setLr1ReleaseAttached(false);
    setAllergenControl('non_requis');
    setAllergenLabOrKit('');
    setDecisionOverride('AUTO');
    setNotes('');
    setSaveMessage(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveMessage(null);
    try {
      const nowIso = new Date().toISOString();
      const refNum = `VER-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
      if (inspectorName.trim()) {
        try {
          localStorage.setItem('vracconform_last_inspector', inspectorName.trim());
        } catch {
          // ignore
        }
      }
      const record: ReceptionRecord = {
        id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        reference: refNum,
        arrivalDate: nowIso.slice(0, 10),
        savedAtIso: nowIso,
        referentials,
        driverName: driverName.trim() || 'Non renseigné',
        carrierName: carrierName.trim() || 'Non renseigné',
        vehiclePlate: vehiclePlate.trim().toUpperCase() || '—',
        trailerId: trailerId.trim().toUpperCase() || '—',
        vehicleType,
        previousProductId: prevProduct.id,
        previousProductName: prevProduct.name,
        previousCategory: prevProduct.category,
        compartmentState,
        declaredProductId: declaredProduct.id,
        declaredProductName: declaredProduct.name,
        requiredRegime: validation.requiredRegime,
        appliedRegime,
        eftcoCodesRequired: validation.requiredEftcoCodes,
        eftcoCodesApplied: eftcoApplied,
        washStationName: washStationName.trim(),
        washStationCertified,
        ecdNumber: ecdNumber.trim(),
        ecdCopiesVerified,
        citAlimVerified,
        washDate,
        sealNumbers: sealNumbers.trim(),
        sealsIntact,
        waterQuality,
        visualCheckOk,
        olfactoryCheckOk,
        noLeakOk,
        foreignBodyCheckOk,
        lr1ReleaseAttached,
        allergenControl,
        allergenLabOrKit: allergenLabOrKit.trim(),
        hasCertificateFile: Boolean(certificateFile),
        certificateFileName: certificateFile?.name ?? '',
        certificateFileMime: certificateFile?.type ?? '',
        certificateFileSize: certificateFile?.size ?? 0,
        autoVerdict: audit.verdict,
        decision: finalDecision,
        auditFindings: audit.findings,
        notes: notes.trim(),
        inspectorName: inspectorName.trim() || 'Contrôleur quai',
      };
      await onSaveRecord(record, certificateFile);
      setSaveMessage(
        `Vérification ${refNum} enregistrée localement sur cet appareil.`
      );
    } catch (err) {
      setSaveMessage(
        err instanceof Error
          ? `Erreur : ${err.message}`
          : 'Erreur lors de la sauvegarde locale.'
      );
    } finally {
      setSaving(false);
    }
  };

  const applicableEftcoCodes = useMemo(() => {
    const reqSet = new Set(validation.requiredEftcoCodes);
    return EFTCO_CODES.filter(
      (c) => reqSet.has(c.code) || c.vehicleApplicability.includes(vehicleType)
    );
  }, [validation.requiredEftcoCodes, vehicleType]);

  const quickCheckItems = [
    { label: 'Contrôle visuel propre (T01)', checked: visualCheckOk, onChange: setVisualCheckOk },
    { label: 'Absence d’odeur / flair (T01)', checked: olfactoryCheckOk, onChange: setOlfactoryCheckOk },
    { label: 'Absence de fuite', checked: noLeakOk, onChange: setNoLeakOk },
    { label: 'Absence de corps étrangers', checked: foreignBodyCheckOk, onChange: setForeignBodyCheckOk },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5">
          <p className="text-xs text-slate-500 font-medium">
            Mode BYOD local · Sans compte · GPH 2011 · FNTR/APLICA 2022 · ICRT/IDTF
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            Vérifier un bon de lavage chauffeur
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Sélectionnez les référentiels applicables, photographiez le certificat ECD présenté et contrôlez instantanément la conformité du protocole et des codes EFTCO appliqués.
          </p>
        </div>
        <button
          type="button"
          onClick={resetForm}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Nouveau contrôle
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-2">
        <div className="px-2">
          <p className="text-xs font-bold text-slate-900">Choisissez votre niveau de contrôle</p>
          <p className="text-[11px] text-slate-500">Le mode express détecte les blocages immédiats. La décision finale se fait dans le contrôle complet.</p>
        </div>
        <div className="grid grid-cols-2 gap-1 bg-slate-100 rounded-lg p-1 shrink-0">
          <button
            type="button"
            onClick={() => setVerificationMode('express')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-md transition-colors ${
              verificationMode === 'express'
                ? 'bg-white text-[#0F5C4D] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Contrôle express
          </button>
          <button
            type="button"
            onClick={() => setVerificationMode('complete')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-md transition-colors ${
              verificationMode === 'complete'
                ? 'bg-white text-[#0F5C4D] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            Vérification complète
          </button>
        </div>
      </div>

      {/* Verdict banner sticky on mobile/desktop inside flow */}
      <section
        className={`rounded-xl border p-4 md:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
          displayedTone === 'CONFORME'
            ? 'bg-emerald-50/80 border-emerald-200'
            : displayedTone === 'SOUS_RESERVE'
            ? 'bg-amber-50/80 border-amber-200'
            : 'bg-red-50/80 border-red-200'
        }`}
      >
        <div className="flex items-start gap-3">
          {displayedTone === 'CONFORME' ? (
            <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
          ) : displayedTone === 'SOUS_RESERVE' ? (
            <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
          ) : (
            <XCircle className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-slate-900">
                {verificationMode === 'express'
                  ? expressHasBlockingIssue
                    ? 'Pré-contrôle express : refus immédiat'
                    : 'Pré-contrôle express favorable : détails à compléter'
                  : `Verdict automatique : ${getDecisionMeta(audit.verdict).label}`}
              </span>
              <span
                className={`font-mono text-xs font-bold px-2 py-0.5 rounded border ${getRegimeBadgeClass(
                  validation.requiredRegime
                )}`}
              >
                Exigé : {validation.requiredRegime}
              </span>
              <span className="font-mono text-xs font-semibold text-slate-700">
                Indiqué sur le bon : {appliedRegime}
              </span>
            </div>
            <p className="text-xs text-slate-700 tabular-nums">
              {verificationMode === 'express'
                ? expressHasBlockingIssue
                  ? `${expressBlockingReasons.length} écart(s) bloquant(s) identifié(s) · ne pas réceptionner`
                  : 'Aucun écart immédiat · les contrôles documentaires et EFTCO restent à effectuer'
                : `${audit.blockingCount} écart(s) bloquant(s) · ${audit.warningCount} point(s) majeur(s) à lever · ${audit.passedCount} contrôle(s) validé(s)`}
              {verificationMode === 'complete' && validation.requiredEftcoCodes.length > 0 && (
                <> · EFTCO : {validation.requiredEftcoCodes.length - audit.missingEftcoCodes.length}/{validation.requiredEftcoCodes.length}</>
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={verificationMode === 'express' ? () => setVerificationMode('complete') : handleSave}
          disabled={verificationMode === 'complete' && saving}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F5C4D] hover:bg-[#0B463B] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
        >
          {verificationMode === 'express' ? <ArrowRight className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          {verificationMode === 'express'
            ? 'Poursuivre la vérification complète'
            : saving
            ? 'Enregistrement...'
            : 'Enregistrer sur cet appareil'}
        </button>
      </section>

      {saveMessage && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-900">
          <span className="font-medium">{saveMessage}</span>
          <button
            type="button"
            onClick={onSavedNavigate}
            className="font-semibold underline text-[#0F5C4D] hover:text-[#0B463B] self-start sm:self-auto"
          >
            Ouvrir l’archive locale →
          </button>
        </div>
      )}

      {verificationMode === 'express' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Les contrôles indispensables</h2>
                <p className="text-xs text-slate-500 mt-1">Renseignez ces éléments pour obtenir une décision exploitable immédiatement.</p>
              </div>
              <span className="text-[11px] font-bold text-[#0F5C4D] bg-[#ECF6F3] rounded-full px-2.5 py-1 whitespace-nowrap">1 à 2 min</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">Produit précédent (N-1)</span>
                <select
                  value={prevId}
                  onChange={(e) => setPrevId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[44px]"
                >
                  {allPreviousProducts.map((p) => (
                    <option key={p.id} value={p.id}>[{p.category}] {p.name}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">Produit déclaré (N)</span>
                <select
                  value={declaredId}
                  onChange={(e) => setDeclaredId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[44px]"
                >
                  {DECLARED_PRODUCTS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">Type de contenant</span>
                <select
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[44px]"
                >
                  {(Object.keys(VEHICLE_TYPE_LABELS) as VehicleType[]).map((k) => <option key={k} value={k}>{VEHICLE_TYPE_LABELS[k].label}</option>)}
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">Niveau indiqué sur le bon</span>
                <select
                  value={appliedRegime}
                  onChange={(e) => setAppliedRegime(e.target.value as CleaningLevelCode)}
                  className="w-full px-3 py-2.5 text-sm font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[44px]"
                >
                  {APPLIED_REGIME_OPTIONS.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">N° certificat ECD / bon</span>
                <input
                  type="text"
                  value={ecdNumber}
                  onChange={(e) => setEcdNumber(e.target.value)}
                  placeholder="ex. ECD-2026-88412"
                  className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[44px]"
                />
              </label>
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-900">Preuve du lavage</p>
                  <p className="text-[11px] text-slate-500">Photo ou PDF conservé localement sur cet appareil.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => cameraInputRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-[#0F5C4D] hover:bg-[#0B463B] rounded-lg min-h-[40px]">
                    <Camera className="w-3.5 h-3.5" /> Photographier
                  </button>
                  <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg min-h-[40px]">
                    <Upload className="w-3.5 h-3.5" /> Importer
                  </button>
                </div>
              </div>
              <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)} />
              <input ref={fileInputRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)} />
              {certificateFile && <p className="text-xs text-emerald-700 font-semibold">✓ {certificateFile.name}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {quickCheckItems.map((item) => (
                <label key={item.label} className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50 text-xs">
                  <input type="checkbox" checked={item.checked} onChange={(e) => item.onChange(e.target.checked)} className="accent-[#0F5C4D]" />
                  <span className="text-slate-800">{item.label}</span>
                </label>
              ))}
            </div>

            <div className={`rounded-lg border p-3 text-xs ${
              expressHasBlockingIssue
                ? 'border-red-200 bg-red-50 text-red-900'
                : 'border-amber-200 bg-amber-50 text-amber-950'
            }`}>
              <p className="font-bold">
                {expressHasBlockingIssue ? 'Action immédiate requise' : 'Suite recommandée'}
              </p>
              {expressHasBlockingIssue ? (
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  {expressBlockingReasons.map((reason) => <li key={reason}>{reason}</li>)}
                </ul>
              ) : (
                <p className="mt-1.5">
                  Aucun écart immédiat. Ouvrez la vérification complète pour confirmer les exigences documentaires, EFTCO et allergènes.
                </p>
              )}
            </div>
          </section>

          <aside className="xl:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Ce que le mode express ne valide pas</h2>
              <p className="mt-1 text-xs text-slate-600">Le mode express sert à trier rapidement la réception. Il ne remplace pas l’audit final.</p>
            </div>
            <ul className="space-y-2 text-xs text-slate-700">
              <li>• Codes EFTCO réellement inscrits sur le certificat</li>
              <li>• Station, eau, exemplaires ECD et scellés</li>
              <li>• Contrôles allergènes et requalification LR1</li>
            </ul>
            <button type="button" onClick={() => setVerificationMode('complete')} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F5C4D] hover:underline">
              Ouvrir la vérification complète <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </aside>
        </div>
      )}

      {verificationMode === 'complete' && <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Colonne gauche : Saisie guidée en 4 étapes */}
        <div className="xl:col-span-7 space-y-5">
          {/* Étape 1 : Référentiels applicables */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                1. Référentiel(s) applicable(s) à la vérification
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {referentials.length} actif(s)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {REFERENTIAL_OPTIONS.map((ref) => {
                const active = referentials.includes(ref.id);
                return (
                  <button
                    key={ref.id}
                    type="button"
                    onClick={() => toggleReferential(ref.id)}
                    className={`text-left p-3 rounded-lg border transition-colors min-h-[68px] ${
                      active
                        ? 'bg-[#0F5C4D]/5 border-[#0F5C4D] text-slate-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold">{ref.short}</span>
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] font-bold ${
                          active
                            ? 'bg-[#0F5C4D] border-[#0F5C4D] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {active ? '✓' : ''}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      {ref.scope}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Étape 2 : Produit N-1, état et produit déclaré N */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                2. Matériel, précédent N-1 et produit déclaré N
              </h2>
              <button
                type="button"
                onClick={onOpenIdtfUpdates}
                className="text-xs font-medium text-[#0F5C4D] hover:underline"
              >
                + Ajouter un produit maj IDTF ({customProducts.length})
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">
                  Type de contenant
                </span>
                <select
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[44px]"
                >
                  {(Object.keys(VEHICLE_TYPE_LABELS) as VehicleType[]).map((k) => (
                    <option key={k} value={k}>
                      {VEHICLE_TYPE_LABELS[k].label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">
                  État avant lavage (GPH p.118)
                </span>
                <select
                  value={compartmentState}
                  onChange={(e) =>
                    setCompartmentState(e.target.value as CompartmentState)
                  }
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[44px]"
                >
                  {COMPARTMENT_STATES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 block">
                Chargement précédent (N-1) — {prevProduct.category}
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={prevSearch}
                  onChange={(e) => setPrevSearch(e.target.value)}
                  placeholder="Filtrer les produits (farine, colza, hydrocarbure, IDTF...)"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D]"
                />
              </div>
              <select
                value={prevId}
                onChange={(e) => setPrevId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[44px]"
              >
                {filteredPrevProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.category}] {p.name} ({p.idtfRegime})
                  </option>
                ))}
              </select>
              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span
                  className={`font-mono font-bold px-2 py-0.5 rounded border ${CATEGORY_META[prevProduct.category].badgeClass}`}
                >
                  {prevProduct.category}
                </span>
                <span>{prevProduct.family}</span>
                <span>·</span>
                <span className="text-slate-500">{prevProduct.source}</span>
                {prevProduct.allergens.length > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-amber-800 font-semibold">
                      Allergènes : {prevProduct.allergens.join(', ')}
                    </span>
                  </>
                )}
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">
                Produit déclaré à réceptionner / charger (N)
              </span>
              <select
                value={declaredId}
                onChange={(e) => setDeclaredId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[44px]"
              >
                {DECLARED_PRODUCTS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} — {d.group}
                  </option>
                ))}
              </select>
            </label>

            {validation.escalations.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1">
                <p className="text-xs font-bold text-amber-900">
                  Escalades appliquées automatiquement :
                </p>
                {validation.escalations.map((esc, idx) => (
                  <p key={idx} className="text-xs text-amber-900/90 leading-snug">
                    • {esc}
                  </p>
                ))}
              </div>
            )}
          </section>

          {/* Étape 3 : Capture du bon de lavage & informations transport */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              3. Bon de lavage / Certificat ECD présenté par le chauffeur
            </h2>

            {/* Capture photo mobile / import PDF */}
            <div className="border border-dashed border-slate-300 rounded-xl p-4 bg-slate-50/70 space-y-3">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
              />
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F5C4D] hover:bg-[#0B463B] rounded-lg transition-colors min-h-[44px]"
                >
                  <Camera className="w-4 h-4" />
                  Photographier le bon
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors min-h-[44px]"
                >
                  <Upload className="w-4 h-4" />
                  Importer photo / PDF
                </button>
                {certificateFile && (
                  <button
                    type="button"
                    onClick={() => handleFileSelected(null)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Retirer
                  </button>
                )}
              </div>

              {certificateFile ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Aperçu du bon de lavage"
                      className="w-28 h-20 object-cover rounded-lg border border-slate-200 bg-white"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-lg border border-slate-200 bg-white flex items-center justify-center">
                      <FileText className="w-7 h-7 text-[#0F5C4D]" />
                    </div>
                  )}
                  <div className="text-xs text-slate-700 space-y-0.5">
                    <p className="font-semibold text-slate-900 break-all">
                      {certificateFile.name}
                    </p>
                    <p className="text-slate-500 tabular-nums">
                      {(certificateFile.size / 1024).toFixed(0)} Ko · Stocké en local (IndexedDB) lors de l’enregistrement
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  La photo ou le PDF du bon reste exclusivement stocké sur cet appareil (aucun envoi vers un serveur externe).
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  N° certificat ECD / Bon
                </span>
                <input
                  type="text"
                  value={ecdNumber}
                  onChange={(e) => setEcdNumber(e.target.value)}
                  placeholder="ex: ECD-2026-88412"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[42px]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  Date du lavage
                </span>
                <input
                  type="date"
                  value={washDate}
                  onChange={(e) => setWashDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[42px]"
                />
              </label>
              <label className="block space-y-1 sm:col-span-2 lg:col-span-1">
                <span className="text-xs font-semibold text-slate-700">
                  Qualité de l’eau utilisée
                </span>
                <select
                  value={waterQuality}
                  onChange={(e) => setWaterQuality(e.target.value as WaterQuality)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[42px]"
                >
                  <option value="potable">Eau potable</option>
                  <option value="eau_propre_csna">Eau propre CSNA (Annexe 10)</option>
                  <option value="non_applicable">Non applicable (sec)</option>
                </select>
              </label>

              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs font-semibold text-slate-700">
                  Station de lavage
                </span>
                <input
                  type="text"
                  value={washStationName}
                  onChange={(e) => setWashStationName(e.target.value)}
                  placeholder="Nom et ville de la station"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[42px]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  N° plombs / scellés
                </span>
                <input
                  type="text"
                  value={sealNumbers}
                  onChange={(e) => setSealNumbers(e.target.value)}
                  placeholder="ex: PL-90412, PL-90413"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[42px]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={washStationCertified}
                  onChange={(e) => setWashStationCertified(e.target.checked)}
                  className="mt-0.5 accent-[#0F5C4D]"
                />
                <span className="text-slate-700">
                  Station évaluée <strong>EFTCO Food</strong> ou certifiée{' '}
                  <strong>ISO 22000</strong> (ICPE 2795)
                </span>
              </label>
              <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ecdCopiesVerified}
                  onChange={(e) => setEcdCopiesVerified(e.target.checked)}
                  className="mt-0.5 accent-[#0F5C4D]"
                />
                <span className="text-slate-700">
                  Certificat ECD en <strong>4 exemplaires</strong> (copie chargeur remise)
                </span>
              </label>
              <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sealsIntact}
                  onChange={(e) => setSealsIntact(e.target.checked)}
                  className="mt-0.5 accent-[#0F5C4D]"
                />
                <span className="text-slate-700">
                  Plombs / scellés présents et <strong>intacts</strong> à l’arrivée
                </span>
              </label>
              {vehicleType === 'citerne_liquide' && (
                <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-amber-200 bg-amber-50/60 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={citAlimVerified}
                    onChange={(e) => setCitAlimVerified(e.target.checked)}
                    className="mt-0.5 accent-[#0F5C4D]"
                  />
                  <span className="text-amber-950">
                    Mention <strong>« CIT ALIM »</strong> vérifiée sur la carte grise
                  </span>
                </label>
              )}
            </div>

            {/* Coordonnées véhicule / chauffeur */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
              <input
                type="text"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder="Nom chauffeur"
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 min-h-[40px]"
              />
              <input
                type="text"
                value={carrierName}
                onChange={(e) => setCarrierName(e.target.value)}
                placeholder="Transporteur"
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 min-h-[40px]"
              />
              <input
                type="text"
                value={vehiclePlate}
                onChange={(e) => setVehiclePlate(e.target.value)}
                placeholder="Immat. tracteur"
                className="px-3 py-2 text-xs font-mono uppercase bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 min-h-[40px]"
              />
              <input
                type="text"
                value={trailerId}
                onChange={(e) => setTrailerId(e.target.value)}
                placeholder="ID cuve / remorque"
                className="px-3 py-2 text-xs font-mono uppercase bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 min-h-[40px]"
              />
            </div>
          </section>

          {/* Étape 4 : Audit contradictoire du protocole appliqué */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              4. Protocole figurant réellement sur le bon & contrôles quai
            </h2>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">
                Niveau de lavage indiqué sur le bon présenté
              </span>
              <select
                value={appliedRegime}
                onChange={(e) =>
                  setAppliedRegime(e.target.value as CleaningLevelCode)
                }
                className="w-full px-3 py-2.5 text-sm font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25 focus:border-[#0F5C4D] min-h-[44px]"
              >
                {APPLIED_REGIME_OPTIONS.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>

            {/* Checklist codes EFTCO */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  Codes EFTCO cochés sur le certificat ({eftcoApplied.length})
                </span>
                {validation.requiredEftcoCodes.length > 0 && (
                  <button
                    type="button"
                    onClick={selectAllRequiredCodes}
                    className="text-xs font-semibold text-[#0F5C4D] hover:underline"
                  >
                    Tout cocher les {validation.requiredEftcoCodes.length} requis
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {applicableEftcoCodes.map((c) => {
                  const isRequired = validation.requiredEftcoCodes.includes(c.code);
                  const checked = eftcoApplied.includes(c.code);
                  return (
                    <label
                      key={c.code}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-emerald-50/60 border-emerald-300'
                          : isRequired
                          ? 'bg-amber-50/50 border-amber-300'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleEftcoCode(c.code)}
                        className="mt-0.5 accent-[#0F5C4D]"
                      />
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-slate-900">
                            {c.code}
                          </span>
                          {isRequired && !checked && (
                            <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wide">
                              Requis
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 leading-snug">
                          {c.label}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* LR1 & Allergènes */}
            {validation.requiredRegime === 'E' && (
              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-orange-300 bg-orange-50 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={lr1ReleaseAttached}
                  onChange={(e) => setLr1ReleaseAttached(e.target.checked)}
                  className="mt-0.5 accent-[#0F5C4D]"
                />
                <span className="text-orange-950">
                  <strong>Procédure E (LR1) :</strong> Attestation de requalification, bordereaux d’analyses labo (&lt; 10 UFC/cm², absence Salmonelles / 25 mL ou contaminant) et libération inspecteur indépendant vérifiés.
                </span>
              </label>
            )}

            {validation.allergenAlert.triggered && (
              <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/70 space-y-2.5">
                <p className="text-xs font-bold text-amber-950">
                  Contrôle allergènes requis ({validation.allergenAlert.crossAllergens.join(', ')})
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={allergenControl}
                    onChange={(e) =>
                      setAllergenControl(e.target.value as AllergenControlStatus)
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-amber-300 rounded-lg focus:outline-none min-h-[40px]"
                  >
                    {ALLERGEN_CONTROL_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={allergenLabOrKit}
                    onChange={(e) => setAllergenLabOrKit(e.target.value)}
                    placeholder="Kit ou labo (ex: Neogen Gluten / Eurofins)"
                    className="w-full px-3 py-2 text-xs bg-white border border-amber-300 rounded-lg focus:outline-none min-h-[40px]"
                  />
                </div>
              </div>
            )}

            {/* Contrôles physiques terrain */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
              <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={visualCheckOk}
                  onChange={(e) => setVisualCheckOk(e.target.checked)}
                  className="accent-[#0F5C4D]"
                />
                <span className="text-slate-800">Contrôle visuel propre (T01)</span>
              </label>
              <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={olfactoryCheckOk}
                  onChange={(e) => setOlfactoryCheckOk(e.target.checked)}
                  className="accent-[#0F5C4D]"
                />
                <span className="text-slate-800">Absence d’odeur / flair (T01)</span>
              </label>
              <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={noLeakOk}
                  onChange={(e) => setNoLeakOk(e.target.checked)}
                  className="accent-[#0F5C4D]"
                />
                <span className="text-slate-800">Absence de fuite hydraulique / carburant</span>
              </label>
              <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={foreignBodyCheckOk}
                  onChange={(e) => setForeignBodyCheckOk(e.target.checked)}
                  className="accent-[#0F5C4D]"
                />
                <span className="text-slate-800">Absence d’insectes / corps étrangers</span>
              </label>
            </div>
          </section>
        </div>

        {/* Colonne droite : Rapport d'audit contradictoire en temps réel */}
        <aside className="xl:col-span-5 space-y-5 xl:sticky xl:top-6">
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#0F5C4D]" />
                <h2 className="text-sm font-bold text-slate-900">
                  Résultat de l’audit contradictoire
                </h2>
              </div>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded border ${finalDecisionMeta.className}`}
              >
                {finalDecisionMeta.short}
              </span>
            </div>

            <div className="p-5 space-y-4">
              {/* Résumé protocole requis */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-600">
                    Protocole minimal exigé
                  </span>
                  <span
                    className={`font-mono text-xs font-bold px-2 py-0.5 rounded border ${getRegimeBadgeClass(
                      validation.requiredRegime
                    )}`}
                  >
                    {validation.requiredRegime}
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-snug">
                  {validation.summary}
                </p>
                <p className="text-[11px] text-slate-500">
                  Eau requise : {validation.waterRequirement}
                </p>
              </div>

              {/* Points d'audit */}
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {audit.findings.map((f) => (
                  <div
                    key={f.id}
                    className={`p-3 rounded-lg border text-xs space-y-1 ${
                      f.severity === 'bloquant'
                        ? 'bg-red-50/70 border-red-200'
                        : f.severity === 'majeur'
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-emerald-50/50 border-emerald-200'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {f.severity === 'bloquant' ? (
                        <XCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                      ) : f.severity === 'majeur' ? (
                        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-bold text-slate-900 leading-snug">
                          {f.title}
                        </p>
                        <p className="text-[11px] text-slate-600 leading-snug">
                          {f.detail}
                        </p>
                        <p className="text-[10px] font-mono text-slate-500">
                          Réf. {f.referential}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Étapes techniques du protocole requis */}
              {validation.requiredRegime !== 'INTERDIT' &&
                validation.requiredRegime !== 'AUCUN' && (
                  <details className="border-t border-slate-100 pt-3">
                    <summary className="text-xs font-semibold text-slate-700 cursor-pointer hover:text-[#0F5C4D]">
                      Voir les étapes techniques attendues (Niveau{' '}
                      {validation.requiredRegime})
                    </summary>
                    <ol className="mt-2 space-y-1.5 text-[11px] text-slate-600 list-decimal pl-4">
                      {validation.steps.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ol>
                  </details>
                )}

              {/* Décision opérateur & signature locale */}
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700">
                      Décision finale
                    </span>
                    <select
                      value={decisionOverride}
                      onChange={(e) =>
                        setDecisionOverride(
                          e.target.value as ReceptionDecision | 'AUTO'
                        )
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none min-h-[40px]"
                    >
                      <option value="AUTO">
                        Auto ({getDecisionMeta(audit.verdict).short})
                      </option>
                      <option value="CONFORME">Forcer : Conforme</option>
                      <option value="SOUS_RESERVE">Forcer : Sous réserve</option>
                      <option value="REFUSE">Forcer : Refusé</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700">
                      Contrôleur quai
                    </span>
                    <input
                      type="text"
                      value={inspectorName}
                      onChange={(e) => setInspectorName(e.target.value)}
                      placeholder="Votre nom"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none min-h-[40px]"
                    />
                  </label>
                </div>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observations complémentaires (anomalie plomb, dérogation motivée, relavage demandé...)"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25"
                />
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-[#0F5C4D] hover:bg-[#0B463B] disabled:opacity-60 rounded-lg transition-colors min-h-[46px]"
                >
                  <Save className="w-4 h-4" />
                  {saving
                    ? 'Enregistrement local...'
                    : 'Archiver cette vérification sur cet appareil'}
                </button>
              </div>
            </div>
          </section>

          {/* Rappel rapide niveaux */}
          {isTank && (
            <section className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5 text-xs text-slate-600">
              <p className="font-bold text-slate-800">
                Rappel citernes alimentaires (FNTR / APLICA 2022)
              </p>
              <p>
                {CLEANING_LEVEL_SPECS.find((s) => s.level === 'C')?.summary}{' '}
                Séchage P30/E35 requis sur pulvérulents ; lavage pompe E65 et mention{' '}
                <span className="font-mono font-semibold text-slate-900">
                  CIT ALIM
                </span>{' '}
                requis sur liquides.
              </p>
            </section>
          )}
        </aside>
      </div>}
    </div>
  );
}
