export function LoadingRows({
  label,
  count = 3,
}: {
  label: string;
  count?: number;
}) {
  return (
    <div className="loadingRows" role="status">
      <span className="aiHidden">{label}</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} aria-hidden="true" className="loadingRow">
          <span className="shimmer" />
          <span className="shimmer" />
          <span className="shimmer" />
        </div>
      ))}
    </div>
  );
}
