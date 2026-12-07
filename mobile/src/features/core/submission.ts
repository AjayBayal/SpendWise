import type { FinanceCommand } from '../../domain/core-ledger';
import type { FinanceRepository } from '../../repositories/finance';

export function createSubmission(mutate: FinanceRepository['mutate'], createKey: () => string) {
  let pending = false;
  let completed = false;
  const keys = new Map<string, string>();

  return {
    submit(command: FinanceCommand) {
      if (pending || completed) return;
      const fingerprint = JSON.stringify(command);
      const key = keys.get(fingerprint) ?? createKey();
      keys.set(fingerprint, key);
      pending = true;
      return (async () => {
        try {
          await mutate(key, command);
          completed = true;
        } finally {
          pending = false;
        }
      })();
    },
    reset() {
      if (pending) return false;
      completed = false;
      keys.clear();
      return true;
    },
  };
}
