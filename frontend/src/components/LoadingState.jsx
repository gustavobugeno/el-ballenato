export default function LoadingState({ message = "Cargando información..." }) {
  return <div className="rounded-2xl border border-[#2b3a51] bg-[#1d2b40] p-8 text-center text-sm text-[#9cafc6]">{message}</div>;
}
