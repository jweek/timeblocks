import { TBLog } from "./tblog";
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
};


/**
 * Converts T tokens to HNS tokens
 */
class TokenConvT {
	static convert(tokens: Token[]): Token[] {

		let placeholderToken = new Token(TokenType.UNKNOWN, new TokenData(null), { row: 0, colStart: 0, colEnd: 0});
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
			if (convObj.token.type === TokenType.BLOCK_T) {
				convObj.argsListToken = tokens[i + 1];
				//convert to HNS

				//open paren flagged with TokenDataConvert
				let openParenToken = new Token(
					TokenType.OPEN_PAREN, 
					new TokenDataConvert(
						++convObj.parenDepth,
						TokenType.BLOCK_T,
						"T(" + TBTokenWriter.argArrToString(convObj.argsListToken.data.value) + ")"
						), 
					convObj.token.tokenPos);
				convObj.retval.push(openParenToken);

				//iterate through arg tokens and convert to HNS
				for (let j = 0; j < convObj.argsListToken.data.value.length; j++) {
					convObj.argToken = convObj.argsListToken.data.value[j];
					if (j > 0) {
						let argOrToken = new Token(TokenType.LOGICAL_OR, new TokenDataOperator("OR"), convObj.token.tokenPos)
						convObj.retval.push(argOrToken);
					}

					//convert args to HNS
					convObj.retval.push(new Token(TokenType.OPEN_PAREN, new TokenDataNumber(++convObj.parenDepth), convObj.token.tokenPos));
					switch (convObj.argToken.type) {
						case TokenType.BLOCKARG_T_H: // point in time with H precision
							this.convTArgH(convObj);
							break;
						case TokenType.BLOCKARG_T_N: // point in time with N precision
							this.convTArgN(convObj);
							break;
						case TokenType.BLOCKARG_T_S: // point in time with S precision
							this.convTArgS(convObj);
							break;
						case TokenType.BLOCKARG_T_RANGE_HH: // range with H precision
							this.convTArgRange(convObj, "H", "H");
							break;
						case TokenType.BLOCKARG_T_RANGE_HN: // range with H and N precision
							this.convTArgRange(convObj, "H", "N");
							break;
						case TokenType.BLOCKARG_T_RANGE_HS: // range with H and S precision
							this.convTArgRange(convObj, "H", "S");
							break;
						case TokenType.BLOCKARG_T_RANGE_NH: // range with N and H precision
							this.convTArgRange(convObj, "N", "H");
							break;
						case TokenType.BLOCKARG_T_RANGE_NN: // range with N precision
							this.convTArgRange(convObj, "N", "N");
							break;
						case TokenType.BLOCKARG_T_RANGE_NS: // range with N and S precision
							this.convTArgRange(convObj, "N", "S");
							break;
						case TokenType.BLOCKARG_T_RANGE_SH: // range with S and H precision
							this.convTArgRange(convObj, "S", "H");
							break;
						case TokenType.BLOCKARG_T_RANGE_SN: // range with S and N precision
							this.convTArgRange(convObj, "S", "N");
							break;
						case TokenType.BLOCKARG_T_RANGE_SS: // range with S precision
							this.convTArgRange(convObj, "S", "S");
							break;
						default:
							//placeholder NONE block. This will be replaced with the actual HNS block tokens later.
							let tokH = new Token(TokenType.BLOCK_NONE, new TokenDataBlockType("NONE"), convObj.token.tokenPos)
							convObj.retval.push(tokH);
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
		//console.log("tokens", tokens);
		//console.log("Converted Tokens:", TBTokenWriter.tokenArrToString(convObj.retval));
		return convObj.retval;
	}

	static convTArgH(convObj: TokenConvObj): void {
		// T(1) -> H(1)
		convObj.retval.push(new Token(TokenType.BLOCK_H, new TokenDataBlockType("H"), convObj.token.tokenPos));
		let argsTokenH = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(convObj.argToken.data.value), convObj.token.tokenPos)
		let argsListTokenH = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenH]), convObj.token.tokenPos)
		convObj.retval.push(argsListTokenH);
	}

	static convTArgN(convObj: TokenConvObj): void {
		// T(1:23) -> H(1) && N(23)
		let timeParts = convObj.argToken.data.value.split(":");
		convObj.retval.push(new Token(TokenType.BLOCK_H, new TokenDataBlockType("H"), convObj.token.tokenPos));
		let argsTokenH = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(timeParts[0]), convObj.token.tokenPos)
		let argsListTokenH = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenH]), convObj.token.tokenPos)
		convObj.retval.push(argsListTokenH);
		convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
		convObj.retval.push(new Token(TokenType.BLOCK_N, new TokenDataBlockType("N"), convObj.token.tokenPos));
		let argsTokenN = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(timeParts[1]), convObj.token.tokenPos)
		let argsListTokenN = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenN]), convObj.token.tokenPos)
		convObj.retval.push(argsListTokenN);
	}

	static convTArgS(convObj: TokenConvObj): void {
		// T(1:23:45) -> H(1) && N(23) && S(45) 
		let timeParts = convObj.argToken.data.value.split(":");
		convObj.retval.push(new Token(TokenType.BLOCK_H, new TokenDataBlockType("H"), convObj.token.tokenPos));
		let argsTokenH = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(timeParts[0]), convObj.token.tokenPos)
		let argsListTokenH = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenH]), convObj.token.tokenPos)
		convObj.retval.push(argsListTokenH);
		convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
		convObj.retval.push(new Token(TokenType.BLOCK_N, new TokenDataBlockType("N"), convObj.token.tokenPos));
		let argsTokenN = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(timeParts[1]), convObj.token.tokenPos)
		let argsListTokenN = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenN]), convObj.token.tokenPos)
		convObj.retval.push(argsListTokenN);
		convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
		convObj.retval.push(new Token(TokenType.BLOCK_S, new TokenDataBlockType("S"), convObj.token.tokenPos));
		let argsTokenS = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(timeParts[2]), convObj.token.tokenPos)
		let argsListTokenS = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenS]), convObj.token.tokenPos)
		convObj.retval.push(argsListTokenS);
	}

	static convTArgRange(convObj: TokenConvObj, lPrecision: "H"|"N"|"S", rPrecision: "H"|"N"|"S") {
		// add HNS blocks to convObj.retval
		let lhs = convObj.argToken.data.value.lhs;
		let rhs = convObj.argToken.data.value.rhs;
		// times are plain numbers: hours, minutes, seconds
		const timeOf = (text: string) => {
			const [h, m = 0, s = 0] = text.split(":").map((part) => parseInt(part, 10));
			return { h, m, s, total: h * 3600 + m * 60 + s };
		};
		let lTime = timeOf(lhs);
		let rTime = timeOf(rhs);

		let wrapFlg = lTime.total > rTime.total;
		if (wrapFlg) {
			//swap
			[lTime, rTime] = [rTime, lTime];

			let tempPrec = lPrecision;
			lPrecision = rPrecision;
			rPrecision = tempPrec;
		}

		let lHours = lTime.h;
		let lMins = lTime.m;
		let lSecs = lTime.s;

		let rHours = rTime.h;
		let rMins = rTime.m;
		let rSecs = rTime.s;

		if (IS_DEBUG) TBLog.debug("[tb] lhs:" + lhs, "rhs:" + rhs);
		if (IS_DEBUG) TBLog.debug("[tb] wrapFlg", wrapFlg, "lTime:", lTime, "rTime:", rTime);

		let addOrToken = false;
		if (wrapFlg) { // (ALL && NOT([HNS_RANGE_BLOCKS]))
			convObj.retval.push(new Token(TokenType.BLOCK_ALL, new TokenDataBlockType("ALL"), convObj.token.tokenPos));
			convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
			convObj.retval.push(new Token(TokenType.LOGICAL_NOT, new TokenDataOperator("NOT"), convObj.token.tokenPos));
			convObj.retval.push(new Token(TokenType.OPEN_PAREN, new TokenDataNumber(++convObj.parenDepth), convObj.token.tokenPos));

		}

		let offsetLN = 0;
		let offsetLH = 0;

		if (lHours == rHours
			&& lMins == rMins
			&& lSecs == rSecs) {
			//times are the same. output a single block based on most specific precision
			const precise = lPrecision == "S" || rPrecision == "S";
			const minute = precise || lPrecision != "H" || rPrecision != "H";
			const push = (type: TokenType, name: "H" | "N" | "S", value: number) => {
				const arg = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(value), convObj.token.tokenPos);
				convObj.retval.push(new Token(type, new TokenDataBlockType(name), convObj.token.tokenPos));
				convObj.retval.push(new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([arg]), convObj.token.tokenPos));
			};
			const and = () => convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
			if (precise) {
				push(TokenType.BLOCK_S, "S", lSecs);
				and();
			}
			if (minute) {
				push(TokenType.BLOCK_N, "N", lMins);
				and();
			}
			push(TokenType.BLOCK_H, "H", lHours);
		} else if (lHours == rHours
			&& lMins == rMins) {
			//seconds range
			this.convTRangeS(convObj, lSecs, rSecs, lMins, lHours);
		} else {
			// output second end caps. A piece with equal ends would be one point, so it is left out
			if (lPrecision == "S") {
				offsetLN = 1;
				this.convTRangeS(convObj, lSecs, 60, lMins, lHours);
				addOrToken = true;
			}
			if (rPrecision == "S" && rSecs > 0) {
				if (addOrToken) convObj.retval.push(new Token(TokenType.LOGICAL_OR, new TokenDataOperator("OR"), convObj.token.tokenPos));
				this.convTRangeS(convObj, 0, rSecs, rMins, rHours);
				addOrToken = true;
			}
			if (lHours == rHours) {
				// same hour, add minute range
				if (lMins + offsetLN < rMins) {
					if (addOrToken) convObj.retval.push(new Token(TokenType.LOGICAL_OR, new TokenDataOperator("OR"), convObj.token.tokenPos));
					this.convTRangeN(convObj, lMins + offsetLN, rMins, lHours);
					addOrToken = true;
				}
			} else {
				// output minute end caps
				if (lPrecision != "H") {
					if (lMins + offsetLN < 60) {
						if (addOrToken) convObj.retval.push(new Token(TokenType.LOGICAL_OR, new TokenDataOperator("OR"), convObj.token.tokenPos));
						this.convTRangeN(convObj, lMins + offsetLN, 60, lHours);
						addOrToken = true;
					}
					offsetLH = 1;
				}
				if (rPrecision != "H" && rMins > 0) {
					if (addOrToken) convObj.retval.push(new Token(TokenType.LOGICAL_OR, new TokenDataOperator("OR"), convObj.token.tokenPos));
					this.convTRangeN(convObj, 0, rMins, rHours);
					addOrToken = true;
				}
				if (lHours + offsetLH < rHours) {
					// output hour range
					if (addOrToken) convObj.retval.push(new Token(TokenType.LOGICAL_OR, new TokenDataOperator("OR"), convObj.token.tokenPos));
					this.convTRangeH(convObj, lHours + offsetLH, rHours);
					addOrToken = true;
				}

			}
		}
		if (wrapFlg) {
			//close paren for NOT
			convObj.retval.push(new Token(TokenType.CLOSE_PAREN, new TokenDataNumber(--convObj.parenDepth), convObj.token.tokenPos));
		}
	}

	static convTRangeS(convObj: TokenConvObj, secMin: number, secMax: number, min: number, hour: number) {
		// adds a Left cap occupying a minute range
		// (H(hour) && N(min) && S(secMin-secMax))
		convObj.retval.push(new Token(TokenType.OPEN_PAREN, new TokenDataNumber(++convObj.parenDepth), convObj.token.tokenPos));
		convObj.retval.push(new Token(TokenType.BLOCK_H, new TokenDataBlockType("H"), convObj.token.tokenPos));
		let argsTokenH = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(hour), convObj.token.tokenPos)
		let argsListTokenH = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenH]), convObj.token.tokenPos)
		convObj.retval.push(argsListTokenH);
		convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
		convObj.retval.push(new Token(TokenType.BLOCK_N, new TokenDataBlockType("N"), convObj.token.tokenPos));
		let argsTokenN = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(min), convObj.token.tokenPos)
		let argsListTokenN = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenN]), convObj.token.tokenPos)
		convObj.retval.push(argsListTokenN);
		convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
		convObj.retval.push(new Token(TokenType.BLOCK_S, new TokenDataBlockType("S"), convObj.token.tokenPos));
		let argsTokenS = new Token(TokenType.BLOCKARG_S_RANGE, new TokenDataBlockArgRange({ "lhs": secMin+"", "rhs": secMax+""}), convObj.token.tokenPos)
		let argsListTokenS = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenS]), convObj.token.tokenPos)
		convObj.retval.push(argsListTokenS);
		convObj.retval.push(new Token(TokenType.CLOSE_PAREN, new TokenDataNumber(--convObj.parenDepth), convObj.token.tokenPos));
	}

	static convTRangeN(convObj: TokenConvObj, minMin: number, minMax: number, hour: number) {
		// adds a Left cap occupying a minute range
		// (H(hour) && N(minMin-minMax))
		convObj.retval.push(new Token(TokenType.OPEN_PAREN, new TokenDataNumber(++convObj.parenDepth), convObj.token.tokenPos));
		convObj.retval.push(new Token(TokenType.BLOCK_H, new TokenDataBlockType("H"), convObj.token.tokenPos));
		let argsTokenH = new Token(TokenType.BLOCKARG_INT, new TokenDataNumber(hour), convObj.token.tokenPos)
		let argsListTokenH = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenH]), convObj.token.tokenPos)
		convObj.retval.push(argsListTokenH);
		convObj.retval.push(new Token(TokenType.LOGICAL_AND, new TokenDataOperator("AND"), convObj.token.tokenPos));
		convObj.retval.push(new Token(TokenType.BLOCK_N, new TokenDataBlockType("N"), convObj.token.tokenPos));
		let argsTokenN = new Token(TokenType.BLOCKARG_N_RANGE, new TokenDataBlockArgRange({ "lhs": minMin+"", "rhs": minMax+""}), convObj.token.tokenPos)
		let argsListTokenN = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenN]), convObj.token.tokenPos)
		convObj.retval.push(argsListTokenN);
		convObj.retval.push(new Token(TokenType.CLOSE_PAREN, new TokenDataNumber(--convObj.parenDepth), convObj.token.tokenPos));
	}

	static convTRangeH(convObj: TokenConvObj, hourMin: number, hourMax: number) {
		// adds a block occupying an hour range
		// H(hourMin-hourMax)
		convObj.retval.push(new Token(TokenType.BLOCK_H, new TokenDataBlockType("H"), convObj.token.tokenPos));
		let argsTokenH = new Token(TokenType.BLOCKARG_H_RANGE, new TokenDataBlockArgRange({ "lhs": hourMin+"", "rhs": hourMax+""}), convObj.token.tokenPos)
		let argsListTokenH = new Token(TokenType.BLOCKARG_LIST, new TokenDataTokenArray([argsTokenH]), convObj.token.tokenPos)
		convObj.retval.push(argsListTokenH);
	}

}

export { TokenConvT };