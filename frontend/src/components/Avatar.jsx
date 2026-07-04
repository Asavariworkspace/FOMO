export default function Avatar({ name, src, size = "md" }) {
  const s = size === "sm" ? "w-7 h-7 text-xs" : size === "lg" ? "w-16 h-16 text-lg" : "w-9 h-9 text-sm";
  if (src) return <img src={src} className={`${s} rounded-md object-cover shrink-0`} alt={name} />;
  return (
    <div className={`${s} rounded-md bg-brand-500/20 text-brand-400 font-semibold flex items-center justify-center shrink-0 border border-[var(--border-default)]`}>
      {name?.[0]?.toUpperCase() || "?"}
    </div>
  );
}