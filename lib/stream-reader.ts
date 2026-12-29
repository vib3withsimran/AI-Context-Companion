export async function* boundedChunks(response: Response, remaining: number) {
  const reader = response.body?.getReader();
  if (!reader) return;
  try {
    while (remaining > 0) {
      const { done, value } = await reader.read();
      if (done) break;
      yield value.subarray(0, remaining);
      remaining -= value.byteLength;
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
