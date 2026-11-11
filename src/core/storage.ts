import {
  ItemRequerimiento,
  ItemOrdenCompra,
  ItemSalidaAlmacen,
  RegistroSeguimientoOT,
} from '@/domain/types';

const DB_NAME = 'HPI_PROCUREMENT_CACHE';
const STORE_NAME = 'session_data';
const DB_VERSION = 1;

/**
 * Inicializa la base de datos IndexedDB local en el navegador del usuario.
 */
function abrirDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB no está disponible en este entorno.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Guarda los requerimientos, órdenes de compra y salidas de almacén en el navegador.
 */
export async function guardarSesionEnCache(
  rqs: ItemRequerimiento[],
  ocs: ItemOrdenCompra[],
  salidasAlmacen: ItemSalidaAlmacen[] = []
): Promise<void> {
  try {
    const db = await abrirDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(
        { rqs, ocs, salidasAlmacen, timestamp: new Date().toISOString() },
        'current_session'
      );

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('No se pudo guardar la sesión en caché local:', err);
  }
}

/**
 * Recupera la sesión anterior si existe.
 */
export async function obtenerSesionEnCache(): Promise<{
  rqs: ItemRequerimiento[];
  ocs: ItemOrdenCompra[];
  salidasAlmacen: ItemSalidaAlmacen[];
  timestamp: string;
} | null> {
  try {
    const db = await abrirDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get('current_session');

      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('No se pudo leer la sesión en caché local:', err);
    return null;
  }
}

/**
 * Elimina la sesión guardada en caché.
 */
export async function limpiarSesionEnCache(): Promise<void> {
  try {
    const db = await abrirDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete('current_session');

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('No se pudo limpiar la caché:', err);
  }
}

const OT_TRACKING_SESSION_KEY = 'ot_tracking_session';

/**
 * Guarda los registros de Seguimiento de OT de manera independiente en IndexedDB.
 */
export async function guardarSeguimientoEnCache(
  seguimientoOts: RegistroSeguimientoOT[]
): Promise<void> {
  try {
    const db = await abrirDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(
        { seguimientoOts, timestamp: new Date().toISOString() },
        OT_TRACKING_SESSION_KEY
      );

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('No se pudo guardar seguimiento OT en caché local:', err);
  }
}

/**
 * Recupera la sesión previa de Seguimiento de OT si existe.
 */
export async function obtenerSeguimientoEnCache(): Promise<{
  seguimientoOts: RegistroSeguimientoOT[];
  timestamp: string;
} | null> {
  try {
    const db = await abrirDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(OT_TRACKING_SESSION_KEY);

      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('No se pudo leer seguimiento OT de caché local:', err);
    return null;
  }
}

/**
 * Elimina los datos de Seguimiento de OT guardados en caché.
 */
export async function limpiarSeguimientoEnCache(): Promise<void> {
  try {
    const db = await abrirDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(OT_TRACKING_SESSION_KEY);

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('No se pudo limpiar caché de seguimiento OT:', err);
  }
}
