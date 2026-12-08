// =========================================================================
    // 1. SHREE-DEV7-0708 <-> UNICODE BIDIRECTIONAL ENGINE (COMPLETE & FIXED)
    // =========================================================================
    const ShreeDev7 = (() => {
      let remotePatches = [];
      try { remotePatches = JSON.parse(localStorage.getItem("adx_remote_patch_v3") || "[]"); } catch {}

      function setRemotePatches(list) {
        if (Array.isArray(list)) {
          remotePatches = list;
          try { localStorage.setItem("adx_remote_patch_v3", JSON.stringify(list)); } catch {}
        }
      }

      const V3_S2U_RULES = [
        ["A°m", "ऑ"], ["Am°", "ऑ"], ["Am±", "ऑं"], ["Am¡", "औ"], ["Am¢", "औं"],
        ["Amo", "ओ"], ["Am|", "ॐ"], ["Am}", "ओ\uE003"], ["Am]", "ओं\uE003"], ["Am£", "औ\uE003"], ["Am¤", "औं\uE003"],
        ["Am", "आ"], ["A±", "अँ"], ["A°", "ॲ"], ["A", "अ"],
        ["B©", "ई"], ["Bª", "ईं"], ["B", "इ"],
        ["D$", "ऊ"], ["C", "उ"],
        ["E¡", "ऐ"], ["E¢", "ऐं"], ["Eo", "ऐ"], ["E|", "ऐं"], ["E}", "ऐ\uE003"], ["E]", "ऐं\uE003"], ["E£", "ऐ\uE003"], ["E¤", "ऐं\uE003"], ["E°", "ॲ"], ["E", "ए"],
        ["G$", "ऋ"], ["G", "ऋ"], ["F$", "ऋ"], ["F", "ऋ"], ["D", "ऊ"],
        ["H$ê$", "करू"], ["H$é", "करु"], ["H$¥", "कृ"],
        ["H$", "क"], ["\\$", "फ"], ["’$", "फ"], ["º$", "क्त"], ["¸$", "क्क"], ["¹$", "क्व"],
        ["S>", "ड"], ["Q>", "ट"], ["R>", "ठ"], ["T>", "ढ"], ["N>", "छ"], ["L>", "ङ"], ["L", "ङ"],
        ["ï>", "ष्ट"], ["ð>", "ष्ठ"], ["Å>", "ट्ट"], ["Ç>", "ठ्ठ"], ["È>", "ड्ड"],
        ["Îm", "त्त"], ["‚m", "ज्ज"], ["Àm", "च"], ["Ëm", "त"],
        ["Ým", "न"], ["ë", "ल्"], ["ì", "व्"], ["ñ", "स्"], ["å", "म्"],
        ["³", "क्"], ["Š", "क्"], ["»", "ख्"], ["½", "ग्"], ["¾", "ग्न"], ["¿", "घ्"],
        ["À", "च्"], ["ƒ", "च्च"], ["Á", "ज्"], ["Â", "झ्"], ["‚", "ज्ज्"],
        ["Ê", "ण्"], ["Ë", "त्"], ["Î", "त्त्"], ["Ï", "थ्"], ["Ì", "त्र"], ["Í¶", "त्र्य"], ["Í`", "त्र्य"], ["Í", "त्र्य"],
        ["Ð", "द्र"], ["Ñ", "दृ"], ["Ô", "द्द"], ["Õ", "द्ध"], ["Ø", "द्भ"], ["Ù", "द्म"], ["Ú", "द्य"], ["Û", "द्व"],
        ["Ü", "ध्"], ["Ý", "न्"], ["Þ", "न्न"],
        ["à", "प्र"], ["á", "प्त"], ["ß", "प्"], ["â", "फ्"], ["ã", "ब्"], ["ä", "भ्"],
        ["æ", "य्"], ["è", "ऱ्"], ["é", "रु"], ["ê$", "रू"], ["ê", "रू"], ["„", "ल्ल"],
        ["í", "श्"], ["î", "ष्"], ["ï", "ष्ट"], ["ð", "ष्ठ"], ["ò", "स्र"],
        ["ó", "स्त्र"], ["ø", "ह्य"], ["÷", "ह्म"], ["ö", "हृ"], ["ù", "ळ्"], ["ú", "क्ष्"],
        ["ûb", "श्ल"], ["ûc", "श्ल"], ["û", "श्ल"], ["ü", "श्च"], ["ý", "श्न"], ["œ", "श्व"], ["¼", "ख्र"], ["«", "्र"], ["´", "्र"],
        ["ç", "्य"], ["‰", "्व"],
        ["I", "ख"], ["J", "ग"], ["K", "घ"], ["M", "च"], ["O", "ज"], ["P", "झ"], ["Ä", "ञ"],
        ["U", "ण"], ["V", "त"], ["W", "थ"], ["X", "द"], ["Y", "ध"], ["Z", "न"],
        ["n", "प"], ["~", "ब"], ["^", "भ"], ["_", "म"], ["‘", "म"],
        ["¶", "य"], ["`", "य"], ["a", "र"], ["b", "ल"], ["c", "ल"], ["d", "व"],
        ["e", "श"], ["f", "ष"], ["g", "स"], ["h", "ह"], ["i", "ळ"],
        ["j", "क्ष"], ["k", "ज्ञ"], ["l", "श्र"],
        ["m°", "ॉ"], ["m±", "ॉं"], ["m¡", "ौ"], ["m¢", "ौं"], ["mo", "ो"], ["m|", "ों"],
        ["m}", "ो\uE003"], ["m]", "ों\uE003"], ["m¤", "ौं\uE003"], ["m£", "ौ\uE003"],
        ["¤", "ैं\uE003"], ["£", "ै\uE003"],
        ["m", "ा"], ["r", "ी"], ["s", "ी"], ["t", "ीं"], ["u", "ी\uE003"], ["v", "ीं\uE003"],
        ["w", "ु"], ["þ", "ु"], ["y", "ू"], ["ÿ", "ू"], ["¥", "ृ"],
        ["o", "े"], ["|", "ें"], ["}", "े\uE003"], ["]", "ें\uE003"],
        ["¡", "ै"], ["¢", "ैं"],
        ["°", "ॅ"], ["±", "ँ"], ["§", "ं"], ["¨", "ं"], ["²", "्"],
        ["$$…", " :"], ["…", "ः"], ["@", "ऽ"],
        ["&&", "॥"], ["&", "।"],
        ["‹", ""],
        ["H", "क"], ["\\", "फ"], ["’", "फ"], ["º", "क्त"], ["S", "ड"], ["Q", "ट"], ["R", "ठ"], ["T", "ढ"], ["N", "छ"], ["$", ""]
      ];

      const U2S_VOWELS = {
        "अ": "A", "आ": "Am", "इ": "B", "ई": "B©", "उ": "C", "ऊ": "D$",
        "ऋ": "G$", "ए": "E", "ऐ": "Eo", "ओ": "Amo", "औ": "Am¡",
        "ऑ": "Am°", "ॲ": "A°", "ऍ": "E°"
      };

      const U2S_MATRAS = {
        "ा": "m", "ि": "{", "ी": "r", "ु": "w", "ू": "y", "ृ": "¥",
        "े": "o", "ै": "¡", "ो": "mo", "ौ": "m¡", "ॉ": "m°", "ॅ": "°"
      };

      const U2S_SIGNS = {
        "ं": "§", "ः": "…", "ँ": "±", "्": "²",
        "।": "&", "॥": "&&", "ऽ": "@", "ॐ": "Am|"
      };

      const U2S_FULL_CONSONANTS = {
        "क": "H$", "ख": "I", "ग": "J", "घ": "K", "ङ": "L>",
        "च": "M", "छ": "N>", "ज": "O", "झ": "P", "ञ": "Ä",
        "ट": "Q>", "ठ": "R>", "ड": "S>", "ढ": "T>", "ण": "U",
        "त": "V", "थ": "W", "द": "X", "ध": "Y", "न": "Z",
        "प": "n", "फ": "\\$", "ब": "~", "भ": "^", "म": "_",
        "य": "¶", "र": "a", "ऱ": "è", "ल": "b", "व": "d",
        "श": "e", "ष": "f", "स": "g", "ह": "h", "ळ": "i"
      };

      const U2S_HALF_CONSONANTS = {
        "क": "³", "ख": "»", "ग": "½", "घ": "¿", "ङ": "L>²",
        "च": "À", "छ": "N>²", "ज": "Á", "झ": "Â", "ञ": "Ä²",
        "ट": "Q>²", "ठ": "R>²", "ड": "S>²", "ढ": "T>²", "ण": "Ê",
        "त": "Ë", "थ": "Ï", "द": "X²", "ध": "Ü", "न": "Ý",
        "प": "ß", "फ": "â", "ब": "ã", "भ": "ä", "म": "å",
        "य": "æ", "र": "è", "ऱ": "è", "ल": "ë", "व": "ì",
        "श": "í", "ष": "î", "स": "ñ", "ह": "h²", "ळ": "ù"
      };

      const U2S_SPECIAL_CONJUNCTS = {
        "क्\u200Dष": "j", "क्ष": "j",
        "ज्\u200Dञ": "k", "ज्ञ": "k",
        "त्\u200Dर": "Ì", "त्र": "Ì",
        "श्\u200Dर": "l", "श्र": "l",
        "क्\u200Dत": "º$", "क्त": "º$",
        "क्\u200Dक": "¸$", "क्क": "¸$",
        "क्\u200Dव": "¹$", "क्व": "¹$",
        "ग्\u200Dन": "¾", "ग्न": "¾",
        "च्\u200Dच": "ƒ", "च्च": "ƒ",
        "ज्\u200Dज": "‚m", "ज्ज": "‚m",
        "त्\u200Dत": "Îm", "त्त": "Îm",
        "द्\u200Dर": "Ð", "द्र": "Ð",
        "द्\u200Dद": "Ô", "द्द": "Ô",
        "द्\u200Dध": "Õ", "द्ध": "Õ",
        "द्\u200Dभ": "Ø", "द्भ": "Ø",
        "द्\u200Dम": "Ù", "द्म": "Ù",
        "द्\u200Dय": "Ú", "द्य": "Ú",
        "द्\u200Dव": "Û", "द्व": "Û",
        "न्\u200Dन": "Þ", "न्न": "Þ",
        "प्\u200Dर": "à", "प्र": "à",
        "प्\u200Dत": "á", "प्त": "á",
        "ल्\u200Dल": "„", "ल्ल": "„",
        "ष्\u200Dट": "ï>", "ष्ट": "ï>",
        "ष्\u200Dठ": "ð>", "ष्ठ": "ð>",
        "ट्\u200Dट": "Å>", "ट्ट": "Å>",
        "ठ्\u200Dठ": "Ç>", "ठ्ठ": "Ç>",
        "ड्\u200Dड": "È>", "ड्ड": "È>",
        "स्\u200Dर": "ò", "स्र": "ò",
        "श्\u200Dल": "û", "श्ल": "û",
        "श्\u200Dच": "ü", "श्च": "ü",
        "श्\u200Dन": "ý", "श्न": "ý",
        "श्\u200Dव": "œ", "श्व": "œ",
        "ख्\u200Dर": "¼", "ख्र": "¼",
        "ह्\u200Dय": "ø", "ह्य": "ø",
        "ह्\u200Dम": "÷", "ह्म": "÷"
      };

      const U2S_HALF_CONJUNCTS = {
        "क्ष": "ú", "त्र": "Ì²", "त्त": "Î", "ज्ज": "‚", "न्न": "Þ",
        "ष्ट": "ï²", "ष्ठ": "ð²", "स्त्र": "ó", "त्र्य": "Í"
      };

      const C_DEV = "[\u0915-\u0939\u0958-\u095F\u0933]";
      const U2S_SYLLABLE_RE = new RegExp(
        `(\u0930\u094D)?((?:${C_DEV}\u093C?\u094D)*${C_DEV}\u093C?)([\u093E-\u094C\u0949\u0945])?([\u0902\u0903\u0901])?`,
        "g"
      );

      function encodeClusterParts(parts) {
        const clean = parts.map((p) => p.replace(/\u093C/g, ""));
        const joined = clean.join("\u094D");
        if (U2S_SPECIAL_CONJUNCTS[joined]) return U2S_SPECIAL_CONJUNCTS[joined];

        if (clean.length === 1) {
          return U2S_FULL_CONSONANTS[clean[0]] ?? clean[0];
        }

        if (clean.length === 3 && clean[0] === "स" && clean[1] === "त" && clean[2] === "र") return "ó";
        if (clean.length === 3 && clean[0] === "ष" && clean[1] === "ट" && clean[2] === "र") return "ï>´";
        if (clean.length === 3 && clean[0] === "त" && clean[1] === "र" && clean[2] === "य") return "Í";

        let out = "";
        let i = 0;
        while (i < clean.length) {
          const isLast = i === clean.length - 1;
          if (!isLast && i + 1 < clean.length) {
            const pair = clean[i] + "\u094D" + clean[i + 1];
            if (i + 1 === clean.length - 1 && U2S_SPECIAL_CONJUNCTS[pair]) {
              out += U2S_SPECIAL_CONJUNCTS[pair];
              break;
            }
            if (i + 1 < clean.length - 1 && U2S_HALF_CONJUNCTS[pair]) {
              out += U2S_HALF_CONJUNCTS[pair];
              i += 2;
              continue;
            }
          }

          const ch = clean[i];
          if (isLast) {
            out += U2S_FULL_CONSONANTS[ch] ?? ch;
          } else if (i === clean.length - 2 && clean[i + 1] === "र") {
            const base = U2S_FULL_CONSONANTS[ch] ?? ch;
            if (base.endsWith("$")) {
              out += base.slice(0, -1) + "«$";
            } else if (base.endsWith(">")) {
              out += base + "´";
            } else {
              out += base + "«";
            }
            break;
          } else {
            out += U2S_HALF_CONSONANTS[ch] ?? ((U2S_FULL_CONSONANTS[ch] ?? ch) + "²");
          }
          i++;
        }
        return out;
      }

      function normalizeSplitGlyphs(text) {
        let s = text;
        s = s.replace(/([H\\’º¸¹GF])([wyþÿ¥o|\}\]¡¢§¨°±«´‰²©ª]+)([$])/g, "$1$3$2");
        s = s.replace(/([SQRTNLïðÅÇÈ])([wyþÿ¥o|\}\]¡¢§¨°±«´‰²©ª]+)(>)/g, "$1$3$2");
        s = s.replace(/X²>/g, "द्");
        s = s.replace(/(ê)([§¨©ª]+)([$])/g, "$1$3$2");
        s = s.replace(/([QTSR])(?=[o|\}\]¡¢wþyÿ¥§¨©ª])/g, "$1>");
        s = s.replace(/N(?=[¥o|\}\]¡¢wþyÿ¥§¨©ªÞ])/g, "N>");
        return s;
      }

      function dtpAutoClean(s) {
        return s
          .replace(/\u00A0/g, " ")
          .replace(/[ \t]{2,}/g, " ")
          .replace(/([\u0915-\u0939\u0958-\u095F\u0933]) +([\u093E-\u094C\u0949\u0945\u0902\u0903\u0901])/g, "$1$2")
          .replace(/ +([,.;?!।॥ः])/g, "$1")
          .replace(/([\u0900-\u097F)"'’”\]])\s*:/g, "$1 :")
          .replace(/ {2,}:/g, " :")
          .replace(/([।॥'"!\)\.,\?\d\s])ः+/g, "$1")
          .replace(/^ः+(?=\S)/gm, "")
          .replace(/""/g, '"')
          .replace(/\(\s+/g, "(")
          .replace(/\s+\)/g, ")");
      }

      function shreeToUnicode(input, convertDigits = false) {
        if (!input) return "";
        let s = normalizeSplitGlyphs(input);
        s = s.replace(/B©/g, "ई").replace(/Bª/g, "ईं");
        s = s.replace(/[\{\[p]/g, "\uE001");
        s = s.replace(/q/g, "\uE002");
        s = s.replace(/©/g, "\uE003").replace(/ª/g, "ं\uE003");

        for (let i = 0; i < V3_S2U_RULES.length; i++) {
          const [src, dst] = V3_S2U_RULES[i];
          if (s.includes(src)) s = s.split(src).join(dst);
        }

        s = s.replace(/्ा/g, "").replace(/््/g, "्");
        const C = "[\u0915-\u0939\u0958-\u095F\u0933]";
        const reShortI = new RegExp(`([\uE001\uE002])((?:${C}\u093C?्)*${C}\u093C?)`, "g");
        s = s.replace(reShortI, (_, marker, cluster) => cluster + (marker === "\uE002" ? "िं" : "ि"));
        s = s.replace(/\uE001/g, "ि").replace(/\uE002/g, "िं");

        const reReph = new RegExp(`((?:${C}\u093C?\u094D)*${C}\u093C?[\u093C\u093E-\u094C\u0949\u0945\u0901\u0902\u0903]*)\uE003`, "g");
        s = s.replace(reReph, "र्$1");
        s = s.replace(/([\u0905-\u0914\u090B][\u0901\u0902\u0903]*)\uE003/g, "र्$1");
        s = s.replace(/\uE003/g, "र्");
        s = s.replace(/>/g, "");

        s = s
          .replace(/श्लल/g, "श्ल")
          .replace(/ाे/g, "ो").replace(/ाै/g, "ौ")
          .replace(/ोे+/g, "ो").replace(/ौै+/g, "ौ")
          .replace(/ेे+/g, "े").replace(/ुु+/g, "ु")
          .replace(/ूू+/g, "ू").replace(/ाा+/g, "ा").replace(/िि+/g, "ि")
          .replace(/ं+/g, "ं").replace(/ः+/g, "ः").replace(/ँ+/g, "ँ")
          .replace(/\u094Dः/g, "\u094D")
          .replace(/ऐे/g, "ऐ").replace(/ई([ेी])/g, "ई")
          .replace(/अा/g, "आ").replace(/अे/g, "ए").replace(/अै/g, "ऐ").replace(/अो/g, "ओ").replace(/अौ/g, "औ")
          .replace(/([\u093F-\u094C\u0949\u0945])\u0947+/g, "$1")
          .replace(/\u0902([\u093E-\u094C\u0949\u0945])/g, "$1\u0902");

        const dtpEl = typeof document !== "undefined" ? document.getElementById("dtp-cleaner-toggle") : null;
        if (!dtpEl || dtpEl.checked) s = dtpAutoClean(s);

        if (remotePatches.length) {
          for (let i = 0; i < remotePatches.length; i++) {
            const p = remotePatches[i];
            if (p && (p.wrong === "ः" || p.wrong === "…") && String(p.right || "").includes(":")) continue;
            if (p && p.wrong && s.includes(p.wrong)) s = s.split(p.wrong).join(p.right || "");
          }
        }
        if (convertDigits) {
          s = s.replace(/[0-9]/g, (d) => "०१२३४५६७८९"[Number(d)]);
        }
        return s;
      }

      function unicodeToShree(input, convertDigits = false) {
        if (!input) return "";
        let s = input.normalize("NFC").replace(/\u0930\u094D\u200D/g, "\u0931\u094D");

        s = s.replace(U2S_SYLLABLE_RE, (full, repha, cluster, matra, sign) => {
          let body = "";
          if (cluster === "र" && matra === "ु") {
            body = "é";
            matra = "";
          } else if (cluster === "र" && matra === "ू") {
            body = "ê";
            matra = "";
          } else if (cluster === "द" && matra === "ृ") {
            body = "Ñ";
            matra = "";
          } else if (cluster === "ह" && matra === "ृ") {
            body = "ö";
            matra = "";
          } else {
            const parts = cluster.split("\u094D");
            body = encodeClusterParts(parts);
          }

          let outMatra = matra ? (U2S_MATRAS[matra] ?? matra) : "";
          let outSign = sign ? (U2S_SIGNS[sign] ?? sign) : "";

          if (matra === "ी" && sign === "ं") {
            outMatra = "t";
            outSign = "";
          } else if (matra === "े" && sign === "ं") {
            outMatra = "|";
            outSign = "";
          } else if (matra === "ो" && sign === "ं") {
            outMatra = "m|";
            outSign = "";
          } else if (matra === "ै" && sign === "ं") {
            outMatra = "¢";
            outSign = "";
          } else if (matra === "ौ" && sign === "ं") {
            outMatra = "m¢";
            outSign = "";
          }

          if (matra === "ि") {
            return (sign === "ं" ? "q" : "{") + body + (repha ? "©" : "") + (sign && sign !== "ं" ? outSign : "");
          }
          if (repha) {
            if (matra === "ी" && sign === "ं") return body + "v";
            if (matra === "ी" && !sign) return body + "u";
            if (matra === "े" && sign === "ं") return body + "]";
            if (matra === "े" && !sign) return body + "}";
            if (matra === "ै" && sign === "ं") return body + "¤";
            if (matra === "ै" && !sign) return body + "£";
            if (matra === "ो" && sign === "ं") return body + "m]";
            if (matra === "ो" && !sign) return body + "m}";
            if (matra === "ौ" && sign === "ं") return body + "m¤";
            if (matra === "ौ" && !sign) return body + "m£";
          }
          return body + outMatra + (repha ? "©" : "") + outSign;
        });

        s = s.replace(/[\u0905\u0906\u0907\u0908\u0909\u090A\u090B\u090F\u0910\u0913\u0914\u0911\u0972\u090D]/g, (v) => U2S_VOWELS[v] ?? v);
        s = s.replace(/[\u0902\u0903\u0901\u094D\u0964\u0965\u093D\u0950]/g, (ch) => U2S_SIGNS[ch] ?? ch);

        if (convertDigits) {
          const dMap = { "०":"0","१":"1","२":"2","३":"3","४":"4","५":"5","६":"6","७":"7","८":"8","९":"9" };
          s = s.replace(/[\u0966-\u096F]/g, (d) => dMap[d]);
        }

        return s;
      }

      return { shreeToUnicode, unicodeToShree, setRemotePatches };
    })();
