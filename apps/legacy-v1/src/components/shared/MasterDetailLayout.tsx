import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface MasterDetailLayoutProps {
  list: ReactNode;
  detail: ReactNode;
  className?: string;
}

export function MasterDetailLayout({
  list,
  detail,
  className,
}: MasterDetailLayoutProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 md:flex-row md:gap-6",
        className,
      )}
    >
      <div className="w-full md:w-72 lg:w-80 shrink-0">{list}</div>
      <div className="min-w-0 flex-1">{detail}</div>
    </div>
  );
}
