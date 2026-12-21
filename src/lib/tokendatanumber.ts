import { TokenData } from "./tokendata";

export class TokenDataNumber extends TokenData {
  value: number;
  constructor(value: number) {
    super(value);
    this.value = value;
  }
}
