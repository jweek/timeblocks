import { NodeType } from "./nodetype";

export class TBNode {
  type: number;
  userData: Map<string, any> = new Map();

  constructor() {
    this.type = NodeType.UNKNOWN;
  }

  setUserData(key: string, value: any): void {
    this.userData.set(key, value);
  }

  getUserData(key: string): any {
    return this.userData.get(key);
  }

  getUserDataMap(): Map<string, any> {
    return new Map(this.userData);
  }

  getUserDataSize(): number {
    return this.userData.size;
  }
}
