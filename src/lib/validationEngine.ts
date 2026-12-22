import {
  AllergenControlStatus,
  AuditFinding,
  CertificateAuditResult,
  CleaningLevelCode,
  CompartmentState,
  DeclaredProductEntry,
  ProductEntry,
  ReceptionDecision,
  ReferentialId,
  ValidationResult,
  VehicleType,
  WaterQuality,
} from '../types/domain';
import { CLEANING_LEVEL_SPECS } from '../data/referenceData';

export const REFERENTIAL_OPTIONS: {
  id: ReferentialId;
  short: string;
  title: string;
  scope: string;
}[] = [
  {
    id: 'GPH',
    short: 'GPH Annexe 9',
    title: 'GPH Céréales, Oléagineux & Protéagineux (Août 2011)',
    scope: 'Catégories LR0–LR4, séquences A à E, qualité eau propre CSNA (Annexe 10) et contrôles réception.',
  },
  {
    id: 'IDTF',
    short: 'ICRT / IDTF',
    title: 'ICRT — International Database Transport for Feed',
    scope: 'Alimentation animale : régimes minimaux A–D, produits non référencés interdits, libération indépendante LR1.',
  },
  {
    id: 'FNTR_APLICA',
    short: 'FNTR / APLICA',
    title: 'Guide Citernes Vrac Alimentaires (26 juillet 2022)',
    scope: 'Codes EFTCO détaillés, station EFTCO Food / ISO 22000, ECD 4 exemplaires, eau potable, CIT ALIM et plombage E90.',
  },
  {
    id: 'ALLERGENES_UE',
    short: 'Allergènes UE',
    title: 'Règlement (UE) n° 1169/2011 & Recommandation APLICA',
    scope: '14 allergènes majeurs : escalade détergent C, validation procédé ou test kit/labo sur eau de rinçage.',
  },
];

// Hiérarchie stricte de sévérité des régimes de lavage
const REGIME_RANK: Record<CleaningLevelCode, { wash: number; disinfected: boolean; special?: 'E' | 'INTERDIT' }> = {
  AUCUN: { wash: 0, disinfected: false },
  A: { wash: 1, disinfected: false },
  B: { wash: 2, disinfected: false },
  C: { wash: 3, disinfected: false },
  D: { wash: 0, disinfected: true },
  'A+D': { wash: 1, disinfected: true },
  'B+D': { wash: 2, disinfected: true },
  'C+D': { wash: 3, disinfected: true },
  E: { wash: 4, disinfected: true, special: 'E' },
  INTERDIT: { wash: 99, disinfected: true, special: 'INTERDIT' },
};

export function isRegimeSufficient(
  applied: CleaningLevelCode,
  required: CleaningLevelCode
): boolean {
  if (required === 'INTERDIT') return false;
  if (required === 'E') return applied === 'E';
  if (applied === 'INTERDIT') return false;
  if (applied === 'E') return true;
  const req = REGIME_RANK[required];
  const app = REGIME_RANK[applied];
  const washOk = app.wash >= req.wash;
  const disOk = !req.disinfected || app.disinfected;
  return washOk && disOk;
}

function getBaseRegimeFromGph(
  prev: ProductEntry,
  state: CompartmentState
): CleaningLevelCode {
  if (prev.category === 'LR0') return 'INTERDIT';
  if (prev.category === 'LR1') return 'E';

  if (prev.category === 'LR2') {
    if (state === 'propre') return 'A+D';
    if (state === 'residus_odeur_apres_eau') return 'C+D';
    return 'B+D';
  }

  if (prev.category === 'LR3') {
    if (prev.mandatoryDetergent) return 'C';
    if (state === 'residus_odeur_apres_eau') return 'C';
    return 'B';
  }

  // LR4 — Produits neutres
  if (state === 'propre') return 'AUCUN';
  if (state === 'residus') return 'A';
  if (state === 'residus_apres_sec') return 'B';
  return 'C';
}

function getGphSequenceReason(
  prev: ProductEntry,
  state: CompartmentState,
  regime: CleaningLevelCode
): string {
  if (prev.category !== 'LR4') return '';
  const stateLabel =
    state === 'propre'
      ? 'compartiment propre après déchargement'
      : state === 'residus'
      ? 'résidus après déchargement'
      : state === 'residus_apres_sec'
      ? 'résidus restant après nettoyage à sec'
      : 'résidus ou odeur après lavage à l’eau';
  const regimeLabel = regime === 'AUCUN' ? 'aucun lavage humide' : `niveau ${regime}`;
  return `GPH Annexe 9, tableau p.118 : LR4 + ${stateLabel} → ${regimeLabel}.`;
}

function escalateRegimeForDetergent(regime: CleaningLevelCode): CleaningLevelCode {
  if (regime === 'INTERDIT' || regime === 'E') return regime;
  if (regime === 'A+D' || regime === 'B+D' || regime === 'C+D') return 'C+D';
  return 'C';
}

function getRequiredEftcoCodes(
  regime: CleaningLevelCode,
  vehicleType: VehicleType,
  referentials: ReferentialId[]
): string[] {
  if (regime === 'INTERDIT') return [];

  const enforceFntr = referentials.includes('FNTR_APLICA');
  const isPowderTank = vehicleType === 'citerne_pulverulent';
  const isLiquidTank = vehicleType === 'citerne_liquide';

  if (!isPowderTank && !isLiquidTank) {
    if (regime === 'AUCUN' || regime === 'A') return ['T01'];
    const base = ['E78', 'T01'];
    if (enforceFntr && (vehicleType === 'benne_fond_mouvant' || vehicleType === 'wagon_peniche_conteneur')) {
      base.push('E90');
    }
    return base;
  }

  if (!enforceFntr) {
    return regime === 'AUCUN' ? ['T01'] : ['P01', 'E78', 'T01'];
  }

  if (regime === 'AUCUN') {
    return ['T01', 'E90'];
  }

  const codes = new Set<string>(['T01', 'E90']);

  if (regime !== 'A') {
    codes.add(regime === 'C' || regime === 'C+D' || regime === 'E' ? 'P10' : 'P01');
    codes.add('E78');
    codes.add('E79');
    codes.add('E56');
    codes.add('E57');
    codes.add('E58');
  }

  if (isPowderTank) {
    codes.add('P30');
    if (regime === 'C' || regime === 'B+D' || regime === 'C+D' || regime === 'E') {
      codes.add('E35');
    }
    if (regime !== 'A') {
      codes.add('E64');
      codes.add('E63');
      codes.add('E77');
      codes.add('E61');
      codes.add('E62');
      codes.add('E72');
    }
  }

  if (isLiquidTank && regime !== 'A') {
    codes.add('P10');
    codes.add('E65');
  }

  return Array.from(codes);
}

export function evaluateWashCompliance(
  prev: ProductEntry,
  state: CompartmentState,
  declared: DeclaredProductEntry,
  vehicleType: VehicleType,
  referentials: ReferentialId[] = ['GPH', 'IDTF', 'FNTR_APLICA', 'ALLERGENES_UE']
): ValidationResult {
  const activeRefs =
    referentials.length > 0 ? referentials : (['GPH'] as ReferentialId[]);
  const baseRegime = getBaseRegimeFromGph(prev, state);
  const escalations: string[] = [];

  const checkAllergens = activeRefs.includes('ALLERGENES_UE');
  const checkFntr = activeRefs.includes('FNTR_APLICA');
  const checkIdtf = activeRefs.includes('IDTF');

  const crossAllergens = prev.allergens.filter(
    (a) => !declared.allergens.includes(a)
  );
  const allergenTriggered =
    checkAllergens &&
    crossAllergens.length > 0 &&
    (declared.destination === 'alimentation_humaine' ||
      declared.destination === 'regime_specifique');

  let finalRegime: CleaningLevelCode = baseRegime;

  if (baseRegime === 'INTERDIT') {
    return {
      status: 'INTERDIT',
      requiredRegime: 'INTERDIT',
      baseRegime,
      escalations: [
        'Produit classé LR0 ou non référencé IDTF : aucune procédure de lavage ne permet la réaffectation.',
      ],
      requiredEftcoCodes: [],
      steps: [
        'Refuser immédiatement le chargement / la réception dans ce contenant.',
        'Isoler et notifier le transporteur et le responsable qualité.',
        'Exiger un contenant conforme avec historique des précédents à jour.',
      ],
      verifications: [
        'Conserver une preuve de refus (CMR / bon de livraison / photo du bon présenté).',
      ],
      allergenAlert: {
        triggered: false,
        crossAllergens: [],
        recommendation: 'Refus strict avant toute évaluation allergène.',
      },
      documentationRequired: ['Rapport de refus et non-conformité transport'],
      waterRequirement: 'Non applicable (refus)',
      summary: `Transport strictement interdit après « ${prev.name} » (${prev.category}).`,
    };
  }

  if (baseRegime === 'E') {
    const hasBio = prev.riskNatures.includes('biologique');
    const hasChem =
      prev.riskNatures.includes('chimique') ||
      prev.riskNatures.includes('hydrocarbure') ||
      prev.riskNatures.includes('physique');
    const lr1RiskProfile =
      hasBio && hasChem ? 'mixte' : hasBio ? 'biologique' : 'chimique_physique';

    const verifications = [
      'Inspection visuelle minutieuse après nettoyage (démontage des éléments pour bennes à fond mouvant).',
    ];
    if (hasBio) {
      verifications.push(
        'Prélèvements de surface : flore totale < 10 UFC/cm².',
        'Recherche de Salmonelles dans la dernière eau de rinçage : absence exigée dans 25 mL.'
      );
    }
    if (hasChem) {
      verifications.push(
        'Recherche analytique du contaminant lié au précédent dans la dernière eau de rinçage.'
      );
    }
    if (checkIdtf) {
      verifications.push('Validation / libération formelle par un inspecteur indépendant (exigence IDTF).');
    }

    return {
      status: 'REQUALIFICATION',
      requiredRegime: 'E',
      baseRegime,
      lr1RiskProfile,
      escalations: [
        `Requalification obligatoire (Procédure E) — risque ${
          lr1RiskProfile === 'mixte'
            ? 'biologique ET chimique (niveau C+D)'
            : lr1RiskProfile === 'biologique'
            ? 'biologique (niveau D précédé d’un lavage eau)'
            : 'chimique / physique (niveau C)'
        }.`,
      ],
      requiredEftcoCodes: getRequiredEftcoCodes('E', vehicleType, activeRefs),
      steps: [
        'Exécuter la requalification dans une station traitant les eaux résiduaires (ICPE 2795).',
        lr1RiskProfile === 'mixte'
          ? 'Appliquer un lavage détergent alimentaire suivi d’une désinfection (C+D).'
          : lr1RiskProfile === 'biologique'
          ? 'Appliquer un lavage à l’eau suivi d’une désinfection agréée contact alimentaire (B+D min.).'
          : 'Appliquer un lavage au détergent agréé contact alimentaire avec rinçage abondant (C).',
        'Effectuer un séchage complet et un contrôle visuel contradictoire avant prélèvement.',
        'Attendre les bordereaux conformes du laboratoire et l’attestation signée avant chargement.',
      ],
      verifications,
      allergenAlert: {
        triggered: allergenTriggered,
        crossAllergens,
        recommendation: allergenTriggered
          ? `Vigilance additionnelle allergènes : ${crossAllergens.join(', ')}.`
          : 'Couvert par la procédure de requalification E.',
      },
      documentationRequired: [
        'Attestation officielle de requalification + bordereaux d’analyses laboratoire joints',
        ...(checkIdtf ? ['Libération par inspecteur indépendant (ICRT/IDTF)'] : []),
        ...(checkFntr && vehicleType.includes('citerne')
          ? ['Certificat ECD (4 ex.) avec numéros de plombs/scellés']
          : ['Carnet de route mis à jour']),
      ],
      waterRequirement: 'Eau potable obligatoire + analyse de la dernière eau de rinçage',
      summary: `Requalification Procédure E indispensable après « ${prev.name} » (LR1).`,
    };
  }

  if (prev.mandatoryDetergent && baseRegime !== 'C' && baseRegime !== 'C+D') {
    finalRegime = escalateRegimeForDetergent(finalRegime);
    escalations.push(
      'Matières grasses ou résidus chimiques : niveau C (détergent alimentaire) systématique.'
    );
  }

  if (allergenTriggered) {
    if (finalRegime === 'AUCUN' || finalRegime === 'A' || finalRegime === 'B') {
      finalRegime = 'C';
    } else if (finalRegime === 'A+D' || finalRegime === 'B+D') {
      finalRegime = 'C+D';
    }
    escalations.push(
      `Allergènes majeurs UE 1169/2011 dans N-1 absents de N (${crossAllergens.join(
        ', '
      )}) : escalade au détergent alimentaire (niveau C) + preuve allergène.`
    );
  }

  if (
    declared.destination === 'regime_specifique' &&
    (finalRegime === 'AUCUN' || finalRegime === 'A')
  ) {
    finalRegime = declared.dedicatedCircuitRecommended ? 'B' : 'A';
    escalations.push(
      declared.dedicatedCircuitRecommended
        ? 'Semences certifiées (GPH Chap. II §7) : circuit dédié réglementairement obligatoire.'
        : 'Régime spécifique (BIO / sans allergène) : séparation physique et nettoyage renforcé.'
    );
  }

  if (vehicleType === 'citerne_liquide' && finalRegime === 'A') {
    finalRegime = 'B';
    escalations.push('Citerne liquide : un lavage humide avec rinçage intégral et pompe (E65) est requis.');
  }

  const primaryLevel =
    finalRegime === 'AUCUN'
      ? 'A'
      : finalRegime.includes('D')
      ? 'D'
      : (finalRegime as 'A' | 'B' | 'C');
  const levelSpec = CLEANING_LEVEL_SPECS.find((l) => l.level === primaryLevel);

  const steps: string[] = [];
  if (finalRegime === 'AUCUN') {
    steps.push('Compartiment propre après précédent neutre (LR4).');
    steps.push('Contrôle visuel et olfactif contradictoire (T01) obligatoire avant déchargement/chargement.');
  } else {
    if (finalRegime.includes('C')) {
      steps.push(...CLEANING_LEVEL_SPECS.find((l) => l.level === 'C')!.steps);
    } else if (finalRegime.includes('B')) {
      steps.push(...CLEANING_LEVEL_SPECS.find((l) => l.level === 'B')!.steps);
    } else if (finalRegime.includes('A')) {
      steps.push(...CLEANING_LEVEL_SPECS.find((l) => l.level === 'A')!.steps);
    }
    if (finalRegime.includes('D')) {
      steps.push(...CLEANING_LEVEL_SPECS.find((l) => l.level === 'D')!.steps.slice(1));
    }
  }

  const verifications = [
    'Contrôle visuel et olfactif : absence de flair, résidus, insectes ou corps étrangers (T01).',
    'Absence de fuite hydraulique ou carburant sur le véhicule.',
  ];
  if (checkFntr && vehicleType === 'citerne_pulverulent') {
    verifications.push('Séchage complet (P30/E35), lignes d’air (E63/E64) et plombage E90.');
  }
  if (checkFntr && vehicleType === 'citerne_liquide') {
    verifications.push('Mention CIT ALIM sur carte grise, lavage pompe (E65) et plombage E90.');
  }
  if (allergenTriggered) {
    verifications.push(
      `Contrôle allergène (${crossAllergens.join(', ')}) : validation procédé, test kit rapide ou analyse labo.`
    );
  }

  const documentationRequired: string[] = [];
  if (finalRegime === 'AUCUN' || finalRegime === 'A') {
    documentationRequired.push('Carnet de route mentionnant le précédent chargement (N-1).');
  } else {
    documentationRequired.push('Bon de lavage détaillant ID véhicule, date/lieu, produit N-1 et protocole.');
  }
  if (checkFntr && (vehicleType === 'citerne_pulverulent' || vehicleType === 'citerne_liquide')) {
    documentationRequired.push(
      'Certificat ECD (4 exemplaires) avec numéros de plombs/scellés.',
      'Station évaluée EFTCO Food ou certifiée ISO 22000 (ICPE 2795).'
    );
  }

  const waterRequirement =
    finalRegime === 'AUCUN' || finalRegime === 'A'
      ? 'Sans eau (nettoyage à sec)'
      : checkFntr && (vehicleType === 'citerne_pulverulent' || vehicleType === 'citerne_liquide')
      ? 'Eau potable obligatoire (FNTR/APLICA §3)'
      : levelSpec?.waterRequirement ?? 'Eau potable ou eau propre CSNA';

  const gphSequenceReason = getGphSequenceReason(prev, state, baseRegime);

  return {
    status: 'AUTORISE',
    requiredRegime: finalRegime,
    baseRegime,
    escalations,
    requiredEftcoCodes: getRequiredEftcoCodes(finalRegime, vehicleType, activeRefs),
    steps,
    verifications,
    allergenAlert: {
      triggered: allergenTriggered,
      crossAllergens,
      recommendation: allergenTriggered
        ? `Allergènes majeurs détectés (${crossAllergens.join(
            ', '
          )}). Exiger un procédé validé ou vérifier par kit rapide (3M, Neogen, Grosseron, Libios, Romer Labs) ou analyse labo (ELISA/PCR/HPLC).`
        : 'Aucune incompatibilité allergène majeure détectée entre N-1 et N.',
    },
    documentationRequired,
    waterRequirement,
    summary: gphSequenceReason
      ? `${gphSequenceReason}${
          finalRegime !== baseRegime
            ? ` Escalade complémentaire appliquée : niveau ${finalRegime}.`
            : ''
        }`
      : finalRegime === 'AUCUN'
      ? 'Aucun lavage humide requis — contrôle visuel et olfactif (T01) obligatoire.'
      : `Séquence minimale requise : Niveau ${finalRegime}.`,
  };
}

export interface CertificateAuditInput {
  referentials: ReferentialId[];
  vehicleType: VehicleType;
  validation: ValidationResult;
  appliedRegime: CleaningLevelCode;
  eftcoCodesApplied: string[];
  ecdNumber: string;
  washStationName: string;
  washStationCertified: boolean;
  ecdCopiesVerified: boolean;
  citAlimVerified: boolean;
  sealNumbers: string;
  sealsIntact: boolean;
  waterQuality: WaterQuality;
  visualCheckOk: boolean;
  olfactoryCheckOk: boolean;
  noLeakOk: boolean;
  foreignBodyCheckOk: boolean;
  lr1ReleaseAttached: boolean;
  allergenControl: AllergenControlStatus;
  hasCertificateFile: boolean;
}

export function auditWashingCertificate(
  input: CertificateAuditInput
): CertificateAuditResult {
  const findings: AuditFinding[] = [];
  const req = input.validation.requiredRegime;
  const refs = input.referentials;
  const isTank =
    input.vehicleType === 'citerne_pulverulent' ||
    input.vehicleType === 'citerne_liquide';
  const checkFntr = refs.includes('FNTR_APLICA');
  const checkAllergens = refs.includes('ALLERGENES_UE');
  const checkIdtf = refs.includes('IDTF');

  // 1. Produit interdit LR0 / non listé IDTF
  if (req === 'INTERDIT') {
    findings.push({
      id: 'lr0_block',
      severity: 'bloquant',
      referential: checkIdtf ? 'GPH / IDTF' : 'GPH Annexe 9',
      title: 'Précédent N-1 interdit (LR0 ou non référencé)',
      detail: 'Aucun bon de lavage ne peut requalifier ce contenant. Refus immédiat obligatoire.',
    });
    return {
      verdict: 'REFUSE',
      findings,
      missingEftcoCodes: [],
      regimeSufficient: false,
      blockingCount: 1,
      warningCount: 0,
      passedCount: 0,
    };
  }

  // 2. Comparaison niveau de lavage appliqué vs niveau requis
  const regimeSufficient = isRegimeSufficient(input.appliedRegime, req);
  if (!regimeSufficient) {
    findings.push({
      id: 'regime_gap',
      severity: 'bloquant',
      referential: 'GPH / IDTF',
      title: `Protocole insuffisant sur le bon (indiqué : ${input.appliedRegime} · exigé : ${req})`,
      detail:
        req === 'E'
          ? 'Un précédent LR1 exige une requalification formelle Procédure E, non un simple lavage standard.'
          : `Le bon de lavage présenté ne couvre pas le niveau minimal ${req}. Exiger un nouveau lavage conforme avant déchargement/chargement.`,
    });
  } else {
    findings.push({
      id: 'regime_ok',
      severity: 'ok',
      referential: 'GPH / IDTF',
      title: `Niveau de lavage conforme (appliqué : ${input.appliedRegime} ≥ exigé : ${req})`,
      detail: 'La séquence figurant sur le bon respecte le minimum réglementaire calculé.',
    });
  }

  // 3. Requalification LR1 : attestation + analyses libératoires
  if (req === 'E') {
    if (!input.lr1ReleaseAttached) {
      findings.push({
        id: 'lr1_release',
        severity: 'bloquant',
        referential: checkIdtf ? 'GPH Annexe 9 / IDTF' : 'GPH Annexe 9',
        title: 'Attestation de requalification & analyses labo manquantes',
        detail:
          'Joindre les bordereaux d’analyses (< 10 UFC/cm², absence Salmonelles / 25 mL ou contaminant chimique) et la libération d’inspecteur indépendant.',
      });
    } else {
      findings.push({
        id: 'lr1_release_ok',
        severity: 'ok',
        referential: 'GPH / IDTF',
        title: 'Attestation Procédure E & analyses vérifiées',
        detail: 'La requalification est appuyée par les résultats analytiques requis.',
      });
    }
  }

  // 4. Codes EFTCO requis vs cochés sur le bon
  const missingEftcoCodes = input.validation.requiredEftcoCodes.filter(
    (code) => !input.eftcoCodesApplied.includes(code)
  );
  if (missingEftcoCodes.length > 0 && req !== 'AUCUN') {
    findings.push({
      id: 'eftco_missing',
      severity: checkFntr && isTank ? 'bloquant' : 'majeur',
      referential: 'FNTR / APLICA EFTCO',
      title: `Codes EFTCO manquants sur le bon : ${missingEftcoCodes.join(', ')}`,
      detail: isTank
        ? 'Les points critiques citerne (lignes d’air, joints, séchage E35, flexibles, pompe ou plombage E90) doivent tous apparaître sur le certificat ECD.'
        : 'Vérifier la réalisation manuelle des opérations correspondantes sur le compartiment.',
    });
  } else if (input.validation.requiredEftcoCodes.length > 0) {
    findings.push({
      id: 'eftco_ok',
      severity: 'ok',
      referential: 'FNTR / APLICA EFTCO',
      title: `Tous les codes EFTCO requis sont présents (${input.validation.requiredEftcoCodes.length}/${input.validation.requiredEftcoCodes.length})`,
      detail: `Codes validés : ${input.validation.requiredEftcoCodes.join(', ')}.`,
    });
  }

  // 5. Exigences documentaires FNTR / APLICA sur citernes & lavages B/C/D/E
  if (req !== 'AUCUN' && req !== 'A') {
    if (!input.ecdNumber.trim()) {
      findings.push({
        id: 'ecd_number',
        severity: checkFntr && isTank ? 'majeur' : 'majeur',
        referential: 'FNTR / APLICA / GPH',
        title: 'Numéro de certificat ECD / bon de lavage absent',
        detail: 'Un lavage de niveau B, C, D ou E exige un enregistrement traçable numéroté.',
      });
    }
    if (checkFntr && isTank) {
      if (!input.washStationCertified) {
        findings.push({
          id: 'station_cert',
          severity: 'majeur',
          referential: 'FNTR / APLICA §3',
          title: 'Station non confirmée EFTCO Food / ISO 22000',
          detail: 'Les stations alimentaires doivent disposer d’une étude HACCP, évaluation EFTCO Food ou certification ISO 22000 (ICPE 2795).',
        });
      }
      if (!input.ecdCopiesVerified) {
        findings.push({
          id: 'ecd_copies',
          severity: 'majeur',
          referential: 'FNTR / APLICA Chap. IV',
          title: 'Conformité des exemplaires ECD non confirmée',
          detail: 'Le certificat ECD doit être émis en 4 exemplaires (dont 1 remis au chargeur).',
        });
      }
      if (!input.sealNumbers.trim() || !input.sealsIntact) {
        findings.push({
          id: 'seals_check',
          severity: 'majeur',
          referential: 'FNTR / APLICA Chap. V',
          title: 'Plombage absent, non reporté ou non intact',
          detail: 'Les numéros de scellés (trous d’homme, vidange, coffre flexibles) doivent figurer sur l’ECD et être intacts à l’arrivée.',
        });
      }
      if (input.waterQuality === 'eau_propre_csna') {
        findings.push({
          id: 'water_potable',
          severity: 'majeur',
          referential: 'FNTR / APLICA §3',
          title: 'Eau potable obligatoire pour citerne alimentaire',
          detail: 'Le guide FNTR/APLICA impose l’eau potable (l’eau propre CSNA est tolérée pour bennes agricoles uniquement).',
        });
      }
    }
    if (input.vehicleType === 'citerne_liquide' && checkFntr && !input.citAlimVerified) {
      findings.push({
        id: 'cit_alim',
        severity: 'bloquant',
        referential: 'FNTR / APLICA Chap. II',
        title: 'Mention « CIT ALIM » non vérifiée sur carte grise',
        detail: 'Obligatoire pour tout transport vrac liquide destiné aux denrées alimentaires.',
      });
    }
  }

  // 6. Contrôle allergènes UE 1169/2011
  if (checkAllergens && input.validation.allergenAlert.triggered) {
    if (input.allergenControl === 'non_conforme') {
      findings.push({
        id: 'allergen_fail',
        severity: 'bloquant',
        referential: 'UE 1169/2011',
        title: 'Traces d’allergènes détectées (non conforme)',
        detail: `Contamination croisée avérée (${input.validation.allergenAlert.crossAllergens.join(', ')}). Refuser et relaver.`,
      });
    } else if (input.allergenControl === 'non_requis' || input.allergenControl === 'en_attente') {
      findings.push({
        id: 'allergen_pending',
        severity: 'majeur',
        referential: 'UE 1169/2011',
        title: `Preuve allergène manquante ou en attente (${input.validation.allergenAlert.crossAllergens.join(', ')})`,
        detail: 'Fournir la validation de procédé, un test kit rapide négatif ou un rapport labo ELISA/PCR/HPLC.',
      });
    } else {
      findings.push({
        id: 'allergen_ok',
        severity: 'ok',
        referential: 'UE 1169/2011',
        title: 'Maîtrise allergène justifiée',
        detail: `Preuve validée (${input.allergenControl.replace(/_/g, ' ')}).`,
      });
    }
  }

  // 7. Contrôles physiques / organoleptiques sur place (GPH Chap. III & V)
  if (!input.visualCheckOk || !input.olfactoryCheckOk) {
    findings.push({
      id: 't01_fail',
      severity: 'bloquant',
      referential: 'GPH / EFTCO T01',
      title: 'Contrôle visuel ou olfactif non conforme',
      detail: 'Présence de résidus visibles ou d’odeur (flair). La définition EFTCO « propre » n’est pas satisfaite.',
    });
  } else {
    findings.push({
      id: 't01_ok',
      severity: 'ok',
      referential: 'GPH / EFTCO T01',
      title: 'Contrôle visuel et olfactif satisfaisant',
      detail: 'Aucune trace visible ni odeur anormale constatée à l’inspection.',
    });
  }

  if (!input.noLeakOk) {
    findings.push({
      id: 'leak_fail',
      severity: 'bloquant',
      referential: 'GPH Chap. V',
      title: 'Fuite hydraulique ou carburant constatée',
      detail: 'Risque de contamination chimique directe : refus jusqu’à remise en état.',
    });
  }
  if (!input.foreignBodyCheckOk) {
    findings.push({
      id: 'fb_fail',
      severity: 'bloquant',
      referential: 'GPH Chap. III',
      title: 'Présence d’insectes, nuisibles ou corps étrangers',
      detail: 'Nettoyage / désinsectisation obligatoire avant toute acceptation.',
    });
  }

  // 8. Preuve numérique (photo/PDF du bon conservé)
  if (!input.hasCertificateFile && req !== 'AUCUN') {
    findings.push({
      id: 'cert_file',
      severity: 'majeur',
      referential: 'Traçabilité BYOD',
      title: 'Photo ou scan du bon de lavage non encore joint',
      detail: 'Capturez le bon présenté par le chauffeur avec l’appareil photo ou importez son PDF pour archiver la preuve.',
    });
  } else if (input.hasCertificateFile) {
    findings.push({
      id: 'cert_file_ok',
      severity: 'ok',
      referential: 'Traçabilité BYOD',
      title: 'Bon de lavage (photo/PDF) joint et archivé',
      detail: 'La copie numérique est conservée localement dans l’archive de cet appareil.',
    });
  }

  const blockingCount = findings.filter((f) => f.severity === 'bloquant').length;
  const warningCount = findings.filter((f) => f.severity === 'majeur').length;
  const passedCount = findings.filter((f) => f.severity === 'ok').length;

  const verdict: ReceptionDecision =
    blockingCount > 0 ? 'REFUSE' : warningCount > 0 ? 'SOUS_RESERVE' : 'CONFORME';

  return {
    verdict,
    findings,
    missingEftcoCodes,
    regimeSufficient,
    blockingCount,
    warningCount,
    passedCount,
  };
}

export function getRegimeBadgeClass(regime: string): string {
  if (regime === 'INTERDIT') return 'bg-red-50 text-red-800 border-red-200';
  if (regime === 'E') return 'bg-orange-50 text-orange-800 border-orange-200';
  if (regime.includes('D')) return 'bg-amber-50 text-amber-800 border-amber-200';
  if (regime === 'C') return 'bg-amber-50 text-amber-800 border-amber-200';
  if (regime === 'B') return 'bg-sky-50 text-sky-800 border-sky-200';
  return 'bg-emerald-50 text-emerald-800 border-emerald-200';
}

export function getDecisionMeta(decision: ReceptionDecision) {
  switch (decision) {
    case 'CONFORME':
      return {
        label: 'Bon conforme',
        short: 'Conforme',
        className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      };
    case 'SOUS_RESERVE':
      return {
        label: 'Sous réserve',
        short: 'Sous réserve',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'REFUSE':
      return {
        label: 'Refusé / Écart bloquant',
        short: 'Refusé',
        className: 'bg-red-50 text-red-800 border-red-200',
      };
  }
}
