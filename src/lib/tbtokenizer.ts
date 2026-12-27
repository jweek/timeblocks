import { TBLog } from "./tblog";
import { TBInterval } from "./tbinterval";
import { TBUnit } from "./tbunit";
import { TokenConvT } from "./tokenconvt";
import { TokenConvD } from "./tokenconvd";
import { Token } from "./token";
import { TokenType } from "./tokentype";
import { TokenPos } from "./tokenpos";
import { TBDateText } from "./tbdatetext";
import { TBTimeText } from "./tbtimetext";
import { TokenDataNumber } from "./tokendatanumber";
import { TokenDataString } from "./tokendatastring";
import { TokenDataDateParts } from "./tokendatadateparts";
import { TokenDataDatePartsRange } from "./tokendatadatepartsrange";
import { TokenDataOperator } from "./tokendataoperator";
import { TokenDataBlockType } from "./tokendatablocktype";
import { TokenDataTokenArray } from "./tokendatatokenarray";
import { TokenDataBlockArg } from "./tokendatablockarg";
import { TokenDataBlockArgRange } from "./tokendatablockargrange";
import { TokenDataBlockArgR } from "./tokendatablockargr";

/** Turns schedule text into tokens. */
export class TBTokenizer {


  /**
   * Converts the schedule string into an array of tokens
   * An interim step in the parsing process before converting to the AST
   * Each token has a type, data, and its original position in the schedule string
   * @param {string} scheduleStr - the schedule string to tokenize
   * @param {boolean} [convert] - false keeps T and D blocks as written, for describing a schedule
   * @returns {Array<Token>} the array of tokens
   */
  static tokenize(scheduleStr: string, convert: boolean = true): Array<Token> {
    let tokObj: {
      parseMode: string;
      parenDepth: number;
      tokens: Array<Token>;
      currentBlockArgs: Array<string>;
      readStr: string;
      prevReadStr: string;
      char: string;
      peek: string;
      tokenPos: TokenPos;
      blockUsage: Map<TokenType, number>;
      row: number;
      col: number;
      readCols: number[];
      openParens: TokenPos[];
    } = {
      parseMode: "root",
      parenDepth: 0,
      tokens: [],
      currentBlockArgs: [],
      readStr: "",
      prevReadStr: "",
      char: "",
      peek: "",
      tokenPos: { colStart: 1, colEnd: 1, row: 1 },
      blockUsage: new Map(),
      row: 1,
      col: 0,
      readCols: [], //column of each character in readStr
      openParens: [],
    };

    //where the open /* comment began: index of its *, row and column of its /
    let blockComment = { star: 0, row: 0, col: 0 };

    for (let i = 0; i < scheduleStr.length; i++) {
      tokObj.col++;
      tokObj.char = scheduleStr[i];
      if (tokObj.parseMode === "blockcomment") {
        if (tokObj.char == "\n") {
          tokObj.col = 0;
          tokObj.row++;
        } else if (
          tokObj.char == "/" &&
          i > blockComment.star + 1 &&
          scheduleStr[i - 1] == "*"
        ) {
          tokObj.parseMode = "root";
        }
        continue;
      }
      if (tokObj.parseMode === "comment") {
        if (tokObj.char == "\n") {
          tokObj.col = 0;
          tokObj.row++;
          tokObj.parseMode = "root";
          tokObj.readStr = "";
        }
        continue;
      }

      tokObj.peek = "";
      if (i < scheduleStr.length - 1) {
        tokObj.peek = scheduleStr[i + 1];
      }

      tokObj.prevReadStr = tokObj.readStr;
      if (
        (tokObj.parseMode === "blockargs_R" || tokObj.char !== " ") &&
        tokObj.char !== "\t" &&
        tokObj.char !== "\r" &&
        tokObj.char !== "\n"
      ) {
        if (tokObj.readStr.length == 0) tokObj.readCols = [];
        tokObj.readStr += tokObj.char;
        tokObj.readCols.push(tokObj.col);
      }
      //a new object each time, so that tokens never share a position
      tokObj.tokenPos = {
        row: tokObj.row,
        colStart: tokObj.readStr.length > 0 ? tokObj.readCols[0] : tokObj.col,
        colEnd: tokObj.col,
      };
      if (tokObj.readStr.length >= 2 && tokObj.readStr.slice(-2) == "//") {
        if (tokObj.readStr.length > 2) {
          let unrecognizedStr = tokObj.readStr.slice(0, -2);
          throw new Error(
            `Unrecognized token at row:${tokObj.row}, col:${tokObj.readCols[0]}-${
              tokObj.readCols[unrecognizedStr.length - 1]
            } "${unrecognizedStr}"`
          );
        }
        tokObj.parseMode = "comment";
        tokObj.readStr = "";
        continue;
      }
      if (
        tokObj.parseMode == "root" &&
        tokObj.readStr.length >= 2 &&
        tokObj.readStr.slice(-2) == "/*"
      ) {
        if (tokObj.readStr.length > 2) {
          let unrecognizedStr = tokObj.readStr.slice(0, -2);
          throw new Error(
            `Unrecognized token at row:${tokObj.row}, col:${tokObj.readCols[0]}-${
              tokObj.readCols[unrecognizedStr.length - 1]
            } "${unrecognizedStr}"`
          );
        }
        blockComment = { star: i, row: tokObj.row, col: tokObj.col - 1 };
        tokObj.parseMode = "blockcomment";
        tokObj.readStr = "";
        continue;
      }
      if (tokObj.parseMode == "root") {
        //should never have a closed parenthesis before an open parenthesis
        if (tokObj.char == ")" && tokObj.parenDepth == 0) {
          throw new Error(
            `Closing parenthesis without open parenthesis at row:${tokObj.tokenPos.row}, col:${tokObj.tokenPos.colEnd} "${tokObj.readStr}"`
          );
        }
        if (this.tokenizeBlocks(tokObj)) continue;
        if (this.tokenizeOperators(tokObj)) continue;
      } else if (tokObj.parseMode.startsWith("blockargs_")) {
        if (tokObj.char == ")") {
          // End of block args
          if (tokObj.prevReadStr.length > 0) {
            tokObj.currentBlockArgs.push(tokObj.prevReadStr);
          }
          tokObj.parseMode = "root";

          let blockToken = tokObj.tokens[tokObj.tokens.length - 1];

          let blockTokenType = blockToken.data.value as TimeBlockType;

          var argToken = this.tokenizeArgString(
            blockTokenType,
            tokObj.prevReadStr,
            tokObj.readCols,
            tokObj.tokenPos
          );

          tokObj.tokens.push(argToken);
          tokObj.currentBlockArgs = [];
          tokObj.readStr = "";
          continue;
        }
        // Block args
      }

      if (tokObj.char == "\n") {
        // End of line. everything in read buffer is unprocessed.
        if (tokObj.readStr.length > 0) {
          throw new Error(this.unrecognizedMessage(tokObj));
        }
        tokObj.col = 0;
        tokObj.row++;
        tokObj.parseMode = "root";
      }

      //nothing recognized, so just keep reading
    }
    if (tokObj.parseMode === "blockcomment") {
      throw new Error(
        `Unclosed comment at row:${blockComment.row}, col:${blockComment.col}`
      );
    }
    const openParen = tokObj.openParens.pop();
    if (openParen) {
      throw new Error(
        `Unclosed parenthesis at row:${openParen.row}, col:${openParen.colEnd}`
      );
    }

    //confirm that the entire string was parsed
    if (tokObj.readStr.length > 0) {
      throw new Error(this.unrecognizedMessage(tokObj));
    }

    let retval = tokObj.tokens;
    if (!convert) return retval;
    if (tokObj.blockUsage.get(TokenType.BLOCK_T)) {
      //convert T tokens to H,N,S tokens
      retval = TokenConvT.convert(retval);
    }
    if (tokObj.blockUsage.get(TokenType.BLOCK_D)) {
      //convert D tokens to DM, M, Y tokens
      retval = TokenConvD.convert(retval);
    }
    return retval;
  }

  private static unrecognizedMessage(tokObj: {
    row: number;
    readStr: string;
    readCols: number[];
  }): string {
    const cols = tokObj.readCols;
    return `Unrecognized token at row:${tokObj.row}, col:${cols[0]}-${
      cols[cols.length - 1]
    } "${tokObj.readStr}"`;
  }

  static tokenizeOperators(tokObj: any) {
    if (tokObj.char === ")") {
      tokObj.parenDepth--;
      tokObj.openParens.pop();
      tokObj.tokens.push(
        new Token(
          TokenType.CLOSE_PAREN,
          new TokenDataNumber(tokObj.parenDepth),
          tokObj.tokenPos
        )
      );
      tokObj.readStr = "";
      return true;
    }
    if (tokObj.char === "+") {
      tokObj.tokens.push(
        new Token(
          TokenType.ADD,
          new TokenDataString(tokObj.char),
          tokObj.tokenPos
        )
      );
      tokObj.readStr = "";
      return true;
    }
    if (tokObj.char === "-") {
      tokObj.tokens.push(
        new Token(
          TokenType.SUBTRACT,
          new TokenDataString(tokObj.char),
          tokObj.tokenPos
        )
      );
      tokObj.readStr = "";
      return true;
    }

    if (tokObj.readStr === "!" || tokObj.readStr === "NOT") {
      tokObj.tokens.push(
        new Token(
          TokenType.LOGICAL_NOT,
          new TokenDataOperator("NOT"),
          tokObj.tokenPos
        )
      );
      tokObj.readStr = "";
      return true;
    }
    if (tokObj.readStr === "&&" || tokObj.readStr === "AND") {
      tokObj.tokens.push(
        new Token(
          TokenType.LOGICAL_AND,
          new TokenDataOperator("AND"),
          tokObj.tokenPos
        )
      );
      tokObj.readStr = "";
      return true;
    }
    if (tokObj.readStr === "||" || tokObj.readStr === "OR") {
      tokObj.tokens.push(
        new Token(
          TokenType.LOGICAL_OR,
          new TokenDataOperator("OR"),
          tokObj.tokenPos
        )
      );
      tokObj.readStr = "";
      return true;
    }
    return false;
  }

  static tokenizeBlocks(tokObj: any) {
    if (tokObj.readStr === "ALL") {
      tokObj.tokens.push(
        new Token(
          TokenType.BLOCK_ALL,
          new TokenDataBlockType("ALL"),
          tokObj.tokenPos
        )
      );
      tokObj.readStr = "";
      return true;
    }
    if (tokObj.readStr === "NONE") {
      tokObj.tokens.push(
        new Token(
          TokenType.BLOCK_NONE,
          new TokenDataBlockType("NONE"),
          tokObj.tokenPos
        )
      );
      tokObj.readStr = "";
      return true;
    }

    if (tokObj.char === "(") {
      //check for blocks
      if (
        ["Y", "DW", "DM", "RDM", "M", "H", "N", "T", "S", "D", "R"].includes(
          tokObj.prevReadStr
        )
      ) {
        //let type = TokenType["BLOCK_" + tokObj.prevReadStr] || TokenType.UNKNOWN;
        let type: TokenType =
          TokenType[
            ("BLOCK_" + tokObj.prevReadStr) as keyof typeof TokenType
          ] || TokenType.UNKNOWN;
        tokObj.tokens.push(
          new Token(
            type,
            new TokenDataBlockType(tokObj.prevReadStr),
            tokObj.tokenPos
          )
        );
        tokObj.blockUsage.set(type, (tokObj.blockUsage.get(type) || 0) + 1);
        tokObj.parseMode = "blockargs_" + tokObj.prevReadStr;
        tokObj.readStr = "";
        return true;
      }
      tokObj.parenDepth++;
      tokObj.openParens.push(tokObj.tokenPos);
      tokObj.tokens.push(
        new Token(TokenType.OPEN_PAREN, tokObj.parenDepth, tokObj.tokenPos)
      );
      tokObj.readStr = "";
      return true;
    }
  }

  static getRBlockArgToken(
    args: Array<string>,
    argPos: TokenPos[],
    tokenPos: TokenPos
  ): Token {
    //create an object based on arguments
    /*
    - R(...): Repeat, Recurrence. Format: interval, duration, [start], [count].
    - interval: Gap between occurrences. Format: (1+) unit (Y,M,D,H,N,S). e.g., 3D = 3 days.
    - duration: Length of each occurrence. Format: (1+) unit. 
    - start: Optional. Format: "Y/M/D h:m:s". Defaults to 00:00:00 (daily at midnight). 
      - Date omission repeats the pattern daily.
      - Year omission repeats the pattern yearly.
    - count: Optional. Number of occurrences counted from the start: 3 is the start and the two after it, -3 is the start and the two before it. No count means unlimited repetitions in both directions.
    */
    //spaces allowed while capturing R arguments. trim all args
    args = args.map((arg) => arg.trim());
    let argValue: BlockRArgObj = {
      interval: { value: 0, units: 0 },
      duration: { value: 0, units: 0 },
      start: { date: { d: null, m: null, y: null }, time: "" },
      count: 0,
    };

    if (args.length < 2 || args.length > 4) {
      throw new Error(
        `Invalid R block at row:${tokenPos.row}, col:${tokenPos.colStart}-${
          tokenPos.colEnd
        } "${args.join(",")}"`
      );
    }
    argValue.interval = TBInterval.getValueAndUnits(args[0]);
    argValue.duration = TBInterval.getValueAndUnits(args[1]);

    //console.log("args", args);
    if (
      argValue.interval.value === null ||
      argValue.interval.units === null ||
      argValue.interval.units === TBUnit.UNKNOWN ||
      argValue.interval.value < 1
    ) {
      throw new Error(
        `Invalid R block interval at row:${argPos[0].row}, col:${argPos[0].colStart}-${argPos[0].colEnd} "${args[0]}"`
      );
    }
    if (
      argValue.duration.value === null ||
      argValue.duration.units === null ||
      argValue.duration.units === TBUnit.UNKNOWN ||
      argValue.duration.value < 1
    ) {
      throw new Error(
        `Invalid R block duration at row:${argPos[1].row}, col:${argPos[1].colStart}-${argPos[1].colEnd} "${args[1]}"`
      );
    }

    if (args.length > 2) {
      argValue.start = this.getBlockRStartObj(args[2], argPos[2]);
    }
    if (args.length > 3) {
      //parse count
      argValue.count = parseInt(args[3]);
      // parseInt stops at what it can't read, so the text has to be a whole number first
      if (!/^\s*[+-]?\d+\s*$/.test(args[3]) || argValue.count === 0) {
        throw new Error(
          `Invalid R block count at row:${argPos[3].row}, col:${argPos[3].colStart}-${argPos[3].colEnd} "${args[3]}"`
        );
      }
    }
    if (argValue.start.date === null) {
      argValue.start.date = TBDateText.getDateParts("");
    }
    if (argValue.start.time === null) {
      argValue.start.time = "00:00";
    }
    return new Token(
      TokenType.BLOCKARG_R,
      new TokenDataBlockArgR(argValue),
      tokenPos
    );
  }

  static getBlockRStartObj(
    startArg: string,
    tokenPos: TokenPos
  ): {
    date: { d: number | null; m: number | null; y: number | null };
    time: string;
  } {
    let retval: {
      date: { d: number | null; m: number | null; y: number | null };
      time: string;
    } = {
      date: {
        d: null,
        m: null,
        y: null,
      },
      time: "",
    };
    //optional date OR optional time

    let startDate = null;
    let startTime = null;

    let startParts = startArg.split(" ");

    if (startParts.length > 2) {
      throw new Error(
        `Invalid R block start at row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${startParts[2]}"`
      );
    } else if (startParts.length > 1) {
      //date and time. order doesn't matter
      if (TBTimeText.isTimeFormat(startParts[0])) {
        startTime = startParts[0];
        startDate = startParts[1];
      } else if (TBTimeText.isTimeFormat(startParts[1])) {
        startTime = startParts[1];
        startDate = startParts[0];
      } else {
        throw new Error(
          `Invalid R block start parameter at row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${startParts[2]}"`
        );
      }
    } else {
      //date OR time
      if (TBTimeText.isTimeFormat(startParts[0])) {
        startTime = startParts[0];
      } else if (TBDateText.isValidDate(startParts[0])) {
        startDate = startParts[0];
      } else {
        if (IS_DEBUG) TBLog.debug("[tb] startParts", startParts);
        throw new Error(
          `Invalid R block start date/time at row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${startParts[0]}"`
        );
      }
    }
    if (startTime !== null) {
      if (!TBTimeText.isTimeFormat(startTime)) {
        throw new Error(
          `Invalid R block start time at row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${startTime}"`
        );
      } else {
        retval.time = startTime;
      }
    }
    if (startDate !== null) {
      retval.date = TBDateText.getDateParts(startDate);
      if (
        retval.date.d === null &&
        retval.date.m === null &&
        retval.date.y === null
      ) {
        throw new Error(
          `Invalid R block start date at row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd}`
        );
      }
    }
    return retval;
  }

  static tokenizeArgString(
    blockTokenType: TimeBlockType,
    argStr: string,
    argCols: number[],
    tokenPos: TokenPos
  ): Token {
    //console.log("tokenizeArgString", blockTokenType, argStr, tokenPos);
    // Split the argument string into individual arguments
    let args = argStr.split(",");

    //position of each argument, ignoring surrounding spaces
    let offset = 0;
    const argPos: TokenPos[] = args.map((arg) => {
      const first = offset + arg.length - arg.trimStart().length;
      const last = offset + arg.trimEnd().length - 1;
      //an empty argument is reported at the delimiter that follows it
      const delimiter = argCols[offset + arg.length];
      offset += arg.length + 1;
      return {
        row: tokenPos.row,
        colStart: arg.trim() ? argCols[first] : delimiter,
        colEnd: arg.trim() ? argCols[last] : delimiter,
      };
    });

    // Initialize an array to hold the tokens
    let argTokens: Array<Token> = [];

    if (blockTokenType === "R") {
      return this.getRBlockArgToken(args, argPos, tokenPos);
    }

    type WeekdayAlias = { [key: string]: number };
    type MonthAlias = { [key: string]: number };

    const weekdayAliases: WeekdayAlias = {
      MON: 1,
      TUE: 2,
      WED: 3,
      THU: 4,
      FRI: 5,
      SAT: 6,
      SUN: 7,
    };
    const monthAliases: MonthAlias = {
      JAN: 1,
      FEB: 2,
      MAR: 3,
      APR: 4,
      MAY: 5,
      JUN: 6,
      JUL: 7,
      AUG: 8,
      SEP: 9,
      OCT: 10,
      NOV: 11,
      DEC: 12,
    };

    if (blockTokenType === "DW") {
      args = args.map((arg: string): string => {
        if (arg.includes("-")) {
          let range: string[] = arg.split("-");
          return (
            "" +
            (weekdayAliases[range[0]] || range[0]) +
            "-" +
            (weekdayAliases[range[1]] || range[1])
          );
        } else {
          return "" + (weekdayAliases[arg] || arg);
        }
      });
    } else if (blockTokenType === "M") {
      args = args.map((arg: string): string => {
        if (arg.includes("-")) {
          let range: string[] = arg.split("-");
          return (
            "" +
            (monthAliases[range[0]] || range[0]) +
            "-" +
            (monthAliases[range[1]] || range[1])
          );
        } else {
          return "" + (monthAliases[arg] || arg);
        }
      });
    }

    //R args are order dependent, others are sorted
    const sortedArgs = args
      .map((text, i) => ({ text, pos: argPos[i] }))
      .sort((a, b) => (a.text < b.text ? -1 : a.text > b.text ? 1 : 0));

    // Iterate over each argument and tokenize it
    sortedArgs.forEach(({ text: arg, pos: tokenPos }) => {
      // Check if the argument is a range
      if (arg.includes("-")) {
        // Split the range into start and end
        let range = arg.split("-");
        if (range.length !== 2) {
          throw new Error(
            `Invalid range at row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
          );
        }
        // Determine the token type depending on block type
        let rangeTokenType;
        switch (blockTokenType) {
          case "DW":
            if (!TBDateText.isNumeric(range[0]) || !TBDateText.isNumeric(range[1])) {
              throw new Error(
                `Weekdays must be numeric. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            if (parseInt(range[0]) < 1) {
              throw new Error(
                `Weekdays must be greater than 0. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            if (parseInt(range[1]) > 7) {
              throw new Error(
                `Weekday range values must be 7 or less. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[1]}"`
              );
            }
            argTokens.push(
              new Token(
                TokenType.BLOCKARG_DW_RANGE,
                new TokenDataBlockArgRange({ lhs: range[0], rhs: range[1] }),
                tokenPos
              )
            );
            break;
          case "DM":
          case "RDM": {
            const days = blockTokenType === "RDM" ? "Reverse days" : "Days";
            if (!TBDateText.isNumeric(range[0]) || !TBDateText.isNumeric(range[1])) {
              throw new Error(
                `${days} must be numeric. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            if (parseInt(range[0]) < 1) {
              throw new Error(
                `${days} must be greater than 0. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            if (parseInt(range[1]) > 31) {
              throw new Error(
                `${days} range values must be 31 or less. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[1]}"`
              );
            }
            argTokens.push(
              new Token(
                blockTokenType === "RDM" ? TokenType.BLOCKARG_RDM_RANGE : TokenType.BLOCKARG_DM_RANGE,
                new TokenDataBlockArgRange({ lhs: range[0], rhs: range[1] }),
                tokenPos
              )
            );
            break;
          }
          case "H":
            if (!TBDateText.isNumeric(range[0]) || !TBDateText.isNumeric(range[1])) {
              throw new Error(
                `Hours must be numeric. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            if (parseInt(range[0]) < 0) {
              throw new Error(
                `Hours must be greater than 0. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            if (parseInt(range[1]) > 24) {
              throw new Error(
                `Hour range values must be 24 or less. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[1]}"`
              );
            }
            argTokens.push(
              new Token(
                TokenType.BLOCKARG_H_RANGE,
                new TokenDataBlockArgRange({ lhs: range[0], rhs: range[1] }),
                tokenPos
              )
            );
            break;
          case "N":
            if (!TBDateText.isNumeric(range[0]) || !TBDateText.isNumeric(range[1])) {
              throw new Error(
                `Minutes must be numeric. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            if (parseInt(range[0]) < 0) {
              throw new Error(
                `Minutes must be greater than 0. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            if (parseInt(range[1]) > 60) {
              throw new Error(
                `Minute range values must be 60 or less. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[1]}"`
              );
            }
            argTokens.push(
              new Token(
                TokenType.BLOCKARG_N_RANGE,
                new TokenDataBlockArgRange({ lhs: range[0], rhs: range[1] }),
                tokenPos
              )
            );
            break;
          case "S":
            if (!TBDateText.isNumeric(range[0]) || !TBDateText.isNumeric(range[1])) {
              throw new Error(
                `Seconds must be numeric. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            if (parseInt(range[0]) < 0) {
              throw new Error(
                `Seconds must be greater than 0. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            if (parseInt(range[1]) > 60) {
              throw new Error(
                `Second range values must be 60 or less. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[1]}"`
              );
            }
            argTokens.push(
              new Token(
                TokenType.BLOCKARG_S_RANGE,
                new TokenDataBlockArgRange({ lhs: range[0], rhs: range[1] }),
                tokenPos
              )
            );
            break;
          case "Y":
            if (!TBDateText.isNumeric(range[0]) || !TBDateText.isNumeric(range[1])) {
              throw new Error(
                `Years must be numeric. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            if (parseInt(range[0]) < 1000) {
              throw new Error(
                `Years must be greater than 1000. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            if (parseInt(range[1]) > 9999) {
              throw new Error(
                `Years must be 9999 or less. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[1]}"`
              );
            }
            argTokens.push(
              new Token(
                TokenType.BLOCKARG_Y_RANGE,
                new TokenDataBlockArgRange({ lhs: range[0], rhs: range[1] }),
                tokenPos
              )
            );
            break;
          case "M":
            if (!TBDateText.isNumeric(range[0]) || !TBDateText.isNumeric(range[1])) {
              throw new Error(
                `Months must be numeric. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            if (parseInt(range[0]) < 1) {
              throw new Error(
                `Months must be greater than 0. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            if (parseInt(range[1]) > 12) {
              throw new Error(
                `Months must be 12 or less. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[1]}"`
              );
            }
            argTokens.push(
              new Token(
                TokenType.BLOCKARG_M_RANGE,
                new TokenDataBlockArgRange({ lhs: range[0], rhs: range[1] }),
                tokenPos
              )
            );
            break;
          case "T":
            let timePrecisionL = TBTimeText.getTimePrecisionInterval(range[0]);
            let timePrecisionR = TBTimeText.getTimePrecisionInterval(range[1]);
            if (
              timePrecisionL === TBInterval.UNKNOWN ||
              timePrecisionR === TBInterval.UNKNOWN
            ) {
              throw new Error(
                `Invalid time format at row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            let tokenKeyT: string = `BLOCKARG_T_RANGE_${TBInterval.getIntervalCode(
              timePrecisionL
            )}${TBInterval.getIntervalCode(timePrecisionR)}`;
            if (!(tokenKeyT in TokenType)) {
              throw new Error(`Invalid TokenType key: ${tokenKeyT}`);
            }
            rangeTokenType = TokenType[tokenKeyT as keyof typeof TokenType];
            // Add the range as a token
            argTokens.push(
              new Token(
                rangeTokenType,
                new TokenDataBlockArgRange({ lhs: range[0], rhs: range[1] }),
                tokenPos
              )
            );
            break;
          case "D":
            let datePartsL = TBDateText.getDateParts(range[0]);
            if (datePartsL.d === null || datePartsL.m === null) {
              throw new Error(
                `Invalid date at row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[0]}"`
              );
            }
            let datePartsR = TBDateText.getDateParts(range[1]);
            if (datePartsR.d === null || datePartsR.m === null) {
              throw new Error(
                `Invalid date at row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${range[1]}"`
              );
            }
            // copy year from other side if missing. prec always matches
            if (datePartsL.y === null && datePartsR.y !== null) {
              datePartsL.y = datePartsR.y;
            } else if (datePartsR.y === null && datePartsL.y !== null) {
              datePartsR.y = datePartsL.y;
            }

            let prec = (datePartsL.y !== null ? "Y" : "") + "MD";

            let tokenKeyD: string = `BLOCKARG_D_RANGE_${prec}`;
            if (!(tokenKeyD in TokenType)) {
              throw new Error(`Invalid TokenType key: ${tokenKeyD}`);
            }
            rangeTokenType = TokenType[tokenKeyD as keyof typeof TokenType];
            // Add the range as a token
            argTokens.push(
              new Token(
                rangeTokenType,
                new TokenDataDatePartsRange({
                  lhs: datePartsL,
                  rhs: datePartsR,
                }),
                tokenPos
              )
            );
            break;
          default:
            throw new Error(
              `Unknown block type at row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${blockTokenType}"`
            );
        }
      } else {
        // Determine the token type depending on block type
        let argTokenType;
        switch (blockTokenType.toUpperCase()) {
          case "DW":
            if (!TBDateText.isNumeric(arg)) {
              throw new Error(
                `Weekdays must be numeric. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            if (parseInt(arg) < 1) {
              throw new Error(
                `Weekdays must be greater than 0. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            if (parseInt(arg) > 7) {
              throw new Error(
                `Weekdays must be 7 or less. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            argTokenType = TokenType.BLOCKARG_INT;
            argTokens.push(
              new Token(argTokenType, new TokenDataBlockArg(arg), tokenPos)
            );
            break;
          case "DM":
          case "RDM": {
            const days = blockTokenType === "RDM" ? "Reverse days" : "Days";
            if (!TBDateText.isNumeric(arg)) {
              throw new Error(
                `${days} must be numeric. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            if (parseInt(arg) < 1) {
              throw new Error(
                `${days} must be greater than 0. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            if (parseInt(arg) > 31) {
              throw new Error(
                `${days} must be 31 or less. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            argTokenType = TokenType.BLOCKARG_INT;
            argTokens.push(
              new Token(argTokenType, new TokenDataBlockArg(arg), tokenPos)
            );
            break;
          }
          case "M":
            if (!TBDateText.isNumeric(arg)) {
              throw new Error(
                `Months must be numeric. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            if (parseInt(arg) < 1) {
              throw new Error(
                `Months must be greater than 0. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            if (parseInt(arg) > 12) {
              throw new Error(
                `Months must be 12 or less. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            argTokenType = TokenType.BLOCKARG_INT;
            argTokens.push(
              new Token(argTokenType, new TokenDataBlockArg(arg), tokenPos)
            );
            break;
          case "Y":
            if (!TBDateText.isNumeric(arg)) {
              throw new Error(
                `Years must be numeric. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            if (parseInt(arg) < 1000) {
              throw new Error(
                `Years must be greater than 1000. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            if (parseInt(arg) > 9999) {
              throw new Error(
                `Years must be 9999 or less. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            argTokenType = TokenType.BLOCKARG_INT;
            argTokens.push(
              new Token(argTokenType, new TokenDataBlockArg(arg), tokenPos)
            );
            break;
          case "H":
            if (!TBDateText.isNumeric(arg)) {
              throw new Error(
                `Hours must be numeric. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            if (parseInt(arg) < 0) {
              throw new Error(
                `Hours must be greater than 0. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            if (parseInt(arg) > 23) {
              throw new Error(
                `Hours must be 23 or less. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            argTokenType = TokenType.BLOCKARG_INT;
            argTokens.push(
              new Token(argTokenType, new TokenDataBlockArg(arg), tokenPos)
            );
            break;
          case "N":
            if (!TBDateText.isNumeric(arg)) {
              throw new Error(
                `Minutes must be numeric. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            if (parseInt(arg) < 0) {
              throw new Error(
                `Minutes must be greater than 0. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            if (parseInt(arg) > 59) {
              throw new Error(
                `Minutes must be 59 or less. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            argTokenType = TokenType.BLOCKARG_INT;
            argTokens.push(
              new Token(argTokenType, new TokenDataBlockArg(arg), tokenPos)
            );
            break;
          case "S":
            if (!TBDateText.isNumeric(arg)) {
              throw new Error(
                `Seconds must be numeric. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            if (parseInt(arg) < 0) {
              throw new Error(
                `Seconds must be greater than 0. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            if (parseInt(arg) > 59) {
              throw new Error(
                `Seconds must be 59 or less. row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            argTokenType = TokenType.BLOCKARG_INT;
            argTokens.push(
              new Token(argTokenType, new TokenDataBlockArg(arg), tokenPos)
            );
            break;
          case "T":
            let timePrecision = TBTimeText.getTimePrecisionInterval(arg);
            switch (timePrecision) {
              case TBInterval.H:
                argTokenType = TokenType.BLOCKARG_T_H;
                break;
              case TBInterval.N:
                argTokenType = TokenType.BLOCKARG_T_N;
                break;
              case TBInterval.S:
                argTokenType = TokenType.BLOCKARG_T_S;
                break;
              default:
                throw new Error(
                  `Invalid time format at row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
                );
            }
            argTokens.push(
              new Token(argTokenType, new TokenDataBlockArg(arg), tokenPos)
            );
            break;
          case "D":
            let dateParts = TBDateText.getDateParts(arg);
            // YYYY/M is the whole month, so it has no day
            const wholeMonth = /^\d{4}\/\d+$/.test(arg);
            if (wholeMonth && dateParts.m !== null) dateParts.d = null;
            if (
              dateParts.m === null ||
              (dateParts.d === null && !wholeMonth)
            ) {
              throw new Error(
                `Invalid date at row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${arg}"`
              );
            }
            argTokenType = TokenType.BLOCKARG_D_MD;
            if (dateParts.y !== null) {
              argTokenType = TokenType.BLOCKARG_D_YMD;
            }
            argTokens.push(
              new Token(
                argTokenType,
                new TokenDataDateParts(dateParts),
                tokenPos
              )
            );
            break;
          default:
            throw new Error(
              `Unknown block type at row:${tokenPos.row}, col:${tokenPos.colStart}-${tokenPos.colEnd} "${blockTokenType}"`
            );
        }
      }
    });

    // Return a list token with the argument tokens as its value
    return new Token(
      TokenType.BLOCKARG_LIST,
      new TokenDataTokenArray(argTokens),
      tokenPos
    );
  }}
