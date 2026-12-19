"use client";
import { useEffect } from "react";

/** Shows only the settings of the chosen Exercise type: sections marked data-for-type are hidden unless they match the Type select. */
export function TypeSwitch() {
  useEffect(() => {
    const select = document.querySelector<HTMLSelectElement>('select[name="type"]');
    if (!select) return;
    const apply = () => document.querySelectorAll<HTMLElement>("[data-for-type]").forEach((s) => (s.hidden = s.dataset.forType !== select.value));
    apply();
    select.addEventListener("change", apply);
    return () => select.removeEventListener("change", apply);
  }, []);
  return null;
}
