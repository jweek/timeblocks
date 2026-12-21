export class TbQueryChain {
  private _indexCounter: number = 0;
  private _child: TbQueryItem | null = null;
  constructor() {
    this.child = null;
  }
  set child(child: TbQueryItem | null) {
    this._child = child;
  }
  get child(): TbQueryItem | null {
    return this._child;
  }

  getNextIndex(): number {
    return this._indexCounter++;
  }

  adjustParenthesis(barIndexDrag: number, barIndexDrop: number): void {
    /*
    // First, find all parenthesis that intersect or enclose the drag and drop indexes
    const relevantParentheses = this.findRelevantParentheses(
      barIndexDrag,
      barIndexDrop
    );

    // Check if there are any intersecting ranges and adjust accordingly
    this.mergeIntersectingParentheses(
      relevantParentheses,
      barIndexDrag,
      barIndexDrop
    );

    // If drag index shares border with existing parenthesis, adjust the borders
    this.adjustParenthesisBorders(
      relevantParentheses,
      barIndexDrag,
      barIndexDrop
    );

    // After adjustments, remove orphaned parenthesis
    this.removeOrphanedParentheses();

    // Finally, ensure the chain is in correct order and structure after adjustments
    this.restructureQueryChain();
    */
  }
}

class TbQueryItem {
  private _parent: TbQueryChain | TbQueryItem;
  private _index: number = 0;
  binaryOperator: "AND" | "OR" | "SUBTRACT" | "ADD" | null = null;
  private _child: TbQueryItem | null = null;
  constructor(parent: TbQueryChain | TbQueryItem) {
    this._parent = parent;
    this._index = parent.getNextIndex();
  }

  get parent(): TbQueryChain | TbQueryItem {
    return this._parent;
  }

  getNextIndex(): number {
    return this.parent.getNextIndex();
  }

  get index(): number {
    return this._index;
  }

  set child(child: TbQueryItem | null) {
    this._child = child;
  }

  get child(): TbQueryItem | null {
    return this._child;
  }
}

class TbQueryBlock extends TbQueryItem {
  blockType: "S" | "N" | "H" | "DW" | "DM" | "M" | "Y" | "R" | "T" | "D" = "D";
  args: string = "";
  unaryOperator: "NOT" | "SUBTRACT" | "ADD" | null = null;
  constructor(parent: TbQueryChain | TbQueryItem) {
    super(parent);
  }
}

class TbQueryParenthesis extends TbQueryItem {
  private _enclosedChild: TbQueryItem | null = null;
  constructor(parent: TbQueryChain | TbQueryItem) {
    super(parent);
  }
  set enclosedChild(child: TbQueryItem | null) {
    this._enclosedChild = child;
  }
  get enclosedChild(): TbQueryItem | null {
    return this._enclosedChild;
  }
}
