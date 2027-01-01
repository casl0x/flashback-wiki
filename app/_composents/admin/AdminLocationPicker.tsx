"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

const GameMap = dynamic(() => import("@/app/_composents/GameMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-100 bg-elevated rounded-md animate-pulse flex items-center justify-center">
      <span className="text-text-muted text-[15px]">Chargement de la carte...</span>
    </div>
  ),
});

type AdminLocationPickerProps = {
  characterId: string;
  characterName: string;
  initialX?: number | null;
  initialY?: number | null;
  imageUrl?: string | null;
  onSave: (x: number, y: number) => Promise<void>;
  onClear: () => Promise<void>;
};

export default function AdminLocationPicker({
  characterId,
  characterName,
  initialX,
  initialY,
  imageUrl,
  onSave,
  onClear,
}: AdminLocationPickerProps) {
  // savedX/Y = coords confirmées en DB (initialisées depuis les props, puis gérées localement)
  const [savedX, setSavedX] = useState<number | null>(initialX ?? null);
  const [savedY, setSavedY] = useState<number | null>(initialY ?? null);
  // pendingX/Y = position cliquée pas encore enregistrée
  const [pendingX, setPendingX] = useState<number | null>(null);
  const [pendingY, setPendingY] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const displayX = pendingX ?? savedX;
  const displayY = pendingY ?? savedY;
  const hasPending = pendingX != null;
  const hasSaved = savedX != null;

  const handleMapClick = (x: number, y: number) => {
    setPendingX(x);
    setPendingY(y);
    setJustSaved(false);
  };

  const handleSave = async () => {
    if (pendingX == null || pendingY == null) return;
    setSaving(true);
    try {
      await onSave(pendingX, pendingY);
      // Mettre à jour le state local sans dépendre du reload parent
      setSavedX(pendingX);
      setSavedY(pendingY);
      setPendingX(null);
      setPendingY(null);
      setJustSaved(true);
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setSaving(true);
    try {
      await onClear();
      setSavedX(null);
      setSavedY(null);
      setPendingX(null);
      setPendingY(null);
      setJustSaved(false);
    } finally {
      setSaving(false);
    }
  };

  const markers =
    displayX != null && displayY != null
      ? [
          {
            id: characterId,
            name: characterName,
            x: displayX,
            y: displayY,
            imageUrl,
          },
        ]
      : [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[15px] text-text-muted">
          Cliquez sur la carte pour placer la résidence de{" "}
          <span className="text-white font-medium">{characterName}</span>
        </p>
        {displayX != null && (
          <span className="text-[14px] text-text-muted font-mono">
            x: {displayX} / y: {displayY}
          </span>
        )}
      </div>

      <GameMap
        markers={markers}
        height={400}
        interactive={true}
        onMapClick={handleMapClick}
        highlightId={characterId}
      />

      <div className="flex items-center gap-3">
        {hasPending && (
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-[15px] rounded-md font-medium transition-colors"
          >
            {saving ? "Enregistrement..." : "Enregistrer la position"}
          </button>
        )}

        {justSaved && !hasPending && (
          <span className="text-[15px] text-green-400 flex items-center gap-1">
            ✓ Position enregistrée
          </span>
        )}

        {hasSaved && !hasPending && (
          <button
            onClick={handleClear}
            disabled={saving}
            className="px-4 py-2 bg-elevated hover:bg-elevated disabled:opacity-50 text-text-muted text-[15px] rounded-md transition-colors"
          >
            Supprimer la localisation
          </button>
        )}
      </div>
    </div>
  );
}
