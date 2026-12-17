import {PROJECT_LIMIT_MIB, PROJECT_MAX_BYTES, validate, type Project} from './domain';

type AtlasBridge = NonNullable<Window['atlas']>;
type Recovery = NonNullable<Awaited<ReturnType<AtlasBridge['readRecovery']>>>;

function pickProjectFile(): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.hidden = true;
    function finish(file: File | null) {
      input.remove();
      resolve(file);
    }
    input.addEventListener('change', () => finish(input.files?.[0] ?? null), {once: true});
    input.addEventListener('cancel', () => finish(null), {once: true});
    document.body.append(input);
    input.click();
  });
}

function download(name: string, content: BlobPart, mime: string) {
  const file = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_');
  const url = URL.createObjectURL(new Blob([content], {type: mime}));
  const link = document.createElement('a');
  link.href = url;
  link.download = file;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return {file};
}

function downloadProject(project: Project) {
  validate(project);
  const content = JSON.stringify(project);
  if (new Blob([content]).size > PROJECT_MAX_BYTES) {
    throw new Error(`Размер проекта превышает ${PROJECT_LIMIT_MIB} МиБ.`);
  }
  return download(`${project.name}.json`, content, 'application/json');
}

function withRecovery<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('service-atlas-web', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('draft');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      try {
        const transaction = database.transaction('draft', mode);
        const request = action(transaction.objectStore('draft'));
        transaction.oncomplete = () => {
          database.close();
          resolve(request.result);
        };
        transaction.onabort = () => {
          database.close();
          reject(transaction.error ?? new Error('Операция с черновиком прервана.'));
        };
      } catch (error) {
        database.close();
        reject(error);
      }
    };
  });
}

export function installBrowserBridge(shared = false) {
  let dirty = false;
  const draftKey = 'current';
  const confirmReplace = () => !dirty || window.confirm('Заменить текущий несохранённый проект?');
  const clearRecovery = async () => {
    await withRecovery('readwrite', store => store.delete(draftKey));
  };

  const bridge: AtlasBridge = {
    save: async project => downloadProject(project),
    open: async () => {
      if (!confirmReplace()) return null;
      const file = await pickProjectFile();
      if (!file) return null;
      if (file.size > PROJECT_MAX_BYTES) throw new Error(`Размер проекта превышает ${PROJECT_LIMIT_MIB} МиБ.`);
      const project = JSON.parse(await file.text()) as Project;
      validate(project);
      await clearRecovery();
      return {project, file: file.name};
    },
    hasStartupFile: async () => false,
    openStartup: async () => null,
    reset: async () => {
      if (!confirmReplace()) return false;
      await clearRecovery();
      return true;
    },
    dirty: value => { dirty = value; },
    exportFile: async ({name, extension, content, encoding}) => {
      const filename = name.toLowerCase().endsWith(`.${extension.toLowerCase()}`) ? name : `${name}.${extension}`;
      if (encoding !== 'data') return download(filename, content, 'application/octet-stream');
      const match = /^data:[\w.+-]+\/[\w.+-]+;base64,([A-Za-z0-9+/=]+)$/.exec(content);
      if (!match) throw new Error('Неподдерживаемый формат вложения.');
      const bytes = Uint8Array.from(atob(match[1]), character => character.charCodeAt(0));
      return download(filename, bytes, 'application/octet-stream');
    },
    readRecovery: async () => {
      const value = await withRecovery<Recovery | undefined>('readonly', store => store.get(draftKey));
      if (value) validate(value.project);
      return value ?? null;
    },
    saveRecovery: async value => {
      await withRecovery('readwrite', store => store.put({...value, savedAt: new Date().toISOString()}, draftKey));
      return true;
    },
    clearRecovery,
    exportJson: async project => downloadProject(project),
  };

  window.addEventListener('beforeunload', event => {
    if (dirty) { event.preventDefault(); event.returnValue = ''; }
  });
  window.atlas = shared ? {...bridge, open: async () => null, readRecovery: async () => null,
    saveRecovery: async () => false, clearRecovery: async () => {}} : bridge;
}
