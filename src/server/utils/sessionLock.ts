// Lock in-process per sesi.
//
// Composite memakai sharp (async, beberapa `await`) dan di akhir menulis
// `final_local_path` ke DB. Dua request composite untuk sesi yang sama (mis.
// capture terakhir selesai berbarengan dengan user klik "Terapkan" di halaman
// dekorasi) akan menghasilkan dua file dan UPDATE yang saling menimpa. Lock ini
// membuat request kedua menunggu yang pertama selesai, bukan jalan paralel.
//
// Cukup untuk satu proses Bun (deployment sekarang). Kalau nanti dijalankan
// multi-proses, ganti dengan lock di level DB.
const locks = new Map<number, Promise<void>>();

export async function withSessionLock<T>(
  sessionId: number,
  task: () => Promise<T>
): Promise<T> {
  const previous = locks.get(sessionId) ?? Promise.resolve();

  // Jalankan task apa pun hasil request sebelumnya (yang antre tetap lanjut
  // walau request sebelumnya gagal).
  const result = previous.then(task, task);

  const tail = result.then(
    () => undefined,
    () => undefined
  );
  locks.set(sessionId, tail);
  void tail.then(() => {
    if (locks.get(sessionId) === tail) locks.delete(sessionId);
  });

  return result;
}
