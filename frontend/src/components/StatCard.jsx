export default function StatCard({ label, value, icon: Icon, tone = "green", detail }) {
  const tones = {
    green: "bg-[#153846] text-[#31c5f4]",
    amber: "bg-[#3a3425] text-[#efb84c]",
    red: "bg-[#402a35] text-[#ff7483]",
    blue: "bg-[#243752] text-[#87baff]",
  };
  return (
    <article className="rounded-2xl border border-[#2b3a51] bg-[#1d2b40] p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-[#9cafc6]">{label}</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight">{value ?? "—"}</p>
          {detail && <p className="mt-1 text-xs text-[#8295af]">{detail}</p>}
        </div>
        <span className={`rounded-xl p-3 ${tones[tone]}`}><Icon size={20} /></span>
      </div>
    </article>
  );
}
