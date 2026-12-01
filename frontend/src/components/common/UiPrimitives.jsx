export function SkeletonCard() {
  return (
    <div className="w-full max-w-[360px] h-[420px] bg-white rounded-2xl shadow-md overflow-hidden animate-pulse border border-gray-100">
      <div className="w-full h-[62%] bg-gray-200" />
      <div className="p-4 space-y-3">
        <div className="w-2/3 h-3 bg-gray-200 rounded" />
        <div className="w-full h-4 bg-gray-200 rounded" />
        <div className="flex items-center justify-between pt-4 border-t border-gray-100">
          <div className="w-24 h-5 bg-gray-200 rounded" />
          <div className="w-14 h-5 bg-gray-200 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center bg-white border border-gray-200 shadow-sm rounded-2xl">
      <h3 className="text-xl font-bold text-gray-800">{title}</h3>
      <p className="max-w-md mt-2 text-sm text-gray-500">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="px-6 py-2.5 mt-5 text-sm font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center border border-red-200 bg-red-50 rounded-2xl">
      <h3 className="text-lg font-bold text-red-800">Something went wrong</h3>
      <p className="max-w-md mt-1 text-sm text-red-600">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-5 py-2 mt-4 text-sm font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700 transition-colors"
        >
          Try Again
        </button>
      )}
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  loading = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  const confirmStyle =
    variant === "danger"
      ? "bg-red-600 hover:bg-red-700 text-white"
      : "bg-blue-600 hover:bg-blue-700 text-white";

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md p-6 bg-white shadow-2xl rounded-2xl">
        <h2 className="text-xl font-bold text-gray-800">{title}</h2>
        <p className="mt-2 text-sm text-gray-600">{message}</p>
        <div className="flex justify-end gap-3 mt-6">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-5 py-2 text-sm font-semibold text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`px-5 py-2 text-sm font-semibold rounded-xl ${confirmStyle}`}
          >
            {loading ? "Processing..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
