import { useContext, useState } from "react";
import toast from "react-hot-toast";
import { FaEdit, FaImage, FaPlay, FaStar, FaTimes, FaTrash, FaVideo } from "react-icons/fa";
import axiosClient, { getApiErrorMessage } from "../../api/axiosClient";
import { userDataContext } from "../../context/contexts";

const MAX_REVIEW_IMAGES = 4;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const MAX_VIDEO_DURATION = 30;

const readVideoMetadata = (file) =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = document.createElement("video");
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      const duration = Number.isFinite(el.duration) ? el.duration : 0;
      resolve({ url, duration });
    };
    el.onerror = () => resolve({ url, duration: 0 });
    el.src = url;
  });

export default function ReviewSection({
  listingId,
  reviews,
  ratingsAverage,
  ratingsCount,
  onReviewChanged,
}) {
  const { UserData } = useContext(userDataContext);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [selectedImages, setSelectedImages] = useState([]);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [editingReviewId, setEditingReviewId] = useState(null);
  const [editRating, setEditRating] = useState(5);
  const [editComment, setEditComment] = useState("");
  const [editRetainedMedia, setEditRetainedMedia] = useState([]);
  const [editNewImages, setEditNewImages] = useState([]);
  const [editNewVideo, setEditNewVideo] = useState(null);
  const [editSaving, setEditSaving] = useState(false);

  const [lightboxImage, setLightboxImage] = useState("");
  const [activeVideoIds, setActiveVideoIds] = useState({});

  const pickImages = (e, existingCount, setter) => {
    const picked = Array.from(e.target.files || []);
    const remaining = Math.max(0, MAX_REVIEW_IMAGES - existingCount);
    const accepted = [];
    for (const file of picked.slice(0, remaining)) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        toast.error("Review photos must be JPG, PNG, or WEBP");
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error(`${file.name} exceeds 5MB limit`);
        continue;
      }
      accepted.push({ file, previewUrl: URL.createObjectURL(file) });
    }
    if (picked.length > remaining) {
      toast.error(`You can attach up to ${MAX_REVIEW_IMAGES} review photos`);
    }
    setter((prev) => [...prev, ...accepted]);
    e.target.value = "";
  };

  const pickVideo = async (e, setter, hasExistingVideo) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (hasExistingVideo) {
      toast.error("Remove the current review video before attaching a new one");
      return;
    }
    if (!["video/mp4", "video/webm", "video/quicktime"].includes(file.type)) {
      toast.error("Review video must be MP4, WEBM, or MOV");
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      toast.error("Review video cannot exceed 50MB");
      return;
    }
    const meta = await readVideoMetadata(file);
    if (meta.duration > MAX_VIDEO_DURATION) {
      URL.revokeObjectURL(meta.url);
      toast.error(`Video is ${meta.duration.toFixed(1)}s. Maximum allowed is 30 seconds.`);
      return;
    }
    setter({ file, previewUrl: meta.url, duration: meta.duration });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!UserData) {
      toast.error("Please log in to submit a review");
      return;
    }
    const trimmed = comment.trim();
    if (trimmed.length < 5 && selectedImages.length === 0 && !selectedVideo) {
      toast.error("Write at least 5 characters or attach photos/video");
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);
    try {
      const formData = new FormData();
      formData.append("rating", String(rating));
      if (trimmed) formData.append("comment", trimmed);
      selectedImages.forEach((item) => formData.append("images", item.file));
      if (selectedVideo?.file) formData.append("video", selectedVideo.file);

      await axiosClient.post(`/listings/${listingId}/reviews`, formData, {
        onUploadProgress: (evt) => {
          if (evt.total) setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
        },
      });
      toast.success("Review submitted");
      setComment("");
      setRating(5);
      selectedImages.forEach((i) => URL.revokeObjectURL(i.previewUrl));
      if (selectedVideo?.previewUrl) URL.revokeObjectURL(selectedVideo.previewUrl);
      setSelectedImages([]);
      setSelectedVideo(null);
      if (onReviewChanged) await onReviewChanged();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not submit review"));
    } finally {
      setSubmitting(false);
      setUploadProgress(0);
    }
  };

  const startEditing = (rev) => {
    setEditingReviewId(rev._id);
    setEditRating(rev.rating);
    setEditComment(rev.comment || "");
    setEditRetainedMedia(rev.media || []);
    setEditNewImages([]);
    setEditNewVideo(null);
  };

  const handleEditSave = async (reviewId) => {
    const trimmed = editComment.trim();
    if (
      trimmed.length < 5 &&
      editRetainedMedia.length === 0 &&
      editNewImages.length === 0 &&
      !editNewVideo
    ) {
      toast.error("Keep at least 5 characters or one photo/video");
      return;
    }

    setEditSaving(true);
    try {
      const formData = new FormData();
      formData.append("rating", String(editRating));
      formData.append("comment", trimmed);
      formData.append(
        "retainMediaIds",
        JSON.stringify(editRetainedMedia.map((m) => m._id || m.publicId)),
      );
      editNewImages.forEach((item) => formData.append("images", item.file));
      if (editNewVideo?.file) formData.append("video", editNewVideo.file);

      await axiosClient.patch(`/listings/${listingId}/reviews/${reviewId}`, formData);
      toast.success("Review updated");
      setEditingReviewId(null);
      editNewImages.forEach((i) => URL.revokeObjectURL(i.previewUrl));
      if (editNewVideo?.previewUrl) URL.revokeObjectURL(editNewVideo.previewUrl);
      if (onReviewChanged) await onReviewChanged();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not update review"));
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async (reviewId) => {
    try {
      await axiosClient.delete(`/listings/${listingId}/reviews/${reviewId}`);
      toast.success("Review deleted");
      if (onReviewChanged) await onReviewChanged();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not delete review"));
    }
  };

  return (
    <section className="p-6 bg-white border border-gray-200 shadow-sm rounded-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-gray-100">
        <h2 className="text-xl font-bold text-gray-800">Guest Reviews</h2>
        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200">
          <FaStar className="text-amber-500" />
          <span className="text-sm font-bold text-gray-800">
            {ratingsCount > 0 ? Number(ratingsAverage).toFixed(1) : "No ratings yet"}
          </span>
          <span className="text-xs text-gray-500">({ratingsCount || 0} reviews)</span>
        </div>
      </div>

      {UserData && (
        <form onSubmit={handleSubmit} className="p-4 space-y-4 border border-gray-200 bg-gray-50 rounded-xl">
          <p className="text-sm font-semibold text-gray-700">
            Leave Feedback (verified guests — text, up to 4 photos, and/or 30s video)
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <label htmlFor="review-rating" className="text-xs font-medium text-gray-600">
                Rating:
              </label>
              <select
                id="review-rating"
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="px-2.5 py-1 text-sm bg-white border border-gray-300 rounded-lg"
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {r} Star{r > 1 ? "s" : ""}
                  </option>
                ))}
              </select>
            </div>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg cursor-pointer hover:bg-blue-100">
              <FaImage />
              <span>Add Photos ({selectedImages.length}/{MAX_REVIEW_IMAGES})</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => pickImages(e, selectedImages.length, setSelectedImages)}
              />
            </label>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg cursor-pointer hover:bg-indigo-100">
              <FaVideo />
              <span>{selectedVideo ? "1 Video Ready" : "Add Short Video (≤ 30s)"}</span>
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => pickVideo(e, setSelectedVideo, Boolean(selectedVideo))}
              />
            </label>
          </div>

          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your experience with cleanliness, location, and host hospitality..."
            className="w-full p-3 text-sm bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
          />

          {(selectedImages.length > 0 || selectedVideo) && (
            <div className="flex flex-wrap gap-3">
              {selectedImages.map((img, i) => (
                <div key={img.previewUrl} className="relative w-20 h-20 overflow-hidden rounded-lg border border-gray-200">
                  <img src={img.previewUrl} alt={`Selected ${i + 1}`} className="object-cover w-full h-full" />
                  <button
                    type="button"
                    aria-label="Remove selected photo"
                    onClick={() => {
                      URL.revokeObjectURL(img.previewUrl);
                      setSelectedImages((prev) => prev.filter((_, idx) => idx !== i));
                    }}
                    className="absolute top-1 right-1 p-1 text-white bg-black/70 rounded-full"
                  >
                    <FaTimes className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
              {selectedVideo && (
                <div className="relative flex items-center gap-2 px-3 py-2 text-xs text-indigo-800 bg-indigo-100 rounded-lg">
                  <FaVideo />
                  <span>
                    {selectedVideo.file.name}
                    {selectedVideo.duration > 0 ? ` (${Math.round(selectedVideo.duration)}s)` : ""}
                  </span>
                  <button
                    type="button"
                    aria-label="Remove selected video"
                    onClick={() => {
                      URL.revokeObjectURL(selectedVideo.previewUrl);
                      setSelectedVideo(null);
                    }}
                    className="p-1 text-indigo-900 hover:text-red-600"
                  >
                    <FaTimes className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          )}

          {submitting && uploadProgress > 0 && (
            <div className="w-full h-2 overflow-hidden bg-gray-200 rounded-full">
              <div
                className="h-full bg-blue-600 transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 disabled:bg-blue-400"
          >
            {submitting ? "Submitting..." : "Submit Review"}
          </button>
        </form>
      )}

      {reviews && reviews.length > 0 ? (
        <div className="space-y-4">
          {reviews.map((rev) => {
            const isAuthor =
              UserData && String(rev.guest?._id || rev.guest) === String(UserData._id);
            const revImages = (rev.media || []).filter((m) => m.type === "image");
            const revVideo = (rev.media || []).find((m) => m.type === "video");
            const isEditing = editingReviewId === rev._id;

            return (
              <div key={rev._id} className="p-4 border border-gray-100 rounded-xl bg-slate-50 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-gray-800">{rev.guest?.name || "Guest"}</p>
                    <p className="text-xs text-gray-400">
                      {new Date(rev.createdAt).toLocaleDateString()}
                      {rev.editedAt ? " · Edited" : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1 text-xs font-bold text-amber-600">
                      <FaStar /> {rev.rating}
                    </span>
                    {isAuthor && !isEditing && (
                      <>
                        <button
                          type="button"
                          aria-label="Edit review"
                          onClick={() => startEditing(rev)}
                          className="text-xs text-blue-600 hover:text-blue-800"
                        >
                          <FaEdit />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete review"
                          onClick={() => handleDelete(rev._id)}
                          className="text-xs text-red-500 hover:text-red-700"
                        >
                          <FaTrash />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <div className="p-3 bg-white border border-gray-200 rounded-xl space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        value={editRating}
                        onChange={(e) => setEditRating(Number(e.target.value))}
                        aria-label="Edit rating"
                        className="px-2.5 py-1 text-xs bg-white border border-gray-300 rounded-lg"
                      >
                        {[5, 4, 3, 2, 1].map((r) => (
                          <option key={r} value={r}>
                            {r} Stars
                          </option>
                        ))}
                      </select>
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 rounded-lg cursor-pointer">
                        <FaImage /> Add Photos
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          className="hidden"
                          onChange={(e) =>
                            pickImages(
                              e,
                              editRetainedMedia.filter((m) => m.type === "image").length +
                                editNewImages.length,
                              setEditNewImages,
                            )
                          }
                        />
                      </label>
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 rounded-lg cursor-pointer">
                        <FaVideo /> Add Video
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime"
                          className="hidden"
                          onChange={(e) =>
                            pickVideo(
                              e,
                              setEditNewVideo,
                              editRetainedMedia.some((m) => m.type === "video") ||
                                Boolean(editNewVideo),
                            )
                          }
                        />
                      </label>
                    </div>
                    <textarea
                      rows={3}
                      value={editComment}
                      onChange={(e) => setEditComment(e.target.value)}
                      className="w-full p-2.5 text-sm border border-gray-300 rounded-lg"
                    />
                    <div className="flex flex-wrap gap-2">
                      {editRetainedMedia.map((m) => (
                        <div
                          key={m._id || m.publicId}
                          className="relative flex items-center gap-1 px-2 py-1 text-xs bg-slate-100 border border-gray-200 rounded-lg"
                        >
                          <span>{m.type === "video" ? "Video clip" : "Photo"}</span>
                          <button
                            type="button"
                            aria-label="Remove existing media"
                            onClick={() =>
                              setEditRetainedMedia((prev) =>
                                prev.filter((item) => (item._id || item.publicId) !== (m._id || m.publicId)),
                              )
                            }
                            className="text-red-600"
                          >
                            <FaTimes className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={editSaving}
                        onClick={() => handleEditSave(rev._id)}
                        className="px-4 py-1.5 text-xs font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                      >
                        {editSaving ? "Saving..." : "Save Review"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingReviewId(null)}
                        className="px-4 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 rounded-lg"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {rev.comment && <p className="text-sm text-gray-700">{rev.comment}</p>}

                    {revImages.length > 0 && (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {revImages.map((img, i) => (
                          <button
                            key={img._id || img.url}
                            type="button"
                            onClick={() => setLightboxImage(img.url)}
                            className="overflow-hidden border border-gray-200 rounded-lg h-24 bg-gray-100 hover:opacity-90"
                          >
                            <img
                              src={img.url}
                              alt={`Guest review photo ${i + 1}`}
                              loading="lazy"
                              className="object-cover w-full h-full"
                            />
                          </button>
                        ))}
                      </div>
                    )}

                    {revVideo && (
                      <div className="max-w-md overflow-hidden rounded-xl border border-gray-200 bg-slate-900">
                        {activeVideoIds[rev._id] ? (
                          <video
                            src={revVideo.url}
                            poster={revVideo.posterUrl || undefined}
                            controls
                            preload="metadata"
                            className="w-full max-h-64"
                          />
                        ) : (
                          <div className="relative h-44 flex items-center justify-center">
                            {revVideo.posterUrl && (
                              <img
                                src={revVideo.posterUrl}
                                alt="Guest review video thumbnail"
                                loading="lazy"
                                className="object-cover w-full h-full opacity-75"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setActiveVideoIds((prev) => ({ ...prev, [rev._id]: true }))
                              }
                              className="absolute flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-blue-600 rounded-full shadow-lg hover:bg-blue-700"
                            >
                              <FaPlay className="w-3 h-3" />
                              <span>Play Guest Video ({Math.round(revVideo.duration || 0)}s)</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-gray-500">No reviews yet. Be the first guest to review this stay.</p>
      )}

      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
          onClick={() => setLightboxImage("")}
        >
          <div className="relative max-w-3xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="Close photo preview"
              onClick={() => setLightboxImage("")}
              className="absolute top-3 right-3 p-2 text-white bg-black/60 rounded-full hover:bg-black/80"
            >
              <FaTimes />
            </button>
            <img
              src={lightboxImage}
              alt="Review photo full preview"
              className="max-h-[85vh] rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </section>
  );
}
