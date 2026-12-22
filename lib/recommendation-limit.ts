// Один экземпляр серверной функции помнит только время последних запросов.
// Общий предел между экземплярами проверяется отдельно в PostgreSQL.
export function createRecommendationLimit() {
  const calls = new Map<string, number[]>();
  const windowMs = 60_000;
  const maxCalls = 6;
  return function allow(userId: string, now = Date.now()) {
    const cutoff = now - windowMs;
    // В начале Map лежат пользователи, которые дольше всех не обращались.
    for (const [id, times] of calls) {
      if (times[times.length - 1] > cutoff) break;
      calls.delete(id);
    }
    const recent = (calls.get(userId) ?? []).filter((time) => time > cutoff);
    if (recent.length >= maxCalls) return false;
    calls.delete(userId);
    calls.set(userId, [...recent, now]);
    return true;
  };
}
