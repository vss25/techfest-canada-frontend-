import { useCallback, useEffect, useRef, useState } from "react";
import { adminFetch } from "./api";

/* What a path is about: its address without the query, plus the chosen event. Two paths about the same thing
   (another page, filter or search of one list) may show the earlier answer while the new one loads; a different
   record or a different event never does (it used to: the last person's SOS request under the one just picked,
   the last event's revenue under the new event's name). */
export function subjectOf(path) {
  if (!path) return "";
  const [base, query = ""] = String(path).split("?");
  const event = new URLSearchParams(query).get("event") || "";
  return `${base}|${event}`;
}

/**
 * Load JSON from the admin API.
 * `path` null → nothing is loaded. Returns { data, error, loading, refreshing, reload, setData }.
 * Loading is derived (no synchronous setState inside the effect).
 */
export function useApi(path, { interval } = {}) {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState({ key: null, subject: "", data: undefined, error: null });
  const key = path ? `${path}#${nonce}` : null;
  const subject = subjectOf(path);

  useEffect(() => {
    if (!path) return undefined;
    const ctrl = new AbortController();
    const k = `${path}#${nonce}`;
    const subj = subjectOf(path);
    adminFetch(path, { signal: ctrl.signal }).then(
      (data) => setState({ key: k, subject: subj, data, error: null }),
      (error) => {
        if (error?.name === "AbortError") return;
        // A failed refresh keeps what was on screen only when it is about the same thing.
        setState((s) => ({ key: k, subject: subj, data: s.subject === subj ? s.data : undefined, error }));
      },
    );
    return () => ctrl.abort();
  }, [path, nonce]);

  useEffect(() => {
    if (!interval || !path) return undefined;
    const t = setInterval(() => setNonce((n) => n + 1), interval);
    return () => clearInterval(t);
  }, [interval, path]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback((updater) => {
    setState((s) => ({ ...s, data: typeof updater === "function" ? updater(s.data) : updater }));
  }, []);

  const mine = !!path && state.subject === subject;   // what's stored is about this path
  const data = mine ? state.data : undefined;
  return {
    data,
    error: mine ? state.error : null,
    // first load (no data yet) vs background refresh
    loading: !!key && state.key !== key && data === undefined,
    refreshing: !!key && state.key !== key,
    reload,
    setData,
  };
}

/** Debounced copy of a value. */
export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Run an async action with a busy flag; returns [run, busy]. */
export function useAction(fn) {
  const [busy, setBusy] = useState(false);
  const fnRef = useRef(fn);
  useEffect(() => { fnRef.current = fn; });
  const run = useCallback(async (...args) => {
    setBusy(true);
    try { return await fnRef.current(...args); } finally { setBusy(false); }
  }, []);
  return [run, busy];
}
