import { TokenData } from "./tokendata";

export class TokenDataBlockArgR extends TokenData {
  value: BlockRArgObj;
  constructor(value: BlockRArgObj) {
    super(value);
    this.value = value;
  }
}
