import { useState } from "react";
import toast from "react-hot-toast";
import { FaTrash, FaUpload } from "react-icons/fa";
import axiosClient, { getApiErrorMessage } from "../../api/axiosClient";

const MAX_DURATION_SECONDS = 30;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export default function VideoManager({ listingId, video, onUpdated }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [durationSec, setDurationSec] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const inspectClientVideo = (file) =>
    new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const el = document.createElement("video");
      el.preload = "metadata";
      el.onloadedmetadata = () => {
        const dur = Number.isFinite(el.duration) ? el.duration : 0;
        resolve({ url, duration: dur });
      };
      el.onerror = () => resolve({ url, duration: 0 });
      el.src = url;
    });

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!["video/mp4", "video/webm", "video/quicktime"].includes(file.type)) {
      toast.error("Only MP4, WEBM, and MOV videos are allowed");
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      toast.error("Video file cannot exceed 50MB");
      return;
    }

    const { url, duration } = await inspectClientVideo(file);
    if (duration > MAX_DURATION_SECONDS) {
      URL.revokeObjectURL(url);
      toast.error(`Video is ${duration.toFixed(1)}s. Maximum allowed duration is 30 seconds.`);
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(url);
    setDurationSec(duration);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;
    setUploading(true);
    setProgress(0);
    try {
      const formData = new FormData();
      formData.append("video", selectedFile);
      const res = await axiosClient.post(`/listings/${listingId}/video`, formData, {
        onUploadProgress: (evt) => {
          if (evt.total) setProgress(Math.round((evt.loaded * 100) / evt.total));
        },
      });
      toast.success("Showcase video uploaded");
      setSelectedFile(null);
      setPreviewUrl("");
      if (onUpdated) await onUpdated(res.data.propertyVideo);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Video upload failed"));
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleDelete = async () => {
    try {
      await axiosClient.delete(`/listings/${listingId}/video`);
      toast.success("Showcase video deleted");
      if (onUpdated) await onUpdated(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not delete showcase video"));
    }
  };

  return (
    <div className="p-5 space-y-4 bg-white border border-gray-200 rounded-2xl">
      <div>
        <h3 className="text-lg font-bold text-gray-800">Optional Property Showcase Video</h3>
        <p className="text-xs text-gray-500">
          Maximum duration: 30 seconds (MP4, WEBM, or MOV, max 50MB). Verified on server.
        </p>
      </div>

      {video?.url && (
        <div className="p-3 space-y-2 border border-gray-200 bg-slate-50 rounded-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-700">
              Current Showcase Video ({Math.round(video.duration || 0)}s)
            </span>
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-red-700 bg-red-50 rounded-lg hover:bg-red-100"
            >
              <FaTrash /> Delete Video
            </button>
          </div>
          <video
            controls
            preload="none"
            poster={video.posterUrl}
            src={video.url}
            className="w-full max-h-60 rounded-xl bg-black"
          />
        </div>
      )}

      <form onSubmit={handleUpload} className="p-4 space-y-3 border border-gray-200 bg-slate-50 rounded-xl">
        <input
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          onChange={handleFileChange}
          className="w-full text-xs text-gray-700"
        />

        {previewUrl && (
          <div className="space-y-1">
            <p className="text-xs text-gray-600">
              Preview ({durationSec > 0 ? `${durationSec.toFixed(1)}s` : "checking on server"})
            </p>
            <video controls src={previewUrl} className="w-full max-h-52 rounded-xl bg-black" />
          </div>
        )}

        {uploading && (
          <div className="w-full h-2 overflow-hidden bg-gray-200 rounded-full">
            <div className="h-full bg-indigo-600 transition-all" style={{ width: `${progress}%` }} />
          </div>
        )}

        <button
          type="submit"
          disabled={uploading || !selectedFile}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:bg-gray-300"
        >
          <FaUpload />
          <span>
            {uploading
              ? `Uploading (${progress}%)...`
              : video?.url
                ? "Replace Showcase Video"
                : "Upload Showcase Video"}
          </span>
        </button>
      </form>
    </div>
  );
}
