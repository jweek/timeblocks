/** Reads and checks the date text of a schedule, such as 3/5 or 2023/3/5. */
export class TBDateText {


  static isValidDate(dateStr: string): boolean {
    let dateParts = this.getDateParts(dateStr);
    if (dateParts.d === null && dateParts.m === null && dateParts.y === null) {
      return false;
    }
    return true;
  }

  static isNumeric(str: string): boolean {
    if (typeof str != "string") return false; // we only process strings!
    return (
      !isNaN(Number(str)) && // use type coercion to parse the entirety of the string (`parseFloat` alone does not do this)...
      !isNaN(parseInt(str))
    ); // ...and ensure strings of whitespace fail
  }
  /**
   * break date string into d,m,y parts
   * @param {*} dateStr YYYY, YYYY/M, YYYY/M/D, M/D
   * @returns object with d,m,y properties. null d, m, and y if invalid.
   */
  static getDateParts(dateStr: string): DateParts {
    const dateParts = dateStr.split("/");
    let retval: { d: number | null; m: number | null; y: number | null } = {
      d: null,
      m: null,
      y: null,
    };
    if (dateParts.length == 3) {
      //2023/1/23
      retval.d = parseInt(dateParts[2]);
      retval.m = parseInt(dateParts[1]);
      retval.y = parseInt(dateParts[0]);
    } else if (dateParts.length == 2) {
      //2023/1
      if ((dateParts[0] + "").length === 4) {
        retval.y = parseInt(dateParts[0]);
        retval.m = parseInt(dateParts[1]);
        retval.d = 1;
      } else {
        //1/23
        retval.d = parseInt(dateParts[1]);
        retval.m = parseInt(dateParts[0]);
        retval.y = null;
      }
    } else if (dateParts.length == 1) {
      //2023
      retval.y = parseInt(dateParts[0]);
    } else {
      // > 3 invalid
      return retval;
    }

    let validFlg = true;
    if (retval.d !== null && (retval.d < 1 || retval.d > 31)) {
      validFlg = false;
    }
    if (retval.m !== null && (retval.m < 1 || retval.m > 12)) {
      validFlg = false;
    }
    if (retval.y !== null && (retval.y < 1000 || retval.y > 9999)) {
      validFlg = false;
    }
    if (validFlg === false) {
      retval.d = null;
      retval.m = null;
      retval.y = null;
    }
    return retval;
  }}
