import { useState } from "react";
import { FaPlay, FaVideo } from "react-icons/fa";

export default function PropertyVideoSection({ video, fallbackPoster }) {
  const [activated, setActivated] = useState(false);

  if (!video?.url) {
    return (
      <section className="p-6 bg-white border border-gray-200 shadow-sm rounded-2xl">
        <h2 className="mb-3 text-xl font-bold text-gray-800">Property Showcase Video</h2>
        <div className="flex flex-col items-center justify-center p-6 text-center border border-dashed border-slate-300 bg-slate-50 rounded-xl">
          <FaVideo className="w-6 h-6 mb-2 text-gray-400" />
          <p className="text-sm font-semibold text-gray-700">
            No showcase video available for this property.
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Explore the photo gallery above for full property views.
          </p>
        </div>
      </section>
    );
  }

  const poster = video.posterUrl || fallbackPoster;

  return (
    <section className="p-6 bg-white border border-gray-200 shadow-sm rounded-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold text-gray-800">Property Showcase Video</h2>
        {video.duration > 0 && (
          <span className="px-3 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 rounded-full">
            Duration: {Math.round(video.duration)}s
          </span>
        )}
      </div>

      {!activated ? (
        <div className="relative overflow-hidden bg-slate-900 rounded-2xl aspect-video max-h-[420px]">
          {poster && (
            <img
              src={poster}
              alt="Property video preview"
              loading="lazy"
              className="object-cover w-full h-full opacity-75"
            />
          )}
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-black/40">
            <button
              type="button"
              onClick={() => setActivated(true)}
              className="flex items-center gap-3 px-6 py-3 text-sm font-bold text-white transition-transform bg-blue-600 rounded-full shadow-xl hover:bg-blue-700 hover:scale-105"
            >
              <FaPlay />
              <span>Play Showcase Video</span>
            </button>
            <p className="mt-2 text-xs text-white/90">
              Video loads on demand to save bandwidth
            </p>
          </div>
        </div>
      ) : (
        <video
          controls
          playsInline
          autoPlay
          preload="metadata"
          poster={poster}
          src={video.url}
          className="w-full overflow-hidden bg-black rounded-2xl max-h-[440px]"
        />
      )}
    </section>
  );
}
