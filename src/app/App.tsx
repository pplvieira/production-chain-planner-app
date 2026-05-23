import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { TabLayout } from "@/app/TabLayout";
import { routes } from "@/app/routes";
import { useAppStore } from "@/store/appStore";

export function App() {
  const hydrate = useAppStore((s) => s.hydrate);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <Routes>
      <Route element={<TabLayout />}>
        <Route index element={<Navigate to="/categories" replace />} />
        {routes.map((route) => (
          <Route key={route.path} path={route.path} element={route.element} />
        ))}
      </Route>
    </Routes>
  );
}
