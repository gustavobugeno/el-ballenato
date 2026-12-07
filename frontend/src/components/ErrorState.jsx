export default function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="rounded-2xl border border-red-900 bg-[#351f2b] p-5 text-sm text-[#ff9ca5]">
      <p>{message}</p>
      {onRetry && <button className="mt-3 font-semibold underline" onClick={onRetry}>Reintentar</button>}
    </div>
  );
}
