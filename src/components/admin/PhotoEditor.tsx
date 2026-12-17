"use client";

import { useCallback, useEffect, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { Camera, Check, Loader2, Trash2, Upload, X } from "lucide-react";
import { cropAndCompress } from "@/lib/image";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";

interface Props {
  name: string;
  currentUrl: string | null;
  /** Called with the cropped + compressed image. */
  onPhoto: (blob: Blob) => Promise<void> | void;
  onRemove?: () => Promise<void> | void;
  busy?: boolean;
  /** Local preview for a not-yet-uploaded photo (create mode). */
  pendingPreview?: string | null;
}

/** Choose → crop (square) → compress (≤600px WebP) → hand back a Blob. */
export function PhotoEditor({ name, currentUrl, onPhoto, onRemove, busy, pendingPreview }: Props) {
  const [src, setSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => {
    if (src) URL.revokeObjectURL(src);
  }, [src]);

  const onCropComplete = useCallback((_: Area, pixels: Area) => setArea(pixels), []);

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    setError(null);
    setZoom(1);
    setCrop({ x: 0, y: 0 });
    setSrc(URL.createObjectURL(file));
  }

  async function apply() {
    if (!src) return;
    setWorking(true);
    setError(null);
    try {
      const blob = await cropAndCompress(src, area, 600);
      await onPhoto(blob);
      setSrc(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process photo.");
    } finally {
      setWorking(false);
    }
  }

  const preview = pendingPreview ?? currentUrl;
  const disabled = busy || working;

  return (
    <div>
      <span className="label">Photo</span>
      {src ? (
        <div>
          <div className="relative h-64 w-full overflow-hidden rounded-lg bg-black">
            <Cropper
              image={src}
              crop={crop}
              zoom={zoom}
              aspect={1}
              cropShape="rect"
              showGrid
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
            />
          </div>
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="mt-2 w-full accent-cyan-400"
            aria-label="Zoom"
          />
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn btn-primary flex-1" onClick={apply} disabled={disabled}>
              {working ? <Loader2 className="animate-spin" size={16} /> : <Check size={16} />} Use photo
            </button>
            <button type="button" className="btn" onClick={() => setSrc(null)} disabled={disabled}>
              <X size={16} /> Cancel
            </button>
          </div>
          <p className="mt-1 text-xs text-steel-400">Saved as a ≤600px WebP — phone photos upload in seconds.</p>
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <PlayerAvatar name={name || "?"} photoUrl={preview} size={88} rounded="lg" />
          <div className="flex flex-col gap-2">
            <label className={`btn cursor-pointer ${disabled ? "pointer-events-none opacity-50" : ""}`}>
              {busy ? <Loader2 className="animate-spin" size={16} /> : preview ? <Camera size={16} /> : <Upload size={16} />}
              {preview ? "Replace / crop" : "Upload photo"}
              <input type="file" accept="image/*" className="hidden" onChange={pick} />
            </label>
            {preview && onRemove && (
              <button type="button" className="btn btn-danger" onClick={() => onRemove()} disabled={disabled}>
                <Trash2 size={16} /> Remove photo
              </button>
            )}
          </div>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-rose-300">{error}</p>}
    </div>
  );
}
