// Sends optimistic updates to the server one at a time, in order, so a slow
// earlier request can never overwrite a later one. If a save fails, the queue
// reports the last value the server confirmed (so the UI can roll back) and
// drops any updates that were queued behind the failed one.
export function createSaveQueue(send, initialConfirmed, { onFailure }) {
  let confirmed = initialConfirmed;
  let generation = 0;
  let chain = Promise.resolve();

  return {
    enqueue(value) {
      const queuedIn = generation;
      chain = chain.then(async () => {
        if (queuedIn !== generation) return; // an earlier save failed; skip this one
        try {
          await send(value);
          confirmed = value;
        } catch (error) {
          generation++;
          onFailure(confirmed, error);
        }
      });
      return chain;
    },
  };
}
