import { useEffect, useRef, useState } from "react";
import { Viewer } from "@photo-sphere-viewer/core";
import "@photo-sphere-viewer/core/index.css";
import { FaCube } from "react-icons/fa";

export default function PanoramaViewer({ scenes = [] }) {
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewerError, setViewerError] = useState("");

  const sortedScenes = [...scenes].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const safeIndex = activeIndex < sortedScenes.length ? activeIndex : 0;
  const activeScene = sortedScenes[safeIndex] || null;

  useEffect(() => {
    if (!containerRef.current || !activeScene?.imageUrl) {
      return undefined;
    }

    try {
      viewerRef.current = new Viewer({
        container: containerRef.current,
        panorama: activeScene.imageUrl,
        caption: activeScene.roomName,
        navbar: ["zoom", "move", "caption", "fullscreen"],
        defaultZoomLvl: 50,
        touchmoveTwoFingers: false,
        mousewheelCtrlKey: false,
      });
    } catch {
      Promise.resolve().then(() => setViewerError("Could not initialize 360° viewer on this device"));
    }

    return () => {
      if (viewerRef.current) {
        try {
          viewerRef.current.destroy();
        } catch {
          viewerRef.current = null;
        }
        viewerRef.current = null;
      }
    };
  }, [activeScene?.imageUrl, activeScene?.roomName]);

  if (sortedScenes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center border border-dashed border-slate-300 bg-slate-50 rounded-2xl">
        <div className="flex items-center justify-center w-12 h-12 mb-3 text-blue-600 bg-blue-100 rounded-full">
          <FaCube className="w-5 h-5" />
        </div>
        <h3 className="text-base font-bold text-gray-800">
          360° virtual tour not available for this property.
        </h3>
        <p className="max-w-md mt-1 text-xs text-gray-500">
          The host has not added panoramic room views yet. You can still inspect all standard
          property photos above.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-gray-900">{activeScene.roomName}</p>
          {activeScene.description && (
            <p className="text-xs text-gray-500">{activeScene.description}</p>
          )}
        </div>
        <span className="px-3 py-1 text-xs font-semibold text-blue-700 bg-blue-50 rounded-full">
          Scene {safeIndex + 1} of {sortedScenes.length} · Drag or pinch to look around
        </span>
      </div>

      {viewerError ? (
        <div className="p-6 text-sm text-center text-red-700 border border-red-200 bg-red-50 rounded-2xl">
          {viewerError}
        </div>
      ) : (
        <div
          ref={containerRef}
          className="w-full h-[280px] sm:h-[360px] md:h-[440px] overflow-hidden rounded-2xl border border-gray-200 bg-slate-900"
        />
      )}

      {sortedScenes.length > 1 && (
        <div className="flex gap-3 pb-1 overflow-x-auto">
          {sortedScenes.map((scene, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={scene._id || idx}
                type="button"
                onClick={() => {
                  setViewerError("");
                  setActiveIndex(idx);
                }}
                className={`flex items-center gap-2.5 p-2 pr-3 min-w-fit rounded-xl border transition-all ${
                  isActive
                    ? "border-blue-600 bg-blue-50 shadow-sm"
                    : "border-gray-200 bg-white hover:border-blue-300"
                }`}
              >
                <img
                  src={scene.imageUrl}
                  alt={scene.roomName}
                  loading="lazy"
                  className="object-cover w-12 h-9 rounded-lg bg-gray-100"
                />
                <span
                  className={`text-xs font-semibold ${
                    isActive ? "text-blue-700" : "text-gray-700"
                  }`}
                >
                  {scene.roomName}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
