import { TokenData } from "./tokendata";

export class TokenDataDatePartsRange extends TokenData {
  value: { lhs: DateParts; rhs: DateParts };
  constructor(value: { lhs: DateParts; rhs: DateParts }) {
    super(value);
    this.value = value;
  }
}
