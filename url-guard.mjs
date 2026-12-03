// The address codec is optional here: without it only the old address format is understood.
let codec;
try { ({ codec } = await import("./codec-node.mjs")); }
catch { codec = { realFromProxied: (rest) => { try { const r = decodeURIComponent(rest); return /^https?:\/\//i.test(r) ? r : ""; } catch { return ""; } } }; }

// A page that navigates to a URL which was not rewritten for the proxy ends up on this server's own address:
//   "<this site>/https://note.com/n/abc"   (the real URL appended to our address)
//   "<this site>/n/abc"                    (a path meant for the site that was being proxied)
// Neither exists here, so they would be a 404. This turns them back into the real URL.

// Paths that belong to Mirage itself; a miss there is a real 404.
const RESERVED = ["/service/", "/scram/", "/baremux/", "/libcurl/", "/api/", "/wisp/", "/supabase/"];

// reqUrl: path + query of the request (e.g. "/https://note.com/a?b=1"); referer: the Referer header (optional).
// Returns the real http(s) URL to load through the proxy, or "".
export function escapedRealUrl(reqUrl, referer) {
  const path = String(reqUrl || "");
  if (!path.startsWith("/") || RESERVED.some((p) => path.startsWith(p))) return "";
  const m = path.match(/^\/(https?):\/{1,2}([^/?#].*)$/i);          // some servers collapse "//" into "/"
  if (m) {
    try { return new URL(m[1].toLowerCase() + "://" + m[2]).toString(); } catch { return ""; }
  }
  if (referer) {                                                      // a plain path: use the page that was being proxied as the base
    try {
      const r = new URL(referer);
      if (r.pathname.startsWith("/service/")) {
        const base = codec.realFromProxied(r.pathname.slice("/service/".length));
        if (base) return new URL(path, base).toString();
      }
    } catch {}
  }
  return "";
}
