import { StateStorage } from 'zustand/middleware';

const DB_NAME = 'MakerDB';
const STORE_NAME = 'store';
const VERSION = 1;

/**
 * Open the database connection
 */
function openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, VERSION);

        request.onupgradeneeded = (event) => {
            const db = (event.target as IDBOpenDBRequest).result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME);
            }
        };

        request.onsuccess = (event) => {
            resolve((event.target as IDBOpenDBRequest).result);
        };

        request.onerror = (event) => {
            reject((event.target as IDBOpenDBRequest).error);
        };
    });
}

/**
 * Custom storage adapter for Zustand logic using native IndexedDB
 */
export const indexedDBStorage: StateStorage = {
    getItem: async (name: string): Promise<string | null> => {
        try {
            const db = await openDB();
            return new Promise((resolve, reject) => {
                const transaction = db.transaction(STORE_NAME, 'readonly');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.get(name);

                request.onsuccess = () => {
                    resolve(request.result || null);
                };

                request.onerror = () => {
                    resolve(null); // Return null safely on error
                };
            });
        } catch (e) {
            console.error('IndexedDB getItem error:', e);
            return null;
        }
    },

    setItem: async (name: string, value: string): Promise<void> => {
        try {
            const db = await openDB();
            return new Promise((resolve, reject) => {
                const transaction = db.transaction(STORE_NAME, 'readwrite');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.put(value, name);

                transaction.oncomplete = () => {
                    resolve();
                };

                request.onerror = () => {
                    console.error('IndexedDB setItem failed');
                    reject(request.error);
                };
            });
        } catch (e) {
            console.error('IndexedDB setItem error:', e);
        }
    },

    removeItem: async (name: string): Promise<void> => {
        try {
            const db = await openDB();
            return new Promise((resolve, reject) => {
                const transaction = db.transaction(STORE_NAME, 'readwrite');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.delete(name);

                transaction.oncomplete = () => {
                    resolve();
                };

                request.onerror = () => {
                    reject(request.error);
                };
            });
        } catch (e) {
            console.error('IndexedDB removeItem error:', e);
        }
    },
};
