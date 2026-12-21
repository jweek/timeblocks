import { TokenData } from "./tokendata";

export class TokenDataBlockArgRange extends TokenData {
  value: { lhs: string; rhs: string };
  constructor(value: { lhs: string; rhs: string }) {
    super(value);
    this.value = value;
  }
}
