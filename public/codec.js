"use strict";
// Mirage URL codec.
// A proxied page lives at "/service/<code>". The code is NOT the real URL: it is the URL with every byte scrambled
// by a key and written in URL-safe base64 (letters, digits, "-" and "_"), so links no longer contain a readable address.
//
// This is obfuscation, not encryption: the key is in this file, which every visitor downloads. It keeps readable
// addresses out of links, history lists and logs; it does not protect against someone who looks at the code.
//
// This file is loaded by the page, the service worker (importScripts) and the Node server (vm), so all of them agree.
(function (g) {
  var codec = {
    // IMPORTANT: Scramjet saves "encode" and "decode" as text (toString) and rebuilds them in the page, in the service
    // worker and inside proxied pages. They must stay self-contained: only built-ins, nothing from outside the function.
    encode: function (url) {
      if (!url) return url;
      var key = "mirage-7f3a91c2e4b8d605-sj", bin = unescape(encodeURIComponent(url)), out = "", i;
      for (i = 0; i < bin.length; i++) out += String.fromCharCode(bin.charCodeAt(i) ^ key.charCodeAt(i % key.length) ^ ((i * 7 + 13) & 127));
      return btoa(out).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    },
    decode: function (str) {
      if (!str) return str;
      try {
        var key = "mirage-7f3a91c2e4b8d605-sj", b64 = str.replace(/-/g, "+").replace(/_/g, "/"), bin, out = "", i;
        while (b64.length % 4) b64 += "=";
        bin = atob(b64);
        for (i = 0; i < bin.length; i++) out += String.fromCharCode(bin.charCodeAt(i) ^ key.charCodeAt(i % key.length) ^ ((i * 7 + 13) & 127));
        return decodeURIComponent(escape(out));
      } catch (e) { return str; }
    },
  };

  // What is handed to Scramjet (the controller's "codec" option).
  codec.config = { encode: codec.encode, decode: codec.decode };

  codec.PREFIX = "/service/";
  // "/service/<code>" for a real URL
  codec.proxyPath = function (real) { return codec.PREFIX + codec.encode(real); };

  // The real URL for the part after "/service/" (it may end with "#<code of the hash>"), or "" if it is not one.
  // Old-style addresses (the URL percent-encoded) are still understood.
  codec.realFromProxied = function (rest) {
    rest = String(rest || "");
    var h = rest.indexOf("#"), main = h < 0 ? rest : rest.slice(0, h), frag = h < 0 ? "" : rest.slice(h + 1), real = "";
    if (/^https?:\/\//i.test(main)) real = main;                       // not encoded at all
    else {
      real = codec.decode(main);
      if (!/^https?:\/\//i.test(real)) {                               // old style: percent-encoded
        try { real = decodeURIComponent(main); }
        catch (e) { real = main.replace(/(%[0-9a-fA-F]{2})+/g, function (m) { try { return decodeURIComponent(m); } catch (e2) { return m; } }); }
      }
    }
    real = real.replace(/^(https?:)\/(?!\/)/i, "$1//");                // "https:/host" -> "https://host"
    if (!/^https?:\/\//i.test(real)) return "";
    if (frag) real += "#" + codec.decode(frag);
    return real;
  };

  g.MirageCodec = codec;
})(typeof self !== "undefined" ? self : globalThis);
