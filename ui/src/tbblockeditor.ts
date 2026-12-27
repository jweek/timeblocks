import { TimeBlocks } from "timeblocks";
import { TBControl } from "./tbcontrol";
import { TBBlockEditorOptions } from "./tbblockeditoroptions";
import { BlockTree, BlockSide } from "./blocktree";
import { BlockType } from "./blocktype";
import { EditBlock } from "./editblock";
import { EditComment } from "./editcomment";
import { EditGroup } from "./editgroup";
import { EditNode } from "./editnode";
import { EditOp } from "./editoperator";

/**
 * Edits a schedule as blocks. Groups hold a row of blocks with an operator between each pair.
 * Between the blocks, and at both ends of every group, a spacer adds a block or joins its
 * neighbors in a group. A group takes in or pushes out the blocks next to it at either end.
 */
export class TBBlockEditor extends TBControl<TBBlockEditorOptions> {
  private static readonly TYPES: BlockType[] = ["DW", "DM", "RDM", "M", "Y", "D", "H", "N", "S", "T", "R", "REF", "ALL", "NONE"];
  private static readonly NAMES: Record<BlockType, string> = {
    DW: "Day of week", DM: "Day of month", RDM: "Reversed DM", M: "Month", Y: "Year", D: "Date", H: "Hour", N: "Minute",
    S: "Second", T: "Time", R: "Repeat", REF: "Query reference", ALL: "All time", NONE: "No time",
  };
  /** the color family of each block type, as a class */
  private static readonly KINDS: Record<BlockType, string> = {
    DW: "tb-blocks__block--calendar", DM: "tb-blocks__block--calendar", RDM: "tb-blocks__block--calendar", M: "tb-blocks__block--calendar",
    Y: "tb-blocks__block--calendar", D: "tb-blocks__block--calendar",
    H: "tb-blocks__block--time", N: "tb-blocks__block--time", S: "tb-blocks__block--time", T: "tb-blocks__block--time",
    R: "tb-blocks__block--repeat", REF: "tb-blocks__block--constant", ALL: "tb-blocks__block--constant", NONE: "tb-blocks__block--constant",
  };
  /** the name in the Add block menu, where it is not the lower case name */
  private static readonly MENU_NAMES: Partial<Record<BlockType, string>> = { RDM: "reversed DM", REF: "query reference" };
  private static readonly OPERATORS = [["AND", "AND"], ["OR", "OR"], ["+", "+"], ["-", "-"]];
  private static readonly UNITS = [["Y", "years"], ["M", "months"], ["W", "weeks"], ["D", "days"], ["H", "hours"], ["N", "minutes"], ["S", "seconds"]];

  private tree = new BlockTree();
  private text = "";
  private error = "";
  private readonly body: HTMLElement;
  private readonly message: HTMLElement;

  constructor(container: HTMLElement, options: TBBlockEditorOptions = {}) {
    super(container, "tb-blocks", options);
    this.message = this.el("div", "tb-blocks__error");
    this.message.setAttribute("role", "alert");
    this.body = this.el("div", "tb-blocks__body");
    this.root.append(this.message, this.body);
    this.load(options.schedule ?? "");
  }

  /** the text of the schedule as it is now. A block that is not complete is left out. Every edit lays the whole schedule out again */
  getSchedule(): string {
    return this.text;
  }

  /** why the last text given to setSchedule could not be read, or "" */
  getError(): string {
    return this.error;
  }

  /** shows another schedule. If it cannot be read the editor keeps the one it has and reports why */
  setSchedule(text: string): void {
    this.load(text);
  }

  protected optionsChanged(partial: Partial<TBBlockEditorOptions>): void {
    if (partial.schedule !== undefined) this.load(partial.schedule);
    else if (partial.references !== undefined) this.render();
  }

  // ---- state ----

  /** why the library rejects the text, or "" */
  private libraryError(text: string): string {
    try {
      // a reference is any schedule here: the file checks it
      new TimeBlocks(text.replace(/@[A-Za-z][A-Za-z0-9_]*/g, "ALL"), { timeZone: this.options.timeZone });
      return "";
    } catch (thrown) {
      return thrown instanceof Error ? thrown.message : String(thrown);
    }
  }

  private accepts = (text: string): boolean => this.libraryError(text) === "";

  private load(text: string): void {
    const empty = text.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "").trim() === "";
    let tree: BlockTree;
    try {
      const problem = empty ? "" : this.libraryError(text);
      if (problem) throw new Error(problem);
      tree = BlockTree.parse(text);
    } catch (thrown) {
      this.error = thrown instanceof Error ? thrown.message : String(thrown);
      this.message.textContent = this.error;
      return;
    }
    this.tree = tree;
    this.text = text;
    this.error = "";
    this.message.textContent = "";
    this.render();
  }

  /** after an edit: writes the text, draws and tells the page */
  private edited(): void {
    this.text = this.tree.write(this.accepts);
    this.render();
    this.options.onChange?.(this.text);
  }

  private edit(change: () => void): () => void {
    return () => {
      change();
      this.edited();
    };
  }

  // ---- drawing ----

  private render(): void {
    this.body.replaceChildren(this.group(this.tree.root));
  }

  private operand(node: EditNode): HTMLElement {
    const box = node instanceof EditGroup ? this.groupBox(node) : this.block(node as EditBlock);
    if (!node.comments.length) return box;
    return this.el("div", "tb-blocks__operand", ...node.comments.map((comment) => this.comment(node, comment)), box);
  }

  /** a comment as an object of its own, shown above what it belongs to */
  private comment(owner: EditNode, comment: EditComment): HTMLElement {
    const text = this.el("textarea", "tb-input tb-blocks__comment-text") as HTMLTextAreaElement;
    text.value = comment.text;
    text.rows = Math.max(1, comment.text.split("\n").length);
    text.placeholder = "Comment";
    text.setAttribute("aria-label", "Comment");
    // grows with its lines while typing. Where the browser supports it, the stylesheet also grows it with wrapped lines
    this.listen(text, "input", () => { text.rows = Math.max(1, text.value.split("\n").length); });
    this.listen(text, "change", () => {
      comment.text = text.value;
      this.edited();
    });
    return this.el("div", "tb-blocks__comment", text,
      this.button("Remove", this.edit(() => this.tree.removeComment(owner, comment)), { className: "tb-button tb-blocks__remove", title: "Remove this comment" }));
  }

  /** the operands of a group with a spacer before, between and after them */
  private group(group: EditGroup): HTMLElement {
    const items = this.el("div", "tb-blocks__items");
    group.items.forEach((item, i) => {
      items.append(this.spacer(group, i), this.operand(item));
    });
    items.append(this.spacer(group, group.items.length));
    for (const comment of group.endComments) items.append(this.comment(group, comment));
    return items;
  }

  private spacer(group: EditGroup, at: number): HTMLElement {
    const inside = at > 0 && at < group.items.length;
    // between two operands a spacer is a piece with an operator. At an end it is an empty slot
    const spacer = this.el("div", "tb-blocks__spacer");
    if (!inside) spacer.classList.add("tb-blocks__spacer--slot");
    if (at === group.items.length) spacer.classList.add("tb-blocks__spacer--last");
    if (inside) {
      const op = this.select(
        TBBlockEditor.OPERATORS,
        group.ops[at - 1],
        (value) => { this.tree.setOp(group, at - 1, value as EditOp); this.edited(); },
        "tb-select tb-blocks__operator"
      );
      op.setAttribute("aria-label", "Operator");
      spacer.append(op);
    }
    const add = this.select(
      [["", "Add block"], ...TBBlockEditor.TYPES.filter((type) => type !== "REF" || this.options.references).map((type) => [type, `${type} (${TBBlockEditor.MENU_NAMES[type] ?? TBBlockEditor.NAMES[type].toLowerCase()})`]), ["comment", "Comment"]],
      "",
      (value) => {
        if (value === "comment") { this.tree.addCommentAt(group, at); this.edited(); }
        else if (value) { this.tree.addBlock(group, at, value as BlockType); this.edited(); }
      },
      "tb-select tb-blocks__add"
    );
    add.setAttribute("aria-label", "Add block");
    spacer.append(add);
    if (inside) {
      spacer.append(this.button("Join", this.edit(() => this.tree.join(group, at - 1)), {
        className: "tb-button tb-blocks__join", title: "Put the blocks on both sides in a group",
      }));
    }
    return spacer;
  }

  private groupBox(group: EditGroup): HTMLElement {
    const box = this.el("div", "tb-blocks__group");
    // expanding moves the edge of the group out, contracting moves it in
    const side = (name: BlockSide, arrow: string, inward: string) => [
      this.button("Expand " + arrow, this.edit(() => this.tree.expand(group, name)), {
        className: "tb-button tb-blocks__expand", disabled: !this.tree.canExpand(group, name),
        title: "Take the next block outside into the group",
      }),
      this.button("Contract " + inward, this.edit(() => this.tree.contract(group, name)), {
        className: "tb-button tb-blocks__contract", disabled: !this.tree.canContract(group),
        title: "Push the outermost block out of the group",
      }),
    ];
    const top = this.bar(group, "Group", ...side("left", "↑", "↓"));
    const bottom = this.el("div", "tb-blocks__bar tb-blocks__bar--end", ...side("right", "↓", "↑"));
    box.append(top, this.group(group), bottom);
    return box;
  }

  /** the title, NOT, move and remove of a block or group, followed by extras */
  private bar(node: EditNode, title: string, ...extra: HTMLElement[]): HTMLElement {
    const parent = this.tree.parentOf(node)!;
    const at = parent.items.indexOf(node);
    return this.el(
      "div",
      "tb-blocks__bar",
      this.el("span", "tb-blocks__title", title),
      this.button("NOT", this.edit(() => this.tree.toggleNot(node)), { pressed: node.negated, className: "tb-button tb-blocks__not" }),
      ...extra,
      this.el(
        "span",
        "tb-blocks__end",
        this.button("Comment", this.edit(() => this.tree.addComment(node)), { className: "tb-button tb-blocks__add-comment", title: "Add a comment above" }),
        this.button("↑", this.edit(() => this.tree.move(node, -1)), { disabled: at === 0, title: "Move earlier", className: "tb-button tb-blocks__move" }),
        this.button("↓", this.edit(() => this.tree.move(node, 1)), { disabled: at === parent.items.length - 1, title: "Move later", className: "tb-button tb-blocks__move" }),
        this.button("Remove", this.edit(() => this.tree.remove(node)), { className: "tb-button tb-blocks__remove", title: node instanceof EditGroup ? "Remove the group and keep its blocks" : "Remove this block" })
      )
    );
  }

  private block(block: EditBlock): HTMLElement {
    const box = this.el("div", "tb-blocks__block " + TBBlockEditor.KINDS[block.type]);
    const head = this.bar(block, block.type);
    const title = head.querySelector(".tb-blocks__title")!;
    title.setAttribute("title", TBBlockEditor.NAMES[block.type]);
    title.after(this.el("span", "tb-blocks__name", TBBlockEditor.NAMES[block.type]));
    const text = block.toText();
    if (text === null) {
      head.insertBefore(this.el("span", "tb-blocks__badge", "incomplete, left out"), head.querySelector(".tb-blocks__end"));
    } else if (!this.accepts(text)) {
      head.insertBefore(this.el("span", "tb-blocks__badge", "left out: " + this.libraryError(text)), head.querySelector(".tb-blocks__end"));
    }
    box.append(head);
    const controls = this.controls(block);
    if (controls) box.append(controls);
    return box;
  }

  /** a change made with a block's controls */
  private change(_block: EditBlock, apply: () => void): void {
    apply();
    this.edited();
  }

  private controls(block: EditBlock): HTMLElement | null {
    if (EditBlock.TOGGLES[block.type]) return this.toggles(block);
    if (block.type === "D" || block.type === "T") return this.list(block);
    if (block.type === "R") return this.repeat(block);
    if (block.type === "REF") return this.reference(block);
    if (block.type === "Y") {
      return this.el("div", "tb-blocks__fields",
        this.field("text", block.text, "2023, 2025-2027", (value) => this.change(block, () => (block.text = value))));
    }
    return null;
  }

  /** the handle of a reference, chosen from the queries it may point at, and a button that opens that query */
  private reference(block: EditBlock): HTMLElement {
    const handles = this.options.references ?? [];
    const known = handles.includes(block.text);
    const choices = [["", "choose a query"], ...(block.text && !known ? [[block.text, "@" + block.text]] : []), ...handles.map((h) => [h, "@" + h])];
    const pick = this.select(choices, block.text, (value) => this.change(block, () => (block.text = value)));
    pick.setAttribute("aria-label", "Query");
    const bad = block.text !== "" && !known;
    pick.setAttribute("aria-invalid", String(bad));
    if (bad) pick.title = `@${block.text} is not available`;
    return this.el("div", "tb-blocks__fields", pick,
      this.button("Open", () => this.options.onOpen?.(block.text), { disabled: !known || !this.options.onOpen, title: "Open this query" }));
  }

  private toggles(block: EditBlock): HTMLElement {
    const toggle = EditBlock.TOGGLES[block.type]!;
    const grid = this.el("div", `tb-blocks__toggles tb-blocks__toggles--${toggle.columns}`);
    for (let value = toggle.min; value < toggle.min + toggle.size; value++) {
      const name = toggle.names?.[value - toggle.min];
      const on = block.values.includes(value);
      grid.append(
        this.button(name ? name[0].toUpperCase() + name.slice(1) : String(value), () =>
          this.change(block, () => {
            block.values = on ? block.values.filter((v) => v !== value) : [...block.values, value];
          }), { pressed: on, className: "tb-button tb-blocks__toggle" })
      );
    }
    return grid;
  }

  private list(block: EditBlock): HTMLElement {
    const hint = block.type === "D" ? "3/5 or 2023/3/5-2023/4/1" : "9:00 or 9:00-17:30";
    const fields = this.el("div", "tb-blocks__fields");
    block.list.forEach((entry, i) => {
      fields.append(this.field("text", entry, hint, (value) => this.change(block, () => (block.list[i] = value))));
      if (block.list.length > 1) {
        fields.append(this.button("×", () => this.change(block, () => block.list.splice(i, 1)), { title: "Remove this entry" }));
      }
    });
    fields.append(this.button(block.type === "D" ? "Add date" : "Add time", () => this.change(block, () => block.list.push(""))));
    return fields;
  }

  private repeat(block: EditBlock): HTMLElement {
    const r = block.repeat;
    const set = (key: keyof typeof r) => (value: string) => this.change(block, () => (r[key] = value));
    const units = TBBlockEditor.UNITS;
    return this.el("div", "tb-blocks__fields",
      "Every", this.field("number", r.every, "", set("every"), "tb-input tb-blocks__number"), this.select(units, r.everyUnit, set("everyUnit")),
      "lasting", this.field("number", r.lasts, "", set("lasts"), "tb-input tb-blocks__number"), this.select(units, r.lastsUnit, set("lastsUnit")),
      "starting", this.field("text", r.date, "date, 2023/1/1", set("date")), this.field("text", r.time, "time, 9:00", set("time")),
      "times", this.field("number", r.count, "no limit", set("count"), "tb-input tb-blocks__number"));
  }
}
