// Loads public/codec.js (the same file the browser and the service worker use) for the Node server.
import fs from "node:fs";
import vm from "node:vm";

const sandbox = { btoa, atob };
sandbox.self = sandbox;
vm.runInNewContext(fs.readFileSync(new URL("./public/codec.js", import.meta.url), "utf8"), sandbox);
export const codec = sandbox.MirageCodec;
