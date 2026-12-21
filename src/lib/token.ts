import { TBInterval } from "./tbinterval";
import { TokenType } from "./tokentype";
import { TokenPos } from "./tokenpos";
import { TokenData } from "./tokendata";
import { TokenDataBlockType } from "./tokendatablocktype";

/**
 * The building blocks of a schedule string
 * @class Token
 * @param {TokenType} type - the type of token
 * @param {TokenData} data - the data associated with the token
 * @param {TokenPos} tokenPos - the position of the token in the schedule string
 * @example let token = new Token(TokenType.BLOCK_T, new TokenDataBlockType("T"), {colStart: 0, colEnd: 1, row: 0});
 */
export class Token {
  type: TokenType;
  data: TokenData;
  tokenPos: TokenPos;

  constructor(type: TokenType, data: TokenData, tokenPos: TokenPos) {
    this.type = type;
    this.data = data;
    this.tokenPos = tokenPos;
  }

  static getTypeString(tokenType: TokenType): string {
    // Get all the keys (names) of TokenType enum
    const keys = Object.keys(TokenType) as Array<keyof typeof TokenType>;

    // Find the key whose value matches tokenType
    for (let key of keys) {
      if (TokenType[key] === tokenType) {
        return key;
      }
    }
    return "UNKNOWN";
  }

  static getTokenTypeInfo(tokenType: TokenType): {
    tickInterval: number;
    tickPeriod: number;
    bitOffset: number;
  } {
    let retval: {
      tickInterval: number;
      tickPeriod: number;
      bitOffset: number;
    } = {
      tickInterval: 0,
      tickPeriod: 0,
      bitOffset: 0,
    };
    switch (tokenType) {
      case TokenType.BLOCK_DW:
        retval.tickInterval = TBInterval.D;
        retval.tickPeriod = TBInterval.D * 7;
        retval.bitOffset = 6;
        break;
      case TokenType.BLOCK_DM:
      case TokenType.BLOCK_RDM:
        retval.tickInterval = TBInterval.D;
        retval.tickPeriod = TBInterval.D * 31;
        retval.bitOffset = -1;
        break;
      case TokenType.BLOCK_H:
        retval.tickInterval = TBInterval.H;
        retval.tickPeriod = TBInterval.D;
        break;
      case TokenType.BLOCK_N:
        retval.tickInterval = TBInterval.N;
        retval.tickPeriod = TBInterval.H;
        break;
      case TokenType.BLOCK_S:
        retval.tickInterval = TBInterval.S;
        retval.tickPeriod = TBInterval.N;
        break;
      case TokenType.BLOCK_Y:
        retval.tickInterval = TBInterval.Y;
        retval.tickPeriod = 0; //non periodic
        break;
      case TokenType.BLOCK_M:
        retval.tickInterval = TBInterval.M;
        retval.tickPeriod = TBInterval.Y;
        break;
      case TokenType.BLOCK_R:
        //must be calculated from arguments which are not available here
        retval.tickInterval = 0;
        retval.tickPeriod = 0;
        break;
      default:
        throw new Error("Unknown block type: " + tokenType);
    }
    return retval;
  }}
