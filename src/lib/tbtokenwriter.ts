import { TBLog } from "./tblog";
import { TBUnit } from "./tbunit";
import { Token } from "./token";
import { TokenType } from "./tokentype";

/** Turns tokens back into schedule text. */
export class TBTokenWriter {


  static argArrToString(argArr: Array<Token>): string {
    if (Array.isArray(argArr) === false) {
      if (IS_DEBUG) TBLog.debug("[tb] argArr", argArr);
      throw new Error("argArr must be an array");
    }

    let args = argArr.map((argToken) => {
      let data = argToken.data.value;

      switch (argToken.type) {
        case TokenType.BLOCKARG_DW_RANGE:
        case TokenType.BLOCKARG_DM_RANGE:
        case TokenType.BLOCKARG_RDM_RANGE:
        case TokenType.BLOCKARG_H_RANGE:
        case TokenType.BLOCKARG_Y_RANGE:
        case TokenType.BLOCKARG_M_RANGE:
        case TokenType.BLOCKARG_N_RANGE:
        case TokenType.BLOCKARG_S_RANGE:
        case TokenType.BLOCKARG_T_RANGE_HH:
        case TokenType.BLOCKARG_T_RANGE_HN:
        case TokenType.BLOCKARG_T_RANGE_HS:
        case TokenType.BLOCKARG_T_RANGE_NH:
        case TokenType.BLOCKARG_T_RANGE_NN:
        case TokenType.BLOCKARG_T_RANGE_NS:
        case TokenType.BLOCKARG_T_RANGE_SH:
        case TokenType.BLOCKARG_T_RANGE_SN:
        case TokenType.BLOCKARG_T_RANGE_SS:
          return data.lhs + "-" + data.rhs;
        case TokenType.BLOCKARG_INT:
        case TokenType.BLOCKARG_T_H:
        case TokenType.BLOCKARG_T_N:
        case TokenType.BLOCKARG_T_S:
          return data;
        case TokenType.BLOCKARG_D_MD:
          return data.m + "/" + data.d;
        case TokenType.BLOCKARG_D_YMD:
          return data.d === null
            ? data.y + "/" + data.m
            : data.y + "/" + data.m + "/" + data.d;
        case TokenType.BLOCKARG_D_RANGE_MD:
          return (
            data.lhs.m + "/" + data.lhs.d + "-" + data.rhs.m + "/" + data.rhs.d
          );
        case TokenType.BLOCKARG_D_RANGE_YMD:
          return (
            data.lhs.y +
            "/" +
            data.lhs.m +
            "/" +
            data.lhs.d +
            "-" +
            data.rhs.y +
            "/" +
            data.rhs.m +
            "/" +
            data.rhs.d
          );
        default:
          throw new Error(`Unknown token type:${argToken.type}`);
      }
    });

    args.sort();
    return args.join(",");
  }

  static rBlockArgsToString(argObj: BlockRArgObj): string {
    if (IS_DEBUG) TBLog.debug("[tb] argObj", argObj);
    let retval = "";
    retval +=
      argObj.interval.value +
      "" +
      (argObj.interval.units !== null
        ? TBUnit.getCode(argObj.interval.units)
        : "");
    retval += ", ";
    retval +=
      argObj.duration.value +
      "" +
      (argObj.duration.units !== null
        ? TBUnit.getCode(argObj.duration.units)
        : "");
    let hasStart = false;
    if (argObj.start.time !== null && argObj.start.time !== "") {
      hasStart = true;
    }
    if (
      argObj.start.date.d !== null ||
      argObj.start.date.m !== null ||
      argObj.start.date.y !== null
    ) {
      hasStart = true;
    }
    if (hasStart) {
      retval += ", ";
      if (argObj.start.date !== null) {
        if (argObj.start.date.y !== null) {
          retval += argObj.start.date.y + "/";
        }
        retval += argObj.start.date.m + "/" + argObj.start.date.d;
      }
      if (argObj.start.time !== null && argObj.start.time !== "") {
        retval += " " + argObj.start.time;
      }
    }
    if (argObj.count !== 0) {
      retval += ", " + argObj.count;
    }
    retval += "";
    return retval;
  }

  static tokenArrToString(tokens: Array<Token>, parenDepth = 0) {
    if (Array.isArray(tokens) === false) {
      throw new Error("tokens must be an array");
    }
    let retval = "";
    for (let i = 0; i < tokens.length; i++) {
      let token = tokens[i];
      switch (token.type) {
        case TokenType.OPEN_PAREN:
          retval += "\n";
          retval += " ".repeat(parenDepth * 2);
          retval += "(\n";
          parenDepth++;
          retval += " ".repeat(parenDepth * 2);
          break;
        case TokenType.CLOSE_PAREN:
          parenDepth--;
          retval += "\n";
          retval += " ".repeat(parenDepth * 2);
          retval += ")\n";
          retval += " ".repeat(parenDepth * 2);
          break;
        case TokenType.LOGICAL_AND:
          retval += "\n";
          retval += " ".repeat(parenDepth * 2);
          retval += "&&";
          break;
        case TokenType.LOGICAL_OR:
          retval += "\n";
          retval += " ".repeat(parenDepth * 2);
          retval += "||";
          break;
        case TokenType.LOGICAL_NOT:
          retval += "!";
          break;
        case TokenType.ADD:
          retval += "+";
          break;
        case TokenType.SUBTRACT:
          retval += "-";
          break;
        case TokenType.BLOCKARG_LIST:
          retval += "(" + this.argArrToString(token.data.value) + ")";
          break;
        case TokenType.BLOCKARG_R:
          let data = token.data.value;
          if (IS_DEBUG) TBLog.debug("[tb] token.data", token.data);
          retval += "(";
          retval +=
            data.interval.value + "" + TBUnit.getCode(data.interval.units);
          retval += ", ";
          retval +=
            data.duration.value + "" + TBUnit.getCode(data.duration.units);
          if (data.start.date !== null || data.start.time !== null) {
            retval += ", ";
            if (data.start.date !== null) {
              if (data.start.date.y !== null) {
                retval += data.start.date.y + "/";
              }
              retval += data.start.date.m + "/" + data.start.date.d;
            }
            if (data.start.time !== null) {
              retval += " " + data.start.time;
            }
          }
          if (data.count !== 0) {
            retval += ", " + data.count;
          }
          retval += ")";
          break;
        case TokenType.BLOCK_ALL:
        case TokenType.BLOCK_NONE:
          retval += token.data.value;
          break;
        case TokenType.BLOCK_DW:
        case TokenType.BLOCK_DM:
        case TokenType.BLOCK_RDM:
        case TokenType.BLOCK_M:
        case TokenType.BLOCK_Y:
        case TokenType.BLOCK_H:
        case TokenType.BLOCK_N:
        case TokenType.BLOCK_S:
        case TokenType.BLOCK_T:
        case TokenType.BLOCK_D:
        case TokenType.BLOCK_R:
          retval += token.data.value;
          break;
        default:
          retval += " [UNKNOWN] ";
      }
    }
    //remove blank lines
    retval = retval.replace(/^\s*[\r\n]/gm, "");
    return retval;
  }}
