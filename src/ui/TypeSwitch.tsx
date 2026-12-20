"use client";
import { useEffect } from "react";

/** Shows only the settings of the chosen Exercise type: sections marked data-for-type (one type, or several separated by spaces) are hidden unless one matches the Type select. */
export function TypeSwitch() {
  useEffect(() => {
    const select = document.querySelector<HTMLSelectElement>('select[name="type"]');
    if (!select) return;
    const apply = () => document.querySelectorAll<HTMLElement>("[data-for-type]").forEach((s) => (s.hidden = !(s.dataset.forType ?? "").split(" ").includes(select.value)));
    apply();
    select.addEventListener("change", apply);
    return () => select.removeEventListener("change", apply);
  }, []);
  return null;
}
