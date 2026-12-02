// Media stays in IndexedDB, separate from account metadata and localStorage.
const fileKey = (userId, id) => `${userId ?? 'guest'}:${id}`;
async function withFiles(mode, operation) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('willow-practice-files-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('files', mode);
      const request = operation(transaction.objectStore('files'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('File storage was interrupted'));
    });
  } finally { db.close(); }
}
export const savePracticeFile = (userId, id, file) => withFiles('readwrite', store => store.put(file, fileKey(userId, id)));
export const loadPracticeFile = (userId, id) => withFiles('readonly', store => store.get(fileKey(userId, id)));
export const removePracticeFile = (userId, id) => withFiles('readwrite', store => store.delete(fileKey(userId, id)));
