import axiosClient from "../api/axiosClient";

export const ALLOWED_PANORAMA_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_PANORAMA_BYTES = 15 * 1024 * 1024;
export const MAX_PANORAMA_BATCH = 6;
export const MAX_TOUR_SCENES = 12;

export const validatePanoramaFiles = (pickedFiles = [], maxAllowed = MAX_PANORAMA_BATCH) => {
  const accepted = [];
  let rejectedTypeOrSize = 0;
  let rejectedOverflow = 0;

  for (const file of pickedFiles) {
    const validType = ALLOWED_PANORAMA_TYPES.includes(file.type);
    const validSize = file.size <= MAX_PANORAMA_BYTES;
    if (!validType || !validSize) {
      rejectedTypeOrSize += 1;
      continue;
    }
    if (accepted.length >= maxAllowed) {
      rejectedOverflow += 1;
      continue;
    }
    accepted.push(file);
  }

  return { accepted, rejectedTypeOrSize, rejectedOverflow };
};

export const uploadPanoramaScenesToListing = async ({
  listingId,
  files = [],
  roomNames = [],
  descriptions = [],
  startOrder = 0,
  onProgress,
}) => {
  const formData = new FormData();
  const normalizedNames = files.map((_, idx) => {
    const candidate = String(roomNames[idx] || "").trim();
    return candidate || `Room ${startOrder + idx + 1}`;
  });
  const normalizedDescs = files.map((_, idx) => String(descriptions[idx] || "").trim());

  files.forEach((file) => formData.append("panoramas", file));
  if (normalizedNames.length > 0) {
    formData.append("roomNames", JSON.stringify(normalizedNames));
  }
  if (normalizedDescs.some(Boolean)) {
    formData.append("descriptions", JSON.stringify(normalizedDescs));
  }

  const res = await axiosClient.post(`/listings/${listingId}/tours`, formData, {
    onUploadProgress: (evt) => {
      if (onProgress && evt.total) {
        onProgress(Math.round((evt.loaded * 100) / evt.total));
      }
    },
  });
  return res.data.virtualTours || [];
};
