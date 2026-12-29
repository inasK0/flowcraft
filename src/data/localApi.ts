import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { readDocument } from '@/domain/migrations';
import type { WorkflowDocument } from '@/domain/workflow';
import { executionSchema, type ExecutionRecord } from '@/engine/types';
import { ConflictError, type Api } from './api';

interface FlowcraftDB extends DBSchema {
  workflows: { key: string; value: unknown };
  executions: { key: string; value: unknown };
}

/** Old runs are dropped, so the history cannot fill the browser's storage. */
const MAX_EXECUTIONS = 200;

type Seed = () => { workflows: WorkflowDocument[]; executions: ExecutionRecord[] };

/** The backend of the first release: IndexedDB, in this browser only. */
export function createLocalApi(databaseName: string, seed?: Seed): Api {
  let connection: Promise<IDBPDatabase<FlowcraftDB>> | undefined;

  const open = () => {
    connection ??= openDB<FlowcraftDB>(databaseName, 1, {
      // Runs once, in the transaction that creates the database, so samples a user deletes stay
      // deleted.
      upgrade(db, _oldVersion, _newVersion, transaction) {
        db.createObjectStore('workflows');
        db.createObjectStore('executions');
        const samples = seed?.();
        samples?.workflows.forEach((item) => {
          void transaction.objectStore('workflows').put(item, item.id);
        });
        samples?.executions.forEach((item) => {
          void transaction.objectStore('executions').put(item, item.id);
        });
      },
    }).catch((error: unknown) => {
      connection = undefined; // Let "Try again" really try again.
      throw error;
    });
    return connection;
  };

  return {
    workflows: {
      async list() {
        const stored = await (await open()).getAll('workflows');
        // One damaged record must not hide all the others.
        return stored
          .flatMap((item) => {
            const result = readDocument(item);
            return result.ok ? [result.document] : [];
          })
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      },
      async get(id) {
        const result = readDocument(await (await open()).get('workflows', id));
        return result.ok ? result.document : null;
      },
      async save(document) {
        const transaction = (await open()).transaction('workflows', 'readwrite');
        const current = readDocument(await transaction.store.get(document.id));
        if (current.ok && current.document.revision !== document.revision) {
          throw new ConflictError(current.document);
        }
        const saved = {
          ...document,
          revision: document.revision + 1,
          updatedAt: new Date().toISOString(),
        };
        await transaction.store.put(saved, saved.id);
        await transaction.done;
        return saved;
      },
      async remove(id) {
        await (await open()).delete('workflows', id);
      },
    },

    executions: {
      async list() {
        const stored = await (await open()).getAll('executions');
        return stored
          .flatMap((item) => {
            const result = executionSchema.safeParse(item);
            return result.success ? [result.data] : [];
          })
          .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
      },
      async get(id) {
        const result = executionSchema.safeParse(await (await open()).get('executions', id));
        return result.success ? result.data : null;
      },
      async add(record) {
        await (await open()).put('executions', record, record.id);
        const all = await this.list();
        const db = await open();
        await Promise.all(all.slice(MAX_EXECUTIONS).map((old) => db.delete('executions', old.id)));
      },
      async clear() {
        await (await open()).clear('executions');
      },
    },
  };
}
