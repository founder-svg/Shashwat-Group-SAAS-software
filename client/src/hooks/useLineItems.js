import { useState, useCallback } from 'react';

export function useLineItems(createDefaultRow) {
  const [lines, setLines] = useState(() => [createDefaultRow()]);

  const addLine = useCallback(
    (overrides = {}) => {
      setLines((prev) => {
        const last = prev[prev.length - 1] || {};
        return [...prev, createDefaultRow({ ...last, ...overrides })];
      });
    },
    [createDefaultRow]
  );

  const removeLine = useCallback((index) => {
    setLines((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  }, []);

  const updateLine = useCallback((index, patch) => {
    setLines((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }, []);

  const resetLines = useCallback(() => {
    setLines([createDefaultRow()]);
  }, [createDefaultRow]);

  return { lines, setLines, addLine, removeLine, updateLine, resetLines };
}
