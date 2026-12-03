import { evaluateRegexRequest } from './evaluator';
import type { WorkerRequest } from './protocol';

self.onmessage = (event: MessageEvent<WorkerRequest>): void => {
  const request = event.data;
  const response = evaluateRegexRequest(request);
  self.postMessage(response);
};
