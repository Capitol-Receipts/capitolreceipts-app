// Same localStorage keys as the current app (pt_ prefix) so people keep their ZIP, state and follows.
export const store = {
  get<T>(k: string, d: T): T {
    try { const v = localStorage.getItem('pt_' + k); return v == null ? d : (JSON.parse(v) as T); } catch { return d; }
  },
  set(k: string, v: unknown) { try { localStorage.setItem('pt_' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
