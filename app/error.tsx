"use client";

export default function ErrorPage() {
  return (
    <main className="mobilePage">
      <div className="loadFailure" role="alert">
        <h1>Couldn’t open this page</h1>
        <p>Check your connection, then retry or choose another tab.</p>
        <button type="button" onClick={() => location.reload()}>
          Retry
        </button>
      </div>
    </main>
  );
}
