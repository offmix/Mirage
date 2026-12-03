// Loads public/codec.js (the same file the browser and the service worker use) for the Node server.
// If the file is missing the server still starts, with the old address format.
import fs from "node:fs";
import vm from "node:vm";

const legacy = {
  PREFIX: "/service/",
  proxyPath: (u) => "/service/" + encodeURIComponent(u),
  realFromProxied: (rest) => {
    let r;
    try { r = decodeURIComponent(rest); } catch { r = String(rest); }
    return /^https?:\/\//i.test(r) ? r : "";
  },
};

let codec = legacy;
try {
  const sandbox = { btoa, atob };
  sandbox.self = sandbox;
  vm.runInNewContext(fs.readFileSync(new URL("./public/codec.js", import.meta.url), "utf8"), sandbox);
  if (sandbox.MirageCodec) codec = sandbox.MirageCodec;
} catch (e) {
  console.warn("[mirage] public/codec.js could not be loaded (" + (e.code || e.message) + "). Using the old address format.");
}
export { codec };
