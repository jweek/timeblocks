import { TokenData } from "./tokendata";

export class TokenDataOperator extends TokenData {
  value: "AND" | "OR" | "NOT";
  constructor(value: "AND" | "OR" | "NOT") {
    super(value);
    this.value = value;
  }
}
