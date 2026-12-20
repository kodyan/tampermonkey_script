// ==UserScript==
// @name         雪球
// @namespace    http://tampermonkey.net/
// @version      2026-01-05
// @updateURL    https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/xueqiu.user.js
// @downloadURL  https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/xueqiu.user.js
// @description  try to take over the world!
// @author       You
// @match        https://xueqiu.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=xueqiu.com
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  // 隐藏加群弹窗
  const css = `.modals.dimmer.js-shown { display: none !important; visibility: hidden !important; opacity: 0 !important; pointer-events: none !important; }`;

  if (typeof GM_addStyle !== "undefined") {
    GM_addStyle(css);
  } else {
    const style = document.createElement("style");
    style.innerHTML = css;
    document.head.appendChild(style);
  }
})();
