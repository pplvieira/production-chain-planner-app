import { AdvancedRecipesTab } from "@/features/advanced-recipes/AdvancedRecipesTab";
import { CategoriesTab } from "@/features/categories/CategoriesTab";
import { EntitiesTab } from "@/features/entities/EntitiesTab";
import { ItemsTab } from "@/features/items/ItemsTab";
import { BuildingsTab } from "@/features/buildings/BuildingsTab";
import { RecipesTab } from "@/features/recipes/RecipesTab";
import { WorkersTab } from "@/features/workers/WorkersTab";
import { VisualizationTab } from "@/features/visualization/VisualizationTab";

export const routes = [
  { path: "/categories", label: "Categories", element: <CategoriesTab /> },
  { path: "/items", label: "Items", element: <ItemsTab /> },
  { path: "/buildings", label: "Buildings", element: <BuildingsTab /> },
  { path: "/recipes", label: "Recipes", element: <RecipesTab /> },
  { path: "/workers", label: "Workers", element: <WorkersTab /> },
  { path: "/entities", label: "Entities", element: <EntitiesTab /> },
  {
    path: "/advanced-recipes",
    label: "Advanced recipes",
    element: <AdvancedRecipesTab />,
  },
  {
    path: "/visualization",
    label: "Visualization",
    element: <VisualizationTab />,
  },
];
