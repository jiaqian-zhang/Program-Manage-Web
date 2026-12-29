const DEMO_FILE_DATABASE = 'gsai-project-file-cache-v1';
const DEMO_FILE_STORE = 'project-files';

function openDemoFileDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('当前浏览器不支持本地文件缓存。'));
      return;
    }
    const request = window.indexedDB.open(DEMO_FILE_DATABASE, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(DEMO_FILE_STORE))
        database.createObjectStore(DEMO_FILE_STORE, { keyPath: 'storageKey' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('无法打开本地文件缓存。'));
  });
}

export async function cacheDemoProjectFile(storageKey: string, file: File) {
  const database = await openDemoFileDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(DEMO_FILE_STORE, 'readwrite');
      transaction.objectStore(DEMO_FILE_STORE).put({
        storageKey,
        blob: file,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        updatedAt: Date.now(),
      });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('文件缓存失败。'));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('文件缓存已中止。'));
    });
  } finally {
    database.close();
  }
}

export async function loadDemoProjectFile(storageKey: string) {
  const database = await openDemoFileDatabase();
  try {
    return await new Promise<Blob | undefined>((resolve, reject) => {
      const transaction = database.transaction(DEMO_FILE_STORE, 'readonly');
      const request = transaction.objectStore(DEMO_FILE_STORE).get(storageKey);
      request.onsuccess = () =>
        resolve((request.result as { blob?: Blob } | undefined)?.blob);
      request.onerror = () =>
        reject(request.error ?? new Error('读取文件缓存失败。'));
    });
  } finally {
    database.close();
  }
}

export async function deleteDemoProjectFile(storageKey: string) {
  const database = await openDemoFileDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(DEMO_FILE_STORE, 'readwrite');
      transaction.objectStore(DEMO_FILE_STORE).delete(storageKey);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('文件缓存清理失败。'));
    });
  } finally {
    database.close();
  }
}

export async function openCachedFileByKey(storageKey: string) {
  const blob = await loadDemoProjectFile(storageKey);
  if (!blob) return false;
  const previewUrl = URL.createObjectURL(blob);
  const anchor = window.document.createElement('a');
  anchor.href = previewUrl;
  // Active content (HTML/SVG) must not execute in the application's origin.
  if (!/^(image\/(png|jpeg|gif|webp)|application\/pdf)$/.test(blob.type))
    anchor.download = blob instanceof File ? blob.name : '项目文件';
  else anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.setAttribute('aria-hidden', 'true');
  window.document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(previewUrl), 60_000);
  return true;
}
