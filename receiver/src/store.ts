/** Remembers the answers to the last deliveries, so that a repeated one writes nothing. */
export interface DeliveryStore {
  get(deliveryId: string): Promise<string | null | undefined>;
  set(deliveryId: string, answer: string): Promise<unknown>;
}

/**
 * Keeps the last answers in the memory of this process. Use a store of your own where processes are
 * short or many.
 */
export function memoryStore(size = 100): DeliveryStore {
  const answers = new Map<string, string>();
  return {
    get: async (id) => answers.get(id),
    set: async (id, answer) => {
      answers.set(id, answer);
      if (answers.size > size) answers.delete(answers.keys().next().value!);
    },
  };
}
