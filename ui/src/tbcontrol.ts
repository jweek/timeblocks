/**
 * Base of every control. A control adds one root element to its container, keeps its options,
 * and removes everything it added when it is destroyed.
 */
export abstract class TBControl<O extends object> {
  /** an id no form has */
  private static readonly NO_FORM = "timeblocks-no-form";

  protected readonly container: HTMLElement;
  protected readonly root: HTMLElement;
  protected options: O;
  private readonly cleanups: (() => void)[] = [];

  /**
   * @param container the element the control is drawn in
   * @param className the class of the root element, such as "tb-scrubber"
   * @param options the options of the control, with every default filled in
   */
  protected constructor(container: HTMLElement, className: string, options: O) {
    this.container = container;
    this.options = options;
    this.root = document.createElement("div");
    this.root.className = className;
    container.appendChild(this.root);
  }

  /** changes some options and draws again */
  setOptions(partial: Partial<O>): void {
    this.options = { ...this.options, ...partial };
    this.optionsChanged(partial);
  }

  /** removes the root element and every listener */
  destroy(): void {
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    this.root.remove();
  }

  /** called after setOptions, with the options that were given */
  protected abstract optionsChanged(partial: Partial<O>): void;

  /** adds a listener that is removed on destroy */
  protected listen<K extends keyof HTMLElementEventMap>(
    target: HTMLElement | Window | Document,
    type: K | string,
    handler: (event: any) => void,
    options?: AddEventListenerOptions
  ): void {
    target.addEventListener(type, handler, options);
    this.cleanups.push(() => target.removeEventListener(type, handler, options));
  }

  /** runs something when the control is destroyed */
  protected onDestroy(cleanup: () => void): void {
    this.cleanups.push(cleanup);
  }

  /** calls back when the theme changes: the preferred color scheme, or data-theme on an ancestor */
  protected watchTheme(callback: () => void): void {
    const query = window.matchMedia?.("(prefers-color-scheme: dark)");
    query?.addEventListener("change", callback);
    this.onDestroy(() => query?.removeEventListener("change", callback));
    const observer = new MutationObserver(callback);
    for (let node: HTMLElement | null = this.container; node; node = node.parentElement) {
      observer.observe(node, { attributes: true, attributeFilter: ["data-theme", "class"] });
    }
    this.onDestroy(() => observer.disconnect());
  }

  /** the computed value of a custom property such as "--tb-text" on the root element */
  protected cssVar(name: string, fallback: string): string {
    return getComputedStyle(this.root).getPropertyValue(name).trim() || fallback;
  }

  /** makes an element with a class and children */
  protected el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className: string = "",
    ...children: (string | Node)[]
  ): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    if (className) node.className = className;
    // a control's own fields are no part of a form around it: they are not sent or reset, and Enter in one does not submit
    if (tag === "input" || tag === "select" || tag === "textarea") node.setAttribute("form", TBControl.NO_FORM);
    node.append(...children);
    return node;
  }

  /** a button. A pressed button has aria-pressed set */
  protected button(
    label: string,
    onClick: () => void,
    options: { pressed?: boolean; disabled?: boolean; title?: string; className?: string } = {}
  ): HTMLButtonElement {
    const node = this.el("button", options.className ?? "tb-button", label);
    node.type = "button";
    if (options.pressed !== undefined) node.setAttribute("aria-pressed", String(options.pressed));
    if (options.title) node.title = options.title;
    node.disabled = options.disabled ?? false;
    node.addEventListener("click", onClick);
    return node;
  }

  /** a select of [value, label] pairs */
  protected select(
    choices: string[][],
    value: string,
    onChange: (value: string) => void,
    className: string = "tb-select"
  ): HTMLSelectElement {
    const node = this.el("select", className);
    for (const [key, label] of choices) node.add(new Option(label, key));
    node.value = value;
    node.addEventListener("change", () => onChange(node.value));
    return node;
  }

  /** a text or number field that reports on change */
  protected field(
    type: string,
    value: string,
    placeholder: string,
    onChange: (value: string) => void,
    className: string = "tb-input"
  ): HTMLInputElement {
    const node = this.el("input", className);
    node.type = type;
    node.value = value;
    node.placeholder = placeholder;
    node.addEventListener("change", () => onChange(node.value));
    return node;
  }
}
