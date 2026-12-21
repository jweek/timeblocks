import { TokenType } from "./tokentype";
import { TokenDataNumber } from "./tokendatanumber";

export class TokenDataConvert extends TokenDataNumber {
  srcTokenType: TokenType;
  srcDesc: string;
  constructor(value: number, srcTokenType: TokenType, srcDesc: string) {
    super(value);
    this.srcTokenType = srcTokenType;
    this.srcDesc = srcDesc;
    this.value = value;
  }
}
