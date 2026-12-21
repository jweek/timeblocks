import { TBInterval } from "./tbinterval";
import { TBTokenWriter } from "./tbtokenwriter";

import { Token } from "./token";
import { TokenDataNumber } from "./tokendatanumber";
import { TokenType } from "./tokentype";
import { TokenData } from "./tokendata";
import { TokenDataConvert } from "./tokendataconvert";
import { TokenDataOperator } from "./tokendataoperator";
import { TokenDataBlockType } from "./tokendatablocktype";
import { TokenDataTokenArray } from "./tokendatatokenarray";
import { TokenDataBlockArgRange } from "./tokendatablockargrange";

type TokenConvObj = {
	retval: Token[],
	parenDepth: number,
	argsListToken: Token,
	argToken: Token, 
	token: Token
}


/**
 * Converts D tokens into DM, M, Y tokens
 */
class TokenConvD {
	static convert(tokens: Token[]): Token[] {

		let placeholderToken = new Token(TokenType.UNKNOWN, new TokenData(null), { row: 0, colStart: 0, colEnd: 0 });
		let convObj: TokenConvObj = {
			retval: [],
			parenDepth: 0,
			argsListToken: placeholderToken,
			argToken: placeholderToken,
			token: placeholderToken
		};

		for (let i = 0; i < tokens.length; i++) {
			convObj.token = tokens[i];
			if (convObj.token.type === TokenType.OPEN_PAREN) {
				convObj.parenDepth++;
			} else if (convObj.token.type === TokenType.CLOSE_PAREN) {
				convObj.parenDepth--;
			}
			if (convObj.token.type === TokenType.BLOCK_D) {
				convObj.argsListToken = tokens[i + 1];
				//convert to HNS

				//open paren flagged with TokenDataConvert
				let openParenToken = new Token(
					TokenType.OPEN_PAREN, 
					new TokenDataConvert(
						++convObj.parenDepth,
						TokenType.BLOCK_D,
						"D(" + TBTokenWriter.argArrToString(convObj.argsListToken.data.value) + ")"
						), 
					convObj.token.tokenPos);
				convObj.retval.push(openParenToken);

				//iterate through arg tokens and convert to DM, M, Y
				for (let j = 0; j < convObj.argsListToken.data.value.length; j++) {
					convObj.argToken = convObj.argsListToken.data.value[j];
					if (j > 0) {
						let argOrToken = new Token(TokenType.LOGICAL_OR, new TokenDataOperator("OR"), convObj.token.tokenPos);
						convObj.retval.push(argOrToken);
					}

					//convert args to HNS
					convObj.retval.push(new Token(TokenType.OPEN_PAREN, new TokenDataNumber(++convObj.parenDepth), convObj.token.tokenPos));
					if (convObj.argToken.type == null) throw new Error("argToken.type is null");
					switch (convObj.argToken.type) {
						case TokenType.BLOCKARG_D_MD: // point in time with MD precision
							this.convArgD(convObj, "MD");
							break;
						case TokenType.BLOCKARG_D_YMD: // point in time with YMD precision
							this.convArgD(convObj, "YMD");
							break;
						case TokenType.BLOCKARG_D_RANGE_MD: // range with MD precision
							this.convArgRange(convObj, "MD");
							break;
						case TokenType.BLOCKARG_D_RANGE_YMD: // range with YMD precision
							this.convArgRange(convObj, "YMD");
							break;

						default:
							throw new Error(`Unrecognized token type while converting T token at row: ${convObj.token.tokenPos.row} col:${convObj.token.tokenPos.colStart}-${convObj.token.tokenPos.colEnd} "${convObj.argToken.type}"`);
					}
					convObj.retval.push(new Token(TokenType.CLOSE_PAREN, new TokenDataNumber(--convObj.parenDepth), convObj.token.tokenPos));
				}
				convObj.retval.push(new Token(TokenType.CLOSE_PAREN, new TokenDataNumber(--convObj.parenDepth), convObj.token.tokenPos));
				i++;
			} else {
				convObj.retval.push(convObj.token);
			}
		}
		return convObj.retval;
	}

	static convArgD(convObj: TokenConvObj, precision: "MD" | "YMD") {
		// D(1/23) -> DM(23) && M(1)
		let dateParts = convObj.argToken.data.value;
		if (dateParts.d !== null) { // no day: D(2023/3) is the whole month
			convObj.retval.push(new Token(TokenType.BLOCK_DM, new TokenDataBlockType("DM"), convObj.token.tokenPos));
			let argsTokenDM = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(dateParts.d), convObj.token.tokenPos);
			let argsListTokenDM = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenDM]), convObj.token.tokenPos);
			convObj.retval.push(argsListTokenDM);
			convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
		}
		convObj.retval.push(new Token(TokenType.BLOCK_M, new TokenDataBlockType("M"), convObj.token.tokenPos));
		let argsTokenM = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(dateParts.m), convObj.token.tokenPos);
		let argsListTokenM = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenM]), convObj.token.tokenPos);
		convObj.retval.push(argsListTokenM);
		if (precision === "YMD") {
			convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
			convObj.retval.push(new Token(TokenType.BLOCK_Y, new TokenDataBlockType("Y"), convObj.token.tokenPos));
			let argsTokenY = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(dateParts.y), convObj.token.tokenPos);
			let argsListTokenY = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenY]), convObj.token.tokenPos);
			convObj.retval.push(argsListTokenY);
		}
	}

	static convArgRange(convObj: TokenConvObj, precision: "MD" | "YMD") {
		// add DM, M, Y blocks to convObj.retval
		let lhs = convObj.argToken.data.value.lhs;
		let rhs = convObj.argToken.data.value.rhs;

		//console.log("lhs:", lhs, "rhs:", rhs);

		let addOrToken = false;

		let mRangeL = lhs.m;
		let mRangeR = rhs.m-1; // -1 because we don't want to include the rhs month in the range
		let yRangeL = lhs.y;
		let yRangeR = rhs.y-1; // -1 because we don't want to include the rhs year in the range

		if (lhs.y === rhs.y
			&& lhs.m === rhs.m
			&& lhs.d === rhs.d) {
			let addAndToken = false;
			//UNTESTED
			//dates are the same. treat as a single value/point.
			// DD(dd) && M(m)[ && Y(y)]
			convObj.retval.push(new Token(TokenType.BLOCK_DM, new TokenDataBlockType("DM"), convObj.token.tokenPos));
			let argsTokenDM = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(lhs.d), convObj.token.tokenPos);
			let argsListTokenDM = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenDM]), convObj.token.tokenPos);
			convObj.retval.push(argsListTokenDM);
			
			convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
			convObj.retval.push(new Token(TokenType.BLOCK_M, new TokenDataBlockType("M"), convObj.token.tokenPos));
			let argsTokenM = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(lhs.m), convObj.token.tokenPos);
			let argsListTokenM = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenM]), convObj.token.tokenPos);
			convObj.retval.push(argsListTokenM);

			if (precision === "YMD") {
				convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
				convObj.retval.push(new Token(TokenType.BLOCK_Y, new TokenDataBlockType("Y"), convObj.token.tokenPos));
				let argsTokenY = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(lhs.y), convObj.token.tokenPos);
				let argsListTokenY = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenY]), convObj.token.tokenPos);
				convObj.retval.push(argsListTokenY);
				
			}
			addAndToken = true;
		} else if (lhs.y === rhs.y
			&& lhs.m == rhs.m) {
			//UNTESTED
			//date range is within the same month
			// DM(lhs.d-rhs.d) && M(m) [&& Y(lhs.y)]
			this.convRangeDM(convObj, lhs.d, rhs.d, lhs.m, lhs.y);
		} else if (lhs.y == rhs.y) {
			// same year 
			// ((DM(lhs.d-31) || M(mRangeL-mRangeR) || DM(1-rhs.d)) && Y(lhs.y))
			convObj.retval.push(new Token(TokenType.OPEN_PAREN, new TokenDataNumber(++convObj.parenDepth), convObj.token.tokenPos));
			if (precision === "YMD") {
				convObj.retval.push(new Token(TokenType.OPEN_PAREN, new TokenDataNumber(++convObj.parenDepth), convObj.token.tokenPos));
			}	
			if (lhs.d > 1) {
				//DM(lhs.d-31)
				this.convRangeDM(convObj, lhs.d, 31, lhs.m, null);
				addOrToken = true;
				mRangeL++;
			}
			if (rhs.d == 31) {
				mRangeR++;
			}
			if (mRangeL <= mRangeR) {
				//M(mRangeL-mRangeR)
				if (addOrToken) convObj.retval.push(new Token(TokenType.LOGICAL_OR, new TokenDataOperator("OR"), convObj.token.tokenPos));
				this.convRangeM(convObj, mRangeL, mRangeR, null);
				addOrToken = true;
			}
			//DM(1-rhs.d)
			if (rhs.d < 31) {
				if (addOrToken) convObj.retval.push(new Token(TokenType.LOGICAL_OR, new TokenDataOperator("OR"), convObj.token.tokenPos));
				this.convRangeDM(convObj, 1, rhs.d, rhs.m, null);
			}
			if (precision === "YMD") {
				convObj.retval.push(new Token(TokenType.CLOSE_PAREN, new TokenDataNumber(--convObj.parenDepth), convObj.token.tokenPos));
				convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
				convObj.retval.push(new Token(TokenType.BLOCK_Y, new TokenDataBlockType("Y"), convObj.token.tokenPos));
				let argsTokenY = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(lhs.y), convObj.token.tokenPos);
				let argsListTokenY = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenY]), convObj.token.tokenPos);
				convObj.retval.push(argsListTokenY);
			}
			convObj.retval.push(new Token(TokenType.CLOSE_PAREN, new TokenDataNumber(--convObj.parenDepth), convObj.token.tokenPos));
			
		} else {
			//UNTESTED
			// different years
			// (DM(lhs.d-31) || M(mRangeL-12) || Y(yRangeL-yRangeR) || M(1-mRangeR) || DM(1-rhs.d))
			convObj.retval.push(new Token(TokenType.OPEN_PAREN, new TokenDataNumber(++convObj.parenDepth), convObj.token.tokenPos));
			let firstOfYearFlg = (lhs.m===1 && lhs.d===1);
			if (!firstOfYearFlg){
				if (lhs.d > 1) {
					//DM(lhs.d-31)
					this.convRangeDM(convObj, lhs.d, 31, lhs.m, lhs.y);
					addOrToken = true;
					mRangeL++;
				}
				if (mRangeL < 12) {
					//M(mRangeL-12)
					if (addOrToken) convObj.retval.push(new Token(TokenType.LOGICAL_OR, new TokenDataOperator("OR"), convObj.token.tokenPos));
					this.convRangeM(convObj, mRangeL, 12, lhs.y);
					addOrToken = true;
				}
				yRangeL++;
			}
			
			if (yRangeL <= yRangeR) {
				//Y(yRangeL-yRangeR)
				if (addOrToken) convObj.retval.push(new Token(TokenType.LOGICAL_OR, new TokenDataOperator("OR"), convObj.token.tokenPos));
				this.convRangeY(convObj, yRangeL, yRangeR);
				addOrToken = true;
			}
			if (rhs.m > 1
				) {
				//M(1-mRangeR)
				if (addOrToken) convObj.retval.push(new Token(TokenType.LOGICAL_OR, new TokenDataOperator("OR"), convObj.token.tokenPos));
				this.convRangeM(convObj, 1, mRangeR, rhs.y);
				addOrToken = true;
			}
			if (addOrToken) convObj.retval.push(new Token(TokenType.LOGICAL_OR, new TokenDataOperator("OR"), convObj.token.tokenPos));
			//DM(1-rhs.d)
			this.convRangeDM(convObj, 1, rhs.d, rhs.m, rhs.y);
			convObj.retval.push(new Token(TokenType.CLOSE_PAREN, new TokenDataNumber(--convObj.parenDepth), convObj.token.tokenPos));
		}
	}

	static convRangeDM(convObj: TokenConvObj, ddMin: number, ddMax: number, month: number, year: number | null) {
		// adds a Left cap occupying a month range
		// (H(hour) && N(min) && S(secMin-secMax))

		convObj.retval.push(new Token(TokenType.OPEN_PAREN, new TokenDataNumber(++convObj.parenDepth), convObj.token.tokenPos));
		let addAndToken = false;

		convObj.retval.push(new Token(TokenType.BLOCK_DM, new TokenDataBlockType("DM"), convObj.token.tokenPos));
		let argsTokenDM;
		if (ddMin === ddMax) {
			argsTokenDM = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(ddMin), convObj.token.tokenPos);
		} else {
			argsTokenDM = new Token(TokenType.BLOCKARG_DM_RANGE, new TokenDataBlockArgRange({ "lhs": ddMin+"", "rhs": ddMax+"" }), convObj.token.tokenPos);
		}
		let argsListTokenDM = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenDM]), convObj.token.tokenPos);
		convObj.retval.push(argsListTokenDM);
		
		convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
		convObj.retval.push(new Token(TokenType.BLOCK_M, new TokenDataBlockType("M"), convObj.token.tokenPos));
		let argsTokenM = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(month), convObj.token.tokenPos);
		let argsListTokenM = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenM]), convObj.token.tokenPos);
		convObj.retval.push(argsListTokenM);

		if (year !== null) {
			convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
			convObj.retval.push(new Token(TokenType.BLOCK_Y, new TokenDataBlockType("Y"), convObj.token.tokenPos));
			let argsTokenY = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(year), convObj.token.tokenPos);
			let argsListTokenY = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenY]), convObj.token.tokenPos);
			convObj.retval.push(argsListTokenY);
		}
		addAndToken = true;
		convObj.retval.push(new Token(TokenType.CLOSE_PAREN, new TokenDataNumber(--convObj.parenDepth), convObj.token.tokenPos));
	}

	static convRangeM(convObj: TokenConvObj, monthMin: number, monthMax: number, year: number | null) {
		// adds a cap occupying a year range
		// (Y(year) && M(monthMin-monthMax))
		convObj.retval.push(new Token(TokenType.OPEN_PAREN, new TokenDataNumber(++convObj.parenDepth), convObj.token.tokenPos));
		let addAndToken = false;

		convObj.retval.push(new Token(TokenType.BLOCK_M, new TokenDataBlockType("M"), convObj.token.tokenPos));
		let argsTokenM;
		if (monthMin === monthMax) {
			argsTokenM = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(monthMin), convObj.token.tokenPos);
		} else {
			argsTokenM = new Token(TokenType.BLOCKARG_M_RANGE, new TokenDataBlockArgRange({ "lhs": monthMin+"", "rhs": monthMax+"" }), convObj.token.tokenPos);
		}
		let argsListTokenM = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenM]), convObj.token.tokenPos);
		convObj.retval.push(argsListTokenM);
		
		if (year !== null) {
			convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
			convObj.retval.push(new Token(TokenType.BLOCK_Y, new TokenDataBlockType("Y"), convObj.token.tokenPos));
			let argsTokenY = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(year), convObj.token.tokenPos);
			let argsListTokenY = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenY]), convObj.token.tokenPos);
			convObj.retval.push(argsListTokenY);
		}
		addAndToken = true;
		convObj.retval.push(new Token(TokenType.CLOSE_PAREN,new TokenDataNumber(--convObj.parenDepth), convObj.token.tokenPos));
	}

	static convRangeY(convObj: TokenConvObj, yearMin: number, yearMax: number) {
		// adds a year range
		// Y(yearMin-yearMax)
		convObj.retval.push(new Token(TokenType.BLOCK_Y, new TokenDataBlockType("Y"), convObj.token.tokenPos));
		let argsTokenY;
		if (yearMin === yearMax) {
			argsTokenY = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(yearMin), convObj.token.tokenPos);
		} else {
			argsTokenY = new Token(TokenType.BLOCKARG_Y_RANGE, new TokenDataBlockArgRange({ "lhs": yearMin+"", "rhs": yearMax+"" }), convObj.token.tokenPos);
		}
		let argsListTokenY = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenY]), convObj.token.tokenPos);
		convObj.retval.push(argsListTokenY);
	}

}

export { TokenConvD };