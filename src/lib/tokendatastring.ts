import { TokenData } from "./tokendata";

export class TokenDataString extends TokenData {
  value: string;
  constructor(value: string) {
    super(value);
    this.value = value;
  }
}
