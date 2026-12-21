import { DescribeConj } from "./describeconj";

/** What a schedule or a part of it says: a conjunction, or a composite of `or`, `except`, `and` or `not`. */
export class DescribeDesc {
  private readonly kind: "conj" | "always" | "never" | "or" | "except" | "and" | "not";
  private readonly words: string;
  private readonly conj: DescribeConj | null;
  /** of an `except`: what is kept and what is taken from it */
  private readonly base: DescribeDesc | null;
  private readonly taken: DescribeDesc | null;

  private constructor(kind: DescribeDesc["kind"], words: string, conj: DescribeConj | null, base: DescribeDesc | null = null, taken: DescribeDesc | null = null) {
    this.kind = kind;
    this.words = words;
    this.conj = conj;
    this.base = base;
    this.taken = taken;
  }

  static of(conj: DescribeConj): DescribeDesc {
    return new DescribeDesc("conj", conj.text(), conj);
  }

  static always(): DescribeDesc {
    return new DescribeDesc("always", "always", null);
  }

  static never(): DescribeDesc {
    return new DescribeDesc("never", "never", null);
  }

  get text(): string {
    return this.words;
  }

  and(other: DescribeDesc): DescribeDesc {
    if (this.kind === "never" || other.kind === "never") return DescribeDesc.never();
    if (this.kind === "always") return other;
    if (other.kind === "always") return this;
    if (this.conj && other.conj) return DescribeDesc.of(this.conj.and(other.conj));
    return new DescribeDesc("and", `${this.wrap("and")} and ${other.wrap("and")}`, null);
  }

  or(other: DescribeDesc): DescribeDesc {
    if (this.kind === "always" || other.kind === "always") return DescribeDesc.always();
    if (this.kind === "never") return other;
    if (other.kind === "never") return this;
    const merged = this.conj && other.conj ? this.conj.orMerge(other.conj) : null;
    if (merged) return DescribeDesc.of(merged);
    return new DescribeDesc("or", `${this.wrap("or", true)} or ${other.wrap("or", false)}`, null);
  }

  except(other: DescribeDesc): DescribeDesc {
    if (this.kind === "never" || other.kind === "always") return DescribeDesc.never();
    if (other.kind === "never") return this;
    if (this.kind === "except") {
      // what is taken twice from one thing is taken once, when the two say it in one breath
      const both = this.taken!.or(other);
      if (both.kind === "conj") return this.base!.except(both);
    }
    return new DescribeDesc("except", `${this.wrap("except", true)} except ${other.wrap("except", false)}`, null, this, other);
  }

  not(): DescribeDesc {
    if (this.kind === "always") return DescribeDesc.never();
    if (this.kind === "never") return DescribeDesc.always();
    return new DescribeDesc("not", `not ${this.wrap("not", false)}`, null);
  }

  /** the text, in parentheses when it would read as something else inside `parent` */
  private wrap(parent: "and" | "or" | "except" | "not", left: boolean = false): string {
    if (this.kind === "always" || this.kind === "never") return this.words;
    if (this.kind === "conj") {
      // a part that stands for several kinds of thing is bracketed after `not` and `except`
      return (parent === "not" || (parent === "except" && !left)) && this.conj!.size > 1 ? `(${this.words})` : this.words;
    }
    if (this.kind === "not") return this.words;
    if (this.kind === parent && (left || parent === "or")) return this.words;
    return `(${this.words})`;
  }
}
