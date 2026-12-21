// Coffre local IndexedDB pour conserver les scans/PDF des bons de lavage (ECD)
// présentés par les chauffeurs directement sur l'appareil (mode BYOD).

const DB_NAME = 'vracconform_ecd_vault';
const DB_VERSION = 1;
const STORE_NAME = 'certificates';

export interface StoredCertificate {
  receptionId: string;
  fileName: string;
  mimeType: string;
  size: number;
  dataUrl: string;
  savedAt: string;
}

function openVault(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'receptionId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function saveCertificateFile(
  receptionId: string,
  file: File
): Promise<StoredCertificate> {
  const dataUrl = await fileToDataUrl(file);
  const record: StoredCertificate = {
    receptionId,
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    dataUrl,
    savedAt: new Date().toISOString(),
  };
  const db = await openVault();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve(record);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getCertificateFile(
  receptionId: string
): Promise<StoredCertificate | null> {
  try {
    const db = await openVault();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(receptionId);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as StoredCertificate) ?? null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return null;
  }
}

export async function deleteCertificateFile(receptionId: string): Promise<void> {
  try {
    const db = await openVault();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(receptionId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore storage deletion failure if DB unavailable
  }
}
