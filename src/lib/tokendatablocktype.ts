import { TokenData } from "./tokendata";

export class TokenDataBlockType extends TokenData {
  value: TimeBlockType;
  constructor(value: TimeBlockType) {
    super(value);
    this.value = value;
  }
}
