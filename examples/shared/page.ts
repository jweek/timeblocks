// What every example page shares: the schedule box and the error line.

export function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error("No element with id " + id);
  return found as T;
}

export function message(error: unknown): string {
  if (error instanceof Error) return error.message;
  const response = error as { error?: string };
  return response?.error ?? String(error);
}

/** "2023-01-05" as local year, month (0-11) and day */
export function dateParts(value: string): [number, number, number] {
  const [y, m, d] = value.split("-").map(Number);
  return [y, m - 1, d];
}

/** calls render now and on every change to an input, showing anything it throws */
export function onChange(render: () => void | Promise<void>): void {
  const run = async () => {
    const error = element("error");
    error.textContent = "";
    try {
      await render();
    } catch (thrown) {
      error.textContent = message(thrown);
    }
  };
  document.querySelectorAll("textarea, input, select").forEach((input) => input.addEventListener("input", run));
  run();
}

/** a select with auto, light and dark that sets data-theme on the page. That is all a theme switch is */
export function themeSwitch(): void {
  const select = element<HTMLSelectElement>("theme");
  const apply = () => {
    if (select.value === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", select.value);
  };
  select.addEventListener("change", apply);
  apply();
}
