import { useCallback, useEffect, useState } from "react";

export function useAsync(asyncFunction, dependencies = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await asyncFunction());
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || "Ocurrió un error.");
    } finally {
      setLoading(false);
    }
  // The caller supplies dependencies to control when the request is repeated.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies);

  useEffect(() => { reload(); }, [reload]);
  return { data, loading, error, reload };
}
