/* Data hooks the StartupStory screens share. */
import { useMemo } from "react";
import { useApi } from "../hooks";
import { PUBLIC_TAXONOMY, cmsPath, itemsOf } from "./ssPaths";
import { taxonomyOf } from "./ssFormat";

/** The 5x5 labels: { pillars, sectors, loading, error, reload } (the seeded lists while the server can't be reached). */
export function useTaxonomy() {
  const { data, error, loading, reload } = useApi(PUBLIC_TAXONOMY);
  const tax = useMemo(() => taxonomyOf(data), [data]);
  return { ...tax, raw: data, loading, error, reload };
}

/** A StartupStory content type through the proxy, with unsent and staged work on top: { docs, … useApi }. */
export function useCmsDocs(type) {
  const res = useApi(type ? cmsPath(type, "", "", { drafts: 1 }) : null);
  const docs = useMemo(() => itemsOf(res.data), [res.data]);
  return { ...res, docs };
}
