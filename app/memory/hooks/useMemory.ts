import { useEffect, useState } from "react";
import {
  readMemory,
  MemoryError,
  removeMemory,
  saveMemory,
} from "@/lib/memory/api";
import type { Memory } from "@/lib/memory/types";
import type { Editor } from "@/app/memory/models/entry";
export function useMemory() {
  const [entries, set] = useState<Memory[]>(),
    [editor, edit] = useState<Editor>(),
    [guest, signIn] = useState(false),
    [busy, loading] = useState(false),
    [error, report] = useState("");
  async function refresh() {
    report("");
    try {
      set(await readMemory());
    } catch (e) {
      if (e instanceof MemoryError && e.status === 401) signIn(true);
      else report("Couldn’t load memory. Check your connection.");
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  async function run(action: () => Promise<unknown>) {
    loading(true);
    report("");
    try {
      await action();
      edit(undefined);
      await refresh();
    } catch (e) {
      report(
        e instanceof MemoryError
          ? e.message
          : "Couldn’t update memory. Try again.",
      );
    } finally {
      loading(false);
    }
  }
  return {
    entries,
    guest,
    busy,
    error,
    editor,
    refresh,
    open: (entry?: Editor) => {
      if (!busy) {
        report("");
        edit(entry);
      }
    },
    save: (form: FormData) => run(() => saveMemory(form)),
    remove: (id: string) => run(() => removeMemory(id)),
  };
}
