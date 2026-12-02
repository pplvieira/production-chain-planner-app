import { useState } from "react";
import { BuildingVisualizationPanel } from "@/features/visualization/BuildingVisualizationPanel";
import { ItemVisualizationPanel } from "@/features/visualization/ItemVisualizationPanel";

export function VisualizationTab() {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(
    null,
  );

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
      <ItemVisualizationPanel
        selectedItemId={selectedItemId}
        onSelectItem={setSelectedItemId}
        onBuildingTickClick={setSelectedBuildingId}
      />
      <BuildingVisualizationPanel
        selectedBuildingId={selectedBuildingId}
        onSelectBuilding={setSelectedBuildingId}
        onItemTickClick={setSelectedItemId}
      />
    </div>
  );
}
