import { X } from "lucide-react";
import { useEffect, useRef } from "react";
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      aria-label={title}
    >
      <section>
        <header>
          <h2>{title}</h2>
          <button type="button" aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  );
}
