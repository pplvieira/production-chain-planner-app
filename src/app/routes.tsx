import { CategoriesTab } from "@/features/categories/CategoriesTab";
import { ItemsTab } from "@/features/items/ItemsTab";
import { BuildingsTab } from "@/features/buildings/BuildingsTab";
import { RecipesTab } from "@/features/recipes/RecipesTab";
import { VisualizationTab } from "@/features/visualization/VisualizationTab";

export const routes = [
  { path: "/categories", label: "Categories", element: <CategoriesTab /> },
  { path: "/items", label: "Items", element: <ItemsTab /> },
  { path: "/buildings", label: "Buildings", element: <BuildingsTab /> },
  { path: "/recipes", label: "Recipes", element: <RecipesTab /> },
  {
    path: "/visualization",
    label: "Visualization",
    element: <VisualizationTab />,
  },
];
