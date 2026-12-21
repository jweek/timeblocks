/** every error the library throws is a TBError or a subclass */
export class TBError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TBError";
  }
}
