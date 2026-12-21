import { TokenData } from "./tokendata";

export class TokenDataDateParts extends TokenData {
  value: DateParts;
  constructor(value: DateParts) {
    super(value);
    this.value = value;
  }
}
