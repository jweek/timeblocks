declare const IS_DEBUG: boolean;

type BlockRArgObj = {
  interval: {
    value: number;
    units: number;
  };
  duration: {
    value: number;
    units: number;
  };
  start: {
    date: DateParts;
    time: string;
  };
  count: number;
};

type TimeBlockType =
  | "Y"
  | "DW"
  | "DM"
  | "RDM"
  | "M"
  | "H"
  | "N"
  | "T"
  | "S"
  | "D"
  | "R"
  | "ALL"
  | "NONE";

interface FlexibleOptions {
  [key: string]: any;
}

interface Debuggable {
  debug?: string[];
}

type DateParts = {
  d: number | null;
  m: number | null;
  y: number | null;
};

type CssColor =
  | `transparent`
  | `#${string}` // Allows for hex values
  | `rgb(${number}, ${number}, ${number})`
  | `rgba(${number}, ${number}, ${number}, ${number | string})`
  | `hsl(${number}, ${number}%, ${number}%)`
  | `hsla(${number}, ${number}%, ${number}%, ${number | string})`;

type WorkerResponse =
  | {
      id?: number;
      success: true;
      result: {
        [key: string]: any;
        arrayBuffer?: ArrayBuffer;
      };
      moreToFollow?: boolean;
    }
  | {
      id?: number;
      success: false;
      error: string;
    };
