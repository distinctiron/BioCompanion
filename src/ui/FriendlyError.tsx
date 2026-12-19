"use client";
/** What a page shows when loading or saving fails: a friendly message and a Try again button. */
export function FriendlyError({ title, message, retryLabel, onRetry }: { title: string; message: string; retryLabel: string; onRetry: () => void }) {
  return (
    <div className="alert error" role="alert">
      <div>
        <strong>{title}</strong>
        <p>{message}</p>
      </div>
      <button type="button" className="btn primary small" onClick={onRetry}>
        {retryLabel}
      </button>
    </div>
  );
}
