import type { ManualColumnMapping, ParsedStatementResult } from '../types/wrapped';
import { parseStatementFile } from './parseStatementFile';

interface WorkerParseRequest {
  id: string;
  file: File;
  manualMapping?: ManualColumnMapping;
}

type WorkerParseResponse =
  | { id: string; ok: true; result: ParsedStatementResult }
  | { id: string; ok: false; errorMessage: string };

self.addEventListener('message', (event: MessageEvent<WorkerParseRequest>) => {
  const { id, file, manualMapping } = event.data;
  void (async () => {
    try {
      const result = await parseStatementFile(file, undefined, manualMapping);
      const response: WorkerParseResponse = { id, ok: true, result };
      self.postMessage(response);
    } catch (err) {
      const response: WorkerParseResponse = {
        id,
        ok: false,
        errorMessage: err instanceof Error ? err.message : 'Failed to parse statement in worker.',
      };
      self.postMessage(response);
    }
  })();
});
