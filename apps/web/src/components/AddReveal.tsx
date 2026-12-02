import { useState, type ReactNode } from "react";
import { Button, type ButtonTone } from "./ui/Button";

/** Collapsed "+ Add …" that expands into fields only when clicked. */
export function AddReveal({
  label,
  tone = "ghost",
  children,
  onCancel,
  className = "",
  buttonClassName = "w-full sm:w-auto",
}: {
  label: string;
  tone?: ButtonTone;
  children: (close: () => void) => ReactNode;
  onCancel?: () => void;
  className?: string;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Button
        tone={tone}
        className={buttonClassName}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
    );
  }

  function close() {
    setOpen(false);
    onCancel?.();
  }

  return (
    <div className={`space-y-2 border border-[#3d342a] bg-pit/40 p-3 ${className}`}>
      {children(close)}
      <Button type="button" className="w-full" onClick={close}>
        Cancel
      </Button>
    </div>
  );
}
