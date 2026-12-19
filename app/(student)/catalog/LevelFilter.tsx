"use client";
import { useRouter } from "next/navigation";

/** The level filter: lists the Levels the Teacher typed; picking one only narrows the list. */
export function LevelFilter({ levels, current, label, all }: { levels: string[]; current: string; label: string; all: string }) {
  const router = useRouter();
  return (
    <select
      aria-label={label}
      className="select"
      value={current}
      onChange={(e) => router.push(e.target.value ? `/catalog?level=${encodeURIComponent(e.target.value)}` : "/catalog")}
    >
      <option value="">{all}</option>
      {levels.map((l) => (
        <option key={l} value={l}>{l}</option>
      ))}
    </select>
  );
}
