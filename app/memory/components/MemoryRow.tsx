import { useState } from "react";
import {
  Copy,
  Check,
  FileText,
  Link2,
  NotebookText,
  Download,
  Pencil,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Memory } from "@/lib/memory/types";
export function MemoryRow({
  entry,
  edit,
}: {
  entry: Memory;
  edit?: () => void;
}) {
  const [status, set] = useState("");
  const { label, value, id, kind, excerpt } = entry;
  const Icon =
    kind === "link" ? Link2 : kind === "pdf" ? FileText : NotebookText;
  const copy = kind === "pdf" ? excerpt : value;
  async function write() {
    try {
      await navigator.clipboard.writeText(copy!);
      set("Copied");
      setTimeout(() => set(""), 1800);
    } catch {
      set("Select the text to copy it manually.");
    }
  }
  return (
    <div className="memoryRow">
      <Icon size={19} />
      <div>
        <strong>{label}</strong>
        {kind === "link" ? (
          <a href={value} target="_blank" rel="noopener noreferrer">
            {value}
          </a>
        ) : (
          <div className="savedText">{value}</div>
        )}
        {kind === "pdf" && !entry.searchable && (
          <small>Search by label only</small>
        )}
        {excerpt && <blockquote>{excerpt}</blockquote>}
        {status && <small role="status">{status}</small>}
      </div>
      <div className="memoryTools">
        {copy && (
          <Button aria-label={"Copy " + label} onClick={write}>
            {status === "Copied" ? <Check size={18} /> : <Copy size={18} />}
          </Button>
        )}
        {kind === "pdf" && (
          <a
            aria-label={"Download " + label}
            href={"/api/memory/" + id}
            download
          >
            <Download size={19} />
          </a>
        )}
        {edit && (
          <Button aria-label={"Edit " + label} onClick={edit}>
            <Pencil size={17} />
          </Button>
        )}
      </div>
    </div>
  );
}
