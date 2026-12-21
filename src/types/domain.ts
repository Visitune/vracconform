export type RiskCategory = 'LR0' | 'LR1' | 'LR2' | 'LR3' | 'LR4';

export type ReferentialId = 'GPH' | 'IDTF' | 'FNTR_APLICA' | 'ALLERGENES_UE';

export type VehicleType =
  | 'benne_cerealiere'
  | 'citerne_pulverulent'
  | 'citerne_liquide'
  | 'benne_fond_mouvant'
  | 'wagon_peniche_conteneur';

export type CompartmentState =
  | 'propre'
  | 'residus'
  | 'residus_apres_sec'
  | 'residus_odeur_apres_eau';

export type CleaningLevelCode =
  | 'AUCUN'
  | 'A'
  | 'B'
  | 'C'
  | 'D'
  | 'A+D'
  | 'B+D'
  | 'C+D'
  | 'E'
  | 'INTERDIT';

export type WaterQuality = 'potable' | 'eau_propre_csna' | 'non_applicable';

export type AllergenControlStatus =
  | 'non_requis'
  | 'validation_procede'
  | 'kit_rapide_negatif'
  | 'analyse_labo_conforme'
  | 'en_attente'
  | 'non_conforme';

export type ReceptionDecision = 'CONFORME' | 'SOUS_RESERVE' | 'REFUSE';

export type RiskNature =
  | 'biologique'
  | 'chimique'
  | 'physique'
  | 'allergene'
  | 'hydrocarbure'
  | 'radioactif'
  | 'neutre';

export interface ProductEntry {
  id: string;
  name: string;
  family: string;
  category: RiskCategory;
  riskNatures: RiskNature[];
  allergens: string[];
  idtfRegime: string;
  mandatoryDetergent?: boolean;
  isSpecificRegime?: boolean;
  source: string;
  notes?: string;
}

export interface DeclaredProductEntry {
  id: string;
  name: string;
  group: string;
  destination: 'alimentation_humaine' | 'alimentation_animale' | 'regime_specifique' | 'industrie';
  allergens: string[];
  strictAllergenFree?: boolean;
  dedicatedCircuitRecommended?: boolean;
  notes: string;
}

export interface EftcoCodeInfo {
  code: string;
  label: string;
  zone:
    | 'cuve'
    | 'ouvertures'
    | 'air'
    | 'flexibles'
    | 'accessoires'
    | 'sechage'
    | 'controle'
    | 'plombage';
  vehicleApplicability: VehicleType[];
  description: string;
  keyCheck: string;
}

export interface CleaningLevelSpec {
  level: 'A' | 'B' | 'C' | 'D' | 'E';
  title: string;
  shortLabel: string;
  summary: string;
  steps: string[];
  waterRequirement: string;
  documentation: string;
  colorClass: string;
}

export interface ValidationResult {
  status: 'AUTORISE' | 'REQUALIFICATION' | 'INTERDIT';
  requiredRegime: CleaningLevelCode;
  baseRegime: CleaningLevelCode;
  escalations: string[];
  requiredEftcoCodes: string[];
  steps: string[];
  verifications: string[];
  allergenAlert: {
    triggered: boolean;
    crossAllergens: string[];
    recommendation: string;
  };
  documentationRequired: string[];
  waterRequirement: string;
  summary: string;
  lr1RiskProfile?: 'biologique' | 'chimique_physique' | 'mixte';
}

export interface AuditFinding {
  id: string;
  severity: 'bloquant' | 'majeur' | 'ok';
  referential: string;
  title: string;
  detail: string;
}

export interface CertificateAuditResult {
  verdict: ReceptionDecision;
  findings: AuditFinding[];
  missingEftcoCodes: string[];
  regimeSufficient: boolean;
  blockingCount: number;
  warningCount: number;
  passedCount: number;
}

export interface ReceptionRecord {
  id: string;
  reference: string;
  arrivalDate: string;
  savedAtIso: string;
  referentials: ReferentialId[];
  driverName: string;
  carrierName: string;
  vehiclePlate: string;
  trailerId: string;
  vehicleType: VehicleType;
  previousProductId: string;
  previousProductName: string;
  previousCategory: RiskCategory;
  compartmentState: CompartmentState;
  declaredProductId: string;
  declaredProductName: string;
  requiredRegime: CleaningLevelCode;
  appliedRegime: CleaningLevelCode;
  eftcoCodesRequired: string[];
  eftcoCodesApplied: string[];
  washStationName: string;
  washStationCertified: boolean;
  ecdNumber: string;
  ecdCopiesVerified: boolean;
  citAlimVerified: boolean;
  washDate: string;
  sealNumbers: string;
  sealsIntact: boolean;
  waterQuality: WaterQuality;
  visualCheckOk: boolean;
  olfactoryCheckOk: boolean;
  noLeakOk: boolean;
  foreignBodyCheckOk: boolean;
  lr1ReleaseAttached: boolean;
  allergenControl: AllergenControlStatus;
  allergenLabOrKit: string;
  hasCertificateFile: boolean;
  certificateFileName: string;
  certificateFileMime: string;
  certificateFileSize: number;
  autoVerdict: ReceptionDecision;
  decision: ReceptionDecision;
  auditFindings: AuditFinding[];
  notes: string;
  inspectorName: string;
}

export type AppRoute =
  | 'verify'
  | 'archive'
  | 'idtf_updates'
  | 'techniques'
  | 'catalog'
  | 'allergens';

export interface IdtfAttachment {
  kind: 'new_products' | 'modifications' | 'document';
  label: string;
  url: string;
}

export interface IdtfNewsletter {
  id: string;
  title: string;
  url: string;
  publishedDate: string;
  isoDate: string;
  summary: string;
  attachments: IdtfAttachment[];
}

export interface IdtfCustomProduct {
  id: string;
  idtfCode: string;
  name: string;
  family: string;
  category: RiskCategory;
  idtfRegime: string;
  mandatoryDetergent: boolean;
  allergens: string[];
  mandatoryFrom: string;
  sourceRef: string;
  notes: string;
  addedAtIso: string;
}

