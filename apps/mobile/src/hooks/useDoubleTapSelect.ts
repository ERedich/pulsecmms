import { useCallback, useState } from "react";

/** Single selection: tap toggles exact one key. */
export function useSingleSelection() {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const toggle = useCallback((key: string) => {
    setSelectedKey((current) => (current === key ? null : key));
  }, []);

  const clear = useCallback(() => setSelectedKey(null), []);

  return { selectedKey, toggle, clear, setSelectedKey };
}
