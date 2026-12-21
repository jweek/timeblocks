import { TBError } from "./tberror";
import { TBTokenWriter } from "./tbtokenwriter";
import { TBBits } from './tbbits';
import { Token } from "./token";
import { TokenType } from "./tokentype";


/**
 * Generates and caches TBBits objects for a given block type and args
 */
class TBBlockBits {
  static instance: TBBlockBits;
  cache: Record<string, TBBits> = {};

  constructor() {
    if (TBBlockBits.instance) {
      return TBBlockBits.instance;
    }
    TBBlockBits.instance = this;
  }

  /**
   * Returns the cached TBBits object for the given blockTokenType and argsArr. 
   * @param {} blockTokenType 
   * @param {*} argsArr 
   * @returns cache TBBits object for the given blockTokenType and argsArr
   */
  getBlock(blockTokenType: number, argsArr: Array<Token>): TBBits {
    const cacheKey = `${blockTokenType}:${TBTokenWriter.argArrToString(argsArr)}`;
    //console.log("getBlock", blockTokenType, argsArr, { channel: this.constructor.name });
    if (!this.cache.hasOwnProperty(cacheKey)) {
      switch (blockTokenType) {
        case TokenType.BLOCK_DW:
        case TokenType.BLOCK_DM:
        case TokenType.BLOCK_RDM:
        case TokenType.BLOCK_M:
        case TokenType.BLOCK_H:
        case TokenType.BLOCK_N:
        case TokenType.BLOCK_S:
          this.cache[cacheKey] = this.getBlockBits(blockTokenType, argsArr);
          break;
        default:
          throw new TBError("Unknown block type: " + blockTokenType);
      }
    } 
    return this.cache[cacheKey];
  }

  getBlockBits(blockTokenType: number, argsArr: Array<Token>): TBBits {
    let bits;
    let rangeTokenType;
    let endInclusiveFlg = false;
    let offset = 0;

    switch (blockTokenType) {
      case TokenType.BLOCK_DW:
        bits = new TBBits(7);
        rangeTokenType = TokenType.BLOCKARG_DW_RANGE;
        endInclusiveFlg = true;
        offset = -1;
        break;
      case TokenType.BLOCK_DM:
      case TokenType.BLOCK_RDM:
        bits = new TBBits(31);
        rangeTokenType = blockTokenType === TokenType.BLOCK_RDM ? TokenType.BLOCKARG_RDM_RANGE : TokenType.BLOCKARG_DM_RANGE;
        endInclusiveFlg = true;
        offset = -1;
        break;
      case TokenType.BLOCK_M:
        bits = new TBBits(12);
        rangeTokenType = TokenType.BLOCKARG_M_RANGE;
        endInclusiveFlg = true;
        offset = -1;
        break;
      case TokenType.BLOCK_H:
        bits = new TBBits(24);
        rangeTokenType = TokenType.BLOCKARG_H_RANGE;
        endInclusiveFlg = false;
        offset = 0;
        break;
      case TokenType.BLOCK_N:
        bits = new TBBits(60);
        rangeTokenType = TokenType.BLOCKARG_N_RANGE;
        endInclusiveFlg = false;
        offset = 0;
        break;
      case TokenType.BLOCK_S:
        bits = new TBBits(60);
        rangeTokenType = TokenType.BLOCKARG_S_RANGE;
        endInclusiveFlg = false;
        offset = 0;
        break;
      default:
        throw new TBError("Unhandled block type: " + blockTokenType);
    }    
    let maxIdx = bits.size - 1;

    // Populate the bits bitset with active bits based on args
    for (let arg of argsArr) {
      if (arg.type === rangeTokenType) {
        let startIdx = parseInt(arg.data.value.lhs)+offset;
        let endIdx = parseInt(arg.data.value.rhs)+offset;
        
        if (startIdx < 0) startIdx = 0;
        if (endIdx < 0) endIdx = 0;
        if (endInclusiveFlg){
          if (startIdx > maxIdx) startIdx = maxIdx;
          if (endIdx > maxIdx) endIdx = maxIdx;
        } else {
          if (startIdx > maxIdx + 1) startIdx = maxIdx + 1;
          if (endIdx > maxIdx + 1) endIdx = maxIdx + 1;
        }
        
        //console.log("startIdx", startIdx, "endIdx", endIdx, "maxIdx", maxIdx);
        if (endInclusiveFlg) { 
          if (startIdx <= endIdx) {
            for (let i = startIdx; i <= endIdx; i++) {
              bits.set(i, 1); // set method for TBBits, index is 0-based
            }
          } else {
            for (let i = startIdx; i <= maxIdx; i++) {
              
              bits.set(i, 1);
            }
            for (let i = 0; i <= endIdx; i++) {
              bits.set(i, 1);
            }
          }
        } else { // end exclusive
          if (startIdx === endIdx) {
            // a range with equal ends is that one point
            if (startIdx <= maxIdx) bits.set(startIdx, 1);
            continue;
          } else if (startIdx < endIdx) {
            for (let i = startIdx; i < endIdx; i++) {
              bits.set(i, 1);
            }
          } else {
            for (let i = startIdx; i <= maxIdx; i++) {
              bits.set(i, 1);
            }
            for (let i = 0; i < endIdx; i++) {
              bits.set(i, 1);
            }
          }
        }
      } else if (arg.type === TokenType.BLOCKARG_INT) {
        let targetBitIdx = parseInt(arg.data.value) + offset;
        bits.set(targetBitIdx, 1); // 0-based index
      } else {
        throw new TBError("Unknown block arg type for " + blockTokenType + ": " + arg.type);
      }
    }

    //console.log(blockTokenType, argsArr);
    //console.log("BITS:("+ bits +")");
    return bits;
  }


  clearCache(): void {
    this.cache = {};
  }

}

export { TBBlockBits };
