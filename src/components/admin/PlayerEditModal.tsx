"use client";

import { useEffect, useState } from "react";
import { Loader2, Save, Trash2 } from "lucide-react";
import type { Player } from "@/lib/types";
import { adminFetch } from "@/lib/admin-client";
import { validatePlayer } from "@/lib/validate";
import { Modal } from "@/components/ui/Modal";
import { PhotoEditor } from "./PhotoEditor";
import type { Notify } from "./Toasts";

interface Props {
  open: boolean;
  /** null = create a new player */
  player: Player | null;
  onClose: () => void;
  notify: Notify;
  suggestions: { categories: string[]; positions: string[] };
}

const EMPTY = { name: "", base_price: "500", position: "", preferred_foot: "Right", age: "", category: "" };

async function uploadPhoto(id: string, blob: Blob) {
  const form = new FormData();
  form.append("id", id);
  form.append("file", blob, `photo.${blob.type === "image/webp" ? "webp" : "jpg"}`);
  return adminFetch<Player>("/api/admin/photo", { form });
}

export function PlayerEditModal({ open, player, onClose, notify, suggestions }: Props) {
  return (
    <Modal open={open} onClose={onClose} title={player ? `Edit — ${player.name}` : "Add player"}>
      {/* Body mounts fresh each time the modal opens, so the form initialises once and
          realtime updates to the player (e.g. a new photo) don't wipe unsaved edits. */}
      <EditorBody key={player?.id ?? "new"} player={player} onClose={onClose} notify={notify} suggestions={suggestions} />
    </Modal>
  );
}

function EditorBody({ player, onClose, notify, suggestions }: Omit<Props, "open">) {
  const [form, setForm] = useState(() =>
    player
      ? {
          name: player.name,
          base_price: String(player.base_price),
          position: player.position,
          preferred_foot: player.preferred_foot,
          age: player.age ? String(player.age) : "",
          category: player.category,
        }
      : EMPTY,
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null);
  const [pendingPreview, setPendingPreview] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => () => {
    if (pendingPreview) URL.revokeObjectURL(pendingPreview);
  }, [pendingPreview]);

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save() {
    const { value, errors: errs } = validatePlayer(form);
    setErrors(errs);
    if (errs.length) return;
    setSaving(true);
    try {
      if (player) {
        await adminFetch("/api/admin/players", { method: "PATCH", body: { id: player.id, ...value } });
        notify("ok", `${value.name} updated.`);
      } else {
        const created = await adminFetch<Player>("/api/admin/players", { body: value });
        if (pendingBlob) await uploadPhoto(created.id, pendingBlob);
        notify("ok", `${value.name} added to the pool.`);
      }
      onClose();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function onPhoto(blob: Blob) {
    if (!player) {
      setPendingBlob(blob);
      setPendingPreview(URL.createObjectURL(blob));
      return;
    }
    setPhotoBusy(true);
    try {
      await uploadPhoto(player.id, blob);
      notify("ok", `Photo updated (${Math.round(blob.size / 1024)} KB).`);
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Upload failed");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function removePhoto() {
    if (!player) {
      setPendingBlob(null);
      setPendingPreview(null);
      return;
    }
    setPhotoBusy(true);
    try {
      await adminFetch(`/api/admin/photo?id=${encodeURIComponent(player.id)}`, { method: "DELETE" });
      notify("ok", "Photo removed.");
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Could not remove photo");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function del() {
    if (!player) return;
    setSaving(true);
    try {
      await adminFetch(`/api/admin/players?id=${encodeURIComponent(player.id)}`, { method: "DELETE" });
      notify("ok", `${player.name} deleted.`);
      onClose();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Delete failed");
    } finally {
      setSaving(false);
    }
  }

  const canDelete = player && player.status !== "sold" && player.status !== "drawn";

  const footer = (
        <>
          {canDelete &&
            (confirmDelete ? (
              <button className="btn btn-danger mr-auto" onClick={del} disabled={saving}>
                <Trash2 size={16} /> Confirm delete
              </button>
            ) : (
              <button className="btn btn-ghost mr-auto text-rose-300" onClick={() => setConfirmDelete(true)} disabled={saving}>
                <Trash2 size={16} /> Delete
              </button>
            ))}
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={save} disabled={saving || photoBusy}>
            {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />} {player ? "Save changes" : "Add player"}
          </button>
        </>
  );

  return (
      <div className="space-y-4">
        <PhotoEditor
          name={form.name}
          currentUrl={player?.photo_url ?? null}
          pendingPreview={pendingPreview}
          onPhoto={onPhoto}
          onRemove={removePhoto}
          busy={photoBusy}
        />
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="label" htmlFor="pname">Name *</label>
            <input id="pname" className="input" value={form.name} onChange={set("name")} maxLength={80} />
          </div>
          <div>
            <label className="label" htmlFor="pbase">Base Price *</label>
            <input id="pbase" className="input num" inputMode="numeric" value={form.base_price} onChange={set("base_price")} />
          </div>
          <div>
            <label className="label" htmlFor="page">Age</label>
            <input id="page" className="input num" inputMode="numeric" value={form.age} onChange={set("age")} />
          </div>
          <div>
            <label className="label" htmlFor="ppos">Position *</label>
            <input id="ppos" className="input" list="positions" value={form.position} onChange={set("position")} />
            <datalist id="positions">
              {[...new Set(["Goalkeeper", "Defender", "Midfielder", "Forward", ...suggestions.positions])].map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="label" htmlFor="pfoot">Preferred Foot</label>
            <select id="pfoot" className="input" value={form.preferred_foot} onChange={set("preferred_foot")}>
              <option value="">—</option>
              <option>Right</option>
              <option>Left</option>
              <option>Both</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="label" htmlFor="pcat">Category *</label>
            <input id="pcat" className="input" list="categories" value={form.category} onChange={set("category")} />
            <datalist id="categories">
              {suggestions.categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
        </div>
        {player?.status === "sold" && (
          <p className="text-xs text-steel-400">This player is sold. To change the team or price, use the Sales &amp; Undo tab.</p>
        )}
        {errors.length > 0 && (
          <ul className="rounded-md border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-rose-200">
            {errors.map((e) => (
              <li key={e}>• {e}</li>
            ))}
          </ul>
        )}
        <div className="-mx-5 -mb-4 flex flex-wrap justify-end gap-2 border-t border-steel-600/40 px-5 py-3">{footer}</div>
      </div>
  );
}
