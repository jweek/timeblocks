import { NodeType } from "./nodetype";
import { TBNode } from "./tbnode";
import { TokenData } from "./tokendata";

export class BlockNode extends TBNode {
  token_type: number;
  data: TokenData = new TokenData("Unititialized");
  constructor(token_type: number, data: TokenData) {
    super();
    this.token_type = token_type;
    this.data = data;
    this.type = NodeType.BLOCK;
  }
}
