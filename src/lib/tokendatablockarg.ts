import { TokenData } from "./tokendata";

export class TokenDataBlockArg extends TokenData {
  value: string;
  constructor(value: string) {
    super(value);
    this.value = value;
  }
}
