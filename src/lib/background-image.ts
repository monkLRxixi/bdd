const IMAGE_STORE = "images";
const IMAGE_KEY = "parse-background";

async function accessImage<T>(mode: IDBTransactionMode, request: (store: IDBObjectStore) => IDBRequest<T>) {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open("bilidown-appearance", 1);
    open.onupgradeneeded = () => { open.result.createObjectStore(IMAGE_STORE); };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });

  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(IMAGE_STORE, mode);
      const result = request(transaction.objectStore(IMAGE_STORE));
      transaction.oncomplete = () => resolve(result.result);
      transaction.onabort = () => reject(transaction.error ?? result.error);
    });
  } finally {
    database.close();
  }
}

export function readBackgroundImage(): Promise<File | undefined> {
  return accessImage("readonly", (store) => store.get(IMAGE_KEY));
}

export async function writeBackgroundImage(image: File | null) {
  if (image) {
    await accessImage("readwrite", (store) => store.put(image, IMAGE_KEY));
  } else {
    await accessImage("readwrite", (store) => store.delete(IMAGE_KEY));
  }
}
