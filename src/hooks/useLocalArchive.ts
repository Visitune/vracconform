import { useCallback, useEffect, useState } from 'react';
import { ReceptionRecord } from '../types/domain';
import {
  deleteCertificateFile,
  getCertificateFile,
  saveCertificateFile,
} from '../lib/attachmentVault';
import { DECLARED_PRODUCTS, PREVIOUS_PRODUCTS } from '../data/referenceData';
import {
  auditWashingCertificate,
  evaluateWashCompliance,
} from '../lib/validationEngine';

const STORAGE_KEY = 'vracconform_byod_archive_v1';

function readArchive(): ReceptionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeArchive(items: ReceptionRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.error('Erreur sauvegarde locale:', err);
  }
}

export function useLocalArchive() {
  const [records, setRecords] = useState<ReceptionRecord[]>(() => readArchive());

  useEffect(() => {
    writeArchive(records);
  }, [records]);

  const saveRecord = useCallback(
    async (record: ReceptionRecord, certificateFile?: File | null) => {
      if (certificateFile) {
        await saveCertificateFile(record.id, certificateFile);
      }
      setRecords((prev) => {
        const exists = prev.some((r) => r.id === record.id);
        const next = exists
          ? prev.map((r) => (r.id === record.id ? record : r))
          : [record, ...prev];
        return next.sort((a, b) => {
          const cmp = b.arrivalDate.localeCompare(a.arrivalDate);
          if (cmp !== 0) return cmp;
          return b.savedAtIso.localeCompare(a.savedAtIso);
        });
      });
    },
    []
  );

  const deleteRecord = useCallback(async (id: string) => {
    await deleteCertificateFile(id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const clearAll = useCallback(async () => {
    for (const r of records) {
      await deleteCertificateFile(r.id);
    }
    setRecords([]);
  }, [records]);

  const seedDemoRecords = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);

    const buildDemo = (params: {
      id: string;
      reference: string;
      driverName: string;
      carrierName: string;
      vehiclePlate: string;
      trailerId: string;
      vehicleType: ReceptionRecord['vehicleType'];
      prevId: string;
      state: ReceptionRecord['compartmentState'];
      declId: string;
      refs: ReceptionRecord['referentials'];
      appliedRegime: ReceptionRecord['appliedRegime'];
      codes: string[];
      station: string;
      stationCert: boolean;
      ecd: string;
      ecdCopies: boolean;
      citAlim: boolean;
      seals: string;
      sealsIntact: boolean;
      water: ReceptionRecord['waterQuality'];
      visual: boolean;
      olfactory: boolean;
      allergenControl: ReceptionRecord['allergenControl'];
      allergenLabOrKit: string;
      lr1Release: boolean;
      notes: string;
    }): ReceptionRecord => {
      const prev = PREVIOUS_PRODUCTS.find((p) => p.id === params.prevId)!;
      const decl = DECLARED_PRODUCTS.find((d) => d.id === params.declId)!;
      const val = evaluateWashCompliance(
        prev,
        params.state,
        decl,
        params.vehicleType,
        params.refs
      );
      const audit = auditWashingCertificate({
        referentials: params.refs,
        vehicleType: params.vehicleType,
        validation: val,
        appliedRegime: params.appliedRegime,
        eftcoCodesApplied: params.codes,
        ecdNumber: params.ecd,
        washStationName: params.station,
        washStationCertified: params.stationCert,
        ecdCopiesVerified: params.ecdCopies,
        citAlimVerified: params.citAlim,
        sealNumbers: params.seals,
        sealsIntact: params.sealsIntact,
        waterQuality: params.water,
        visualCheckOk: params.visual,
        olfactoryCheckOk: params.olfactory,
        noLeakOk: true,
        foreignBodyCheckOk: true,
        lr1ReleaseAttached: params.lr1Release,
        allergenControl: params.allergenControl,
        hasCertificateFile: false,
      });

      return {
        id: params.id,
        reference: params.reference,
        arrivalDate: today,
        savedAtIso: new Date().toISOString(),
        referentials: params.refs,
        driverName: params.driverName,
        carrierName: params.carrierName,
        vehiclePlate: params.vehiclePlate,
        trailerId: params.trailerId,
        vehicleType: params.vehicleType,
        previousProductId: prev.id,
        previousProductName: prev.name,
        previousCategory: prev.category,
        compartmentState: params.state,
        declaredProductId: decl.id,
        declaredProductName: decl.name,
        requiredRegime: val.requiredRegime,
        appliedRegime: params.appliedRegime,
        eftcoCodesRequired: val.requiredEftcoCodes,
        eftcoCodesApplied: params.codes,
        washStationName: params.station,
        washStationCertified: params.stationCert,
        ecdNumber: params.ecd,
        ecdCopiesVerified: params.ecdCopies,
        citAlimVerified: params.citAlim,
        washDate: today,
        sealNumbers: params.seals,
        sealsIntact: params.sealsIntact,
        waterQuality: params.water,
        visualCheckOk: params.visual,
        olfactoryCheckOk: params.olfactory,
        noLeakOk: true,
        foreignBodyCheckOk: true,
        lr1ReleaseAttached: params.lr1Release,
        allergenControl: params.allergenControl,
        allergenLabOrKit: params.allergenLabOrKit,
        hasCertificateFile: false,
        certificateFileName: '',
        certificateFileMime: '',
        certificateFileSize: 0,
        autoVerdict: audit.verdict,
        decision: audit.verdict,
        auditFindings: audit.findings,
        notes: params.notes,
        inspectorName: 'Opérateur quai',
      };
    };

    const demo1 = buildDemo({
      id: `demo_${Date.now()}_1`,
      reference: 'VER-2026-101',
      driverName: 'Marc Delacroix',
      carrierName: 'Transports Val de Loire',
      vehiclePlate: 'GJ-418-KP',
      trailerId: 'CIT-PULV-14',
      vehicleType: 'citerne_pulverulent',
      prevId: 'lr4_farine_ble',
      state: 'residus_apres_sec',
      declId: 'n_mais_sans_gluten',
      refs: ['GPH', 'FNTR_APLICA', 'ALLERGENES_UE'],
      appliedRegime: 'C',
      codes: ['P10', 'P30', 'E35', 'E78', 'E79', 'E64', 'E63', 'E77', 'E61', 'E62', 'E72', 'E56', 'E57', 'E58', 'E90', 'T01'],
      station: 'Lavage Citernes Centre (EFTCO Food)',
      stationCert: true,
      ecd: 'ECD-2026-88412',
      ecdCopies: true,
      citAlim: false,
      seals: 'TH: PL-90412 · VID: PL-90413 · COF: PL-90414',
      sealsIntact: true,
      water: 'potable',
      visual: true,
      olfactory: true,
      allergenControl: 'kit_rapide_negatif',
      allergenLabOrKit: 'Neogen Europe — Gluten',
      lr1Release: false,
      notes: 'Bon complet, plombs intacts, test gluten négatif sur dernière eau de rinçage.',
    });

    const demo2 = buildDemo({
      id: `demo_${Date.now()}_2`,
      reference: 'VER-2026-102',
      driverName: 'Sébastien Aubry',
      carrierName: 'AgriVrac Picardie',
      vehiclePlate: 'FE-792-TR',
      trailerId: 'CIT-LIQ-08',
      vehicleType: 'citerne_liquide',
      prevId: 'lr3_huiles_vegetales',
      state: 'residus_odeur_apres_eau',
      declId: 'n_huile_liquide',
      refs: ['GPH', 'FNTR_APLICA', 'ALLERGENES_UE'],
      appliedRegime: 'B',
      codes: ['P01', 'E78', 'E79', 'T01'],
      station: 'Station Beauce Lavage',
      stationCert: true,
      ecd: 'ECD-2026-88490',
      ecdCopies: true,
      citAlim: true,
      seals: 'TH: PL-44120',
      sealsIntact: true,
      water: 'potable',
      visual: true,
      olfactory: false,
      allergenControl: 'en_attente',
      allergenLabOrKit: '',
      lr1Release: false,
      notes: 'Écart majeur : le bon mentionne B (eau) au lieu de C (détergent alimentaire) et E65 (pompe) est absent.',
    });

    const demo3 = buildDemo({
      id: `demo_${Date.now()}_3`,
      reference: 'VER-2026-103',
      driverName: 'Laurent Mercier',
      carrierName: 'Trans-Benne Sud',
      vehiclePlate: 'DM-114-LX',
      trailerId: 'BEN-441',
      vehicleType: 'benne_fond_mouvant',
      prevId: 'lr1_hydrocarbures',
      state: 'residus_odeur_apres_eau',
      declId: 'n_colza_tournesol',
      refs: ['GPH', 'IDTF'],
      appliedRegime: 'C',
      codes: ['E78', 'T01'],
      station: 'Lavage Routier A7',
      stationCert: false,
      ecd: 'ECD-2026-88501',
      ecdCopies: false,
      citAlim: false,
      seals: '',
      sealsIntact: false,
      water: 'eau_propre_csna',
      visual: false,
      olfactory: false,
      allergenControl: 'non_requis',
      allergenLabOrKit: '',
      lr1Release: false,
      notes: 'Refus immédiat : précédent LR1 sans attestation Procédure E ni analyse laboratoire.',
    });

    setRecords((prev) => [demo1, demo2, demo3, ...prev]);
  }, []);

  const exportBackupJson = useCallback(() => {
    const payload = {
      app: 'VracConform BYOD',
      exportedAt: new Date().toISOString(),
      version: 1,
      records,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vracconform-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [records]);

  const importBackupJson = useCallback(async (file: File): Promise<number> => {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const incoming: ReceptionRecord[] = Array.isArray(parsed?.records)
      ? parsed.records
      : Array.isArray(parsed)
      ? parsed
      : [];
    if (incoming.length === 0) {
      throw new Error('Aucune fiche valide trouvée dans le fichier JSON.');
    }
    setRecords((prev) => {
      const map = new Map(prev.map((r) => [r.id, r]));
      for (const r of incoming) {
        if (r && r.id && r.reference) {
          map.set(r.id, r);
        }
      }
      return Array.from(map.values()).sort((a, b) =>
        b.arrivalDate.localeCompare(a.arrivalDate)
      );
    });
    return incoming.length;
  }, []);

  const loadCertificate = useCallback(async (id: string) => {
    return getCertificateFile(id);
  }, []);

  return {
    records,
    saveRecord,
    deleteRecord,
    clearAll,
    seedDemoRecords,
    exportBackupJson,
    importBackupJson,
    loadCertificate,
  };
}
