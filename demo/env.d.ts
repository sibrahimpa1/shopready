/// <reference types="vite/client" />
/** Fingerprint of the demo data and the tables, set by the build. */
declare const __DEMO_DATA__: string;

declare module "sql.js" {
  export type Value = number | string | Uint8Array | null;
  export interface Statement {
    bind(values: Value[]): boolean;
    step(): boolean;
    getAsObject(): Record<string, Value>;
    free(): boolean;
  }
  export interface Database {
    exec(sql: string): unknown;
    prepare(sql: string): Statement;
    getRowsModified(): number;
    export(): Uint8Array;
    close(): void;
  }
  export interface Engine {
    Database: new (data?: Uint8Array) => Database;
  }
  export default function init(config?: { locateFile?: (file: string) => string }): Promise<Engine>;
}
