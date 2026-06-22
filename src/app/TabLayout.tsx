import { NavLink, Outlet } from "react-router-dom";
import { routes } from "@/app/routes";
import { BulkImportExportButtons } from "@/components/shared/BulkImportExportButtons";
import { cn } from "@/lib/utils";

export function TabLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b bg-card/50 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-lg font-semibold tracking-tight md:text-xl">
                Production Chain Planner
              </h1>
              <p className="text-sm text-muted-foreground">
                Plan items, buildings, entities, and recipes for your game
              </p>
            </div>
            <BulkImportExportButtons />
          </div>
        </div>
        <nav className="mx-auto max-w-7xl px-4 pb-3">
          <ul className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-2">
            {routes.map((route) => (
              <li key={route.path}>
                <NavLink
                  to={route.path}
                  className={({ isActive }) =>
                    cn(
                      "inline-flex w-full sm:w-auto items-center rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent",
                      isActive
                        ? "bg-primary text-primary-foreground hover:bg-primary/90"
                        : "text-muted-foreground",
                    )
                  }
                >
                  {route.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6">
        <Outlet />
      </main>
    </div>
  );
}
