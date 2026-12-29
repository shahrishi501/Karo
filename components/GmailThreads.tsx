import { ArrowUpRight } from "lucide-react";
import styles from "./Gmail.module.css";
type Message = {
  subject?: string;
  sender?: string;
  date?: string;
  snippet?: string;
  viewUrl?: string;
  addressDisplayNames?: { emailAddress: string; displayName: string }[];
};
type Thread = { id: string; viewUrl?: string; messages?: Message[] };
export type Results = {
  threads?: Thread[];
  nextPageToken?: string;
  omittedContent?: unknown;
};

function MailRow({ thread }: { thread: Thread }) {
  const m = thread.messages?.at(-1);
  const name = m?.addressDisplayNames?.find(
    (a) => a.emailAddress === m.sender,
  )?.displayName;
  const url = thread.viewUrl || m?.viewUrl;
  const date = new Date(m?.date || "");
  return (
    <li className={styles.row}>
      <div className={styles.meta}>
        <span title={m?.sender}>
          {name || m?.sender || "Gmail conversation"}
        </span>
        {Number.isFinite(+date) && (
          <time dateTime={date.toISOString()}>
            {date.toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year:
                date.getFullYear() === new Date().getFullYear()
                  ? undefined
                  : "numeric",
            })}
          </time>
        )}
      </div>
      <strong>{m?.subject || "(No subject)"}</strong>
      {m?.snippet && <p>{m.snippet}</p>}
      {url?.startsWith("https://mail.google.com/") && (
        <a href={url} target="_blank" rel="noopener noreferrer">
          Open in Gmail <ArrowUpRight size={15} />
        </a>
      )}
    </li>
  );
}

export function GmailThreads({ threads }: { threads: Thread[] }) {
  return threads.length ? (
    <ul className={styles.list}>
      {threads.map((t) => (
        <MailRow key={t.id} thread={t} />
      ))}
    </ul>
  ) : null;
}
