import { useState } from "react";
import toast from "react-hot-toast";
import { FaArrowDown, FaArrowUp, FaTrash, FaUpload } from "react-icons/fa";
import axiosClient, { getApiErrorMessage } from "../../api/axiosClient";
import {
  MAX_PANORAMA_BATCH,
  MAX_TOUR_SCENES,
  uploadPanoramaScenesToListing,
  validatePanoramaFiles,
} from "../../utils/tourUpload";

const createPreviewUrl = (file) => {
  if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    return URL.createObjectURL(file);
  }
  return "";
};

const revokePreviewUrl = (url) => {
  if (url && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
    URL.revokeObjectURL(url);
  }
};

export default function TourManager({
  listingId,
  scenes = [],
  onUpdated,
  draftScenes = [],
  onDraftScenesChange,
  disabled = false,
}) {
  const isDraftMode = !listingId && typeof onDraftScenesChange === "function";

  const [selectedFiles, setSelectedFiles] = useState([]);
  const [roomNamesText, setRoomNamesText] = useState("");
  const [descriptionsText, setDescriptionsText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const sortedScenes = [...scenes].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const currentCount = isDraftMode ? draftScenes.length : sortedScenes.length;
  const remainingSlots = Math.max(0, Math.min(MAX_PANORAMA_BATCH, MAX_TOUR_SCENES - currentCount));

  const handleFileChange = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    if (picked.length === 0) return;

    const { accepted, rejectedTypeOrSize, rejectedOverflow } = validatePanoramaFiles(
      picked,
      remainingSlots,
    );

    if (rejectedTypeOrSize > 0) {
      toast.error("Some files skipped (must be JPG/PNG/WEBP under 15MB)");
    }
    if (rejectedOverflow > 0) {
      toast.error(
        `You can add up to ${remainingSlots} more panorama(s) in this batch (max ${MAX_TOUR_SCENES} scenes total)`,
      );
    }

    if (accepted.length === 0) return;

    if (isDraftMode) {
      const names = roomNamesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const descs = descriptionsText.split(",").map((s) => s.trim());

      const appended = accepted.map((file, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: createPreviewUrl(file),
        roomName: names[idx] || `Room ${draftScenes.length + idx + 1}`,
        description: descs[idx] || "",
      }));

      onDraftScenesChange([...draftScenes, ...appended]);
      setRoomNamesText("");
      setDescriptionsText("");
      return;
    }

    setSelectedFiles(accepted);
  };

  const handleDraftFieldUpdate = (id, patch) => {
    onDraftScenesChange(
      draftScenes.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  const handleDraftReorder = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= draftScenes.length) return;
    const next = [...draftScenes];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onDraftScenesChange(next);
  };

  const handleDraftRemove = (id) => {
    const target = draftScenes.find((s) => s.id === id);
    if (target?.previewUrl) revokePreviewUrl(target.previewUrl);
    onDraftScenesChange(draftScenes.filter((s) => s.id !== id));
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (isDraftMode) return;
    if (selectedFiles.length === 0) {
      toast.error("Select at least one panoramic image");
      return;
    }

    setUploading(true);
    setProgress(0);
    try {
      const names = roomNamesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const descs = descriptionsText.split(",").map((s) => s.trim());

      const updatedTours = await uploadPanoramaScenesToListing({
        listingId,
        files: selectedFiles,
        roomNames: names,
        descriptions: descs,
        startOrder: sortedScenes.length,
        onProgress: setProgress,
      });

      toast.success("360° tour scenes uploaded");
      setSelectedFiles([]);
      setRoomNamesText("");
      setDescriptionsText("");
      if (onUpdated) await onUpdated(updatedTours);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to upload 360° scenes"));
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleSaveMeta = async (tourId) => {
    try {
      const res = await axiosClient.patch(`/listings/${listingId}/tours/${tourId}`, {
        roomName: editName,
        description: editDesc,
      });
      setEditingId(null);
      toast.success("Room info updated");
      if (onUpdated) await onUpdated(res.data.virtualTours);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not update room"));
    }
  };

  const handleReplaceImage = async (tourId, file) => {
    if (!file) return;
    const { accepted } = validatePanoramaFiles([file], 1);
    if (accepted.length === 0) {
      toast.error("Panorama must be JPG, PNG, or WEBP under 15MB");
      return;
    }
    try {
      const formData = new FormData();
      formData.append("panorama", file);
      const res = await axiosClient.patch(`/listings/${listingId}/tours/${tourId}`, formData);
      toast.success("Panorama replaced");
      if (onUpdated) await onUpdated(res.data.virtualTours);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to replace panorama"));
    }
  };

  const handleReorder = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sortedScenes.length) return;
    const reordered = [...sortedScenes];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    try {
      const res = await axiosClient.patch(`/listings/${listingId}/tours/reorder`, {
        sceneIds: reordered.map((s) => s._id),
      });
      toast.success("Tour order updated");
      if (onUpdated) await onUpdated(res.data.virtualTours);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to reorder rooms"));
    }
  };

  const handleDelete = async (tourId) => {
    try {
      const res = await axiosClient.delete(`/listings/${listingId}/tours/${tourId}`);
      toast.success("360° scene deleted");
      if (onUpdated) await onUpdated(res.data.virtualTours);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not delete scene"));
    }
  };

  const PickerFormWrapper = isDraftMode ? "div" : "form";
  const pickerWrapperProps = isDraftMode ? {} : { onSubmit: handleUpload };

  return (
    <div className="p-5 space-y-5 bg-white border border-gray-200 rounded-2xl">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold text-gray-800">Optional 360° Virtual Tour Manager</h3>
          <p className="text-xs text-gray-500">
            Upload equirectangular panoramas (JPG, PNG, WEBP, up to 15MB each). Standard property
            photos remain untouched.
          </p>
        </div>
        {isDraftMode && (
          <span className="px-3 py-1 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-full">
            Optional ({draftScenes.length}/{MAX_PANORAMA_BATCH} queued)
          </span>
        )}
      </div>

      <PickerFormWrapper
        {...pickerWrapperProps}
        className="p-4 space-y-3 border border-gray-200 bg-slate-50 rounded-xl"
      >
        <div>
          <label
            htmlFor={isDraftMode ? "draft-panorama-input" : "live-panorama-input"}
            className="block mb-1 text-xs font-semibold text-gray-700"
          >
            Select 360° Panoramas (up to {remainingSlots || 0} remaining)
          </label>
          <input
            id={isDraftMode ? "draft-panorama-input" : "live-panorama-input"}
            type="file"
            multiple
            disabled={disabled || uploading || remainingSlots === 0}
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="w-full text-xs text-gray-700 disabled:opacity-50"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="text"
            disabled={disabled || uploading}
            placeholder="Room names (comma-separated, e.g. Living Room, Suite)"
            value={roomNamesText}
            onChange={(e) => setRoomNamesText(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-gray-300 rounded-xl"
          />
          <input
            type="text"
            disabled={disabled || uploading}
            placeholder="Room descriptions (comma-separated, optional)"
            value={descriptionsText}
            onChange={(e) => setDescriptionsText(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-gray-300 rounded-xl"
          />
        </div>

        {!isDraftMode && (
          <>
            {uploading && (
              <div className="w-full h-2 overflow-hidden bg-gray-200 rounded-full">
                <div className="h-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
              </div>
            )}

            <button
              type="submit"
              disabled={uploading || selectedFiles.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 disabled:bg-gray-300"
            >
              <FaUpload />
              <span>{uploading ? `Uploading (${progress}%)...` : "Upload 360° Panoramas"}</span>
            </button>
          </>
        )}

        {isDraftMode && draftScenes.length > 0 && (
          <p className="text-[11px] font-medium text-blue-700">
            These 360° panorama scenes will upload automatically right after your property is published.
          </p>
        )}
      </PickerFormWrapper>

      {isDraftMode ? (
        draftScenes.length === 0 ? (
          <p className="text-xs text-gray-500">
            No 360° panoramas queued yet. You can skip this or add scenes now before publishing.
          </p>
        ) : (
          <div className="space-y-3">
            {draftScenes.map((scene, index) => (
              <div
                key={scene.id}
                className="flex flex-col justify-between gap-3 p-3 border border-gray-200 sm:flex-row sm:items-center rounded-xl"
              >
                <div className="flex flex-1 items-center gap-3">
                  {scene.previewUrl ? (
                    <img
                      src={scene.previewUrl}
                      alt={scene.roomName || `Panorama ${index + 1}`}
                      className="object-cover w-20 h-14 rounded-lg bg-gray-100 shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-14 rounded-lg bg-slate-100 flex items-center justify-center text-[10px] text-gray-500 shrink-0">
                      360° Ready
                    </div>
                  )}
                  <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      disabled={disabled}
                      aria-label={`Room name for scene ${index + 1}`}
                      value={scene.roomName}
                      onChange={(e) =>
                        handleDraftFieldUpdate(scene.id, { roomName: e.target.value })
                      }
                      placeholder={`Room ${index + 1}`}
                      className="px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg"
                    />
                    <input
                      type="text"
                      disabled={disabled}
                      aria-label={`Description for scene ${index + 1}`}
                      value={scene.description}
                      onChange={(e) =>
                        handleDraftFieldUpdate(scene.id, { description: e.target.value })
                      }
                      placeholder="Room description (optional)"
                      className="px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    aria-label={`Move draft scene ${index + 1} up`}
                    disabled={disabled || index === 0}
                    onClick={() => handleDraftReorder(index, -1)}
                    className="p-2 text-xs text-gray-700 bg-gray-100 rounded-lg disabled:opacity-40"
                  >
                    <FaArrowUp />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move draft scene ${index + 1} down`}
                    disabled={disabled || index === draftScenes.length - 1}
                    onClick={() => handleDraftReorder(index, 1)}
                    className="p-2 text-xs text-gray-700 bg-gray-100 rounded-lg disabled:opacity-40"
                  >
                    <FaArrowDown />
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Remove draft scene ${scene.roomName || index + 1}`}
                    onClick={() => handleDraftRemove(scene.id)}
                    className="p-2 text-xs text-red-600 rounded-lg bg-red-50 hover:bg-red-100 disabled:opacity-40"
                  >
                    <FaTrash />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : sortedScenes.length === 0 ? (
        <p className="text-xs text-gray-500">No 360° tour scenes uploaded yet.</p>
      ) : (
        <div className="space-y-3">
          {sortedScenes.map((scene, index) => (
            <div
              key={scene._id}
              className="flex flex-col justify-between gap-3 p-3 border border-gray-200 sm:flex-row sm:items-center rounded-xl"
            >
              <div className="flex items-center gap-3">
                <img
                  src={scene.imageUrl}
                  alt={scene.roomName}
                  className="object-cover w-20 h-14 rounded-lg bg-gray-100"
                />
                {editingId === scene._id ? (
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="px-2 py-1 text-xs border border-gray-300 rounded"
                    />
                    <input
                      type="text"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      placeholder="Description"
                      className="block px-2 py-1 text-xs border border-gray-300 rounded"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveMeta(scene._id)}
                        className="px-2.5 py-1 text-[11px] font-bold text-white bg-emerald-600 rounded"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 text-[11px] font-semibold text-gray-700 bg-gray-100 rounded"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-bold text-gray-800">{scene.roomName}</p>
                    {scene.description && (
                      <p className="text-xs text-gray-500">{scene.description}</p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-label="Move scene up"
                  disabled={index === 0}
                  onClick={() => handleReorder(index, -1)}
                  className="p-2 text-xs text-gray-700 bg-gray-100 rounded-lg disabled:opacity-40"
                >
                  <FaArrowUp />
                </button>
                <button
                  type="button"
                  aria-label="Move scene down"
                  disabled={index === sortedScenes.length - 1}
                  onClick={() => handleReorder(index, 1)}
                  className="p-2 text-xs text-gray-700 bg-gray-100 rounded-lg disabled:opacity-40"
                >
                  <FaArrowDown />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(scene._id);
                    setEditName(scene.roomName);
                    setEditDesc(scene.description || "");
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 rounded-lg"
                >
                  Edit Info
                </button>
                <label className="px-2.5 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 rounded-lg cursor-pointer">
                  Replace Image
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleReplaceImage(scene._id, e.target.files?.[0])}
                  />
                </label>
                <button
                  type="button"
                  aria-label={`Delete ${scene.roomName}`}
                  onClick={() => handleDelete(scene._id)}
                  className="p-2 text-xs text-red-600 rounded-lg bg-red-50 hover:bg-red-100"
                >
                  <FaTrash />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
