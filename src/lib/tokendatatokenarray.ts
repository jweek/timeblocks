import { Token } from "./token";
import { TokenData } from "./tokendata";

export class TokenDataTokenArray extends TokenData {
  value: Token[];
  constructor(value: Token[]) {
    super(value);
    this.value = value;
  }

  add(token: Token) {
    this.value.push(token);
  }
}
