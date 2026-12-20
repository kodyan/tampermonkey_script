// ==UserScript==
// @name         Twitter
// @namespace    http://tampermonkey.net/
// @version      2026-12-20
// @updateURL    https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/x.user.js
// @downloadURL  https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/x.user.js
// @description  try to take over the world!
// @author       You
// @match        https://x.com/home
// @icon         https://www.google.com/s2/favicons?sz=64&domain=x.com
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
  "use strict";

  // 页面字号放大倍数（1 = X 默认大小，1.15 约等于大一号）
  const FONT_SCALE = 1.15;

  // X 改版后所有文字字号都会乘上 --x-font-scale，覆盖它即可整体放大字号
  function applyFontScale() {
    if (document.getElementById("x-font-scale-style")) {
      return;
    }
    const style = document.createElement("style");
    style.id = "x-font-scale-style";
    // 需要 !important，才能盖掉 X 写在 :root 上的默认值
    style.textContent = ":root { --x-font-scale: " + FONT_SCALE + " !important; }";
    (document.head || document.documentElement).appendChild(style);
  }

  applyFontScale();

  // 核心函数：填入内容并触发 React 响应
  function fillSearchBox(input) {
    // 获取原有的值
    const oldValue = input.value;
    if (oldValue !== null && oldValue !== "") {
      return;
    }

    const tag = "lang:zh ";

    // 在开头插入标签
    const newValue = tag;

    // 专家技巧：通过原生属性设置并手动触发输入事件，确保 React 捕获到更改
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    ).set;
    nativeInputValueSetter.call(input, newValue);

    // 触发 input 事件，让 X 的前端搜索逻辑意识到“值变了”
    const event = new Event("input", { bubbles: true });
    input.dispatchEvent(event);

    // 将光标移至末尾，方便继续输入搜索词
    input.setSelectionRange(newValue.length, newValue.length);
  }

  // 使用事件委托（Event Delegation），即使搜索框是动态生成的也能捕获
  document.addEventListener(
    "focusin",
    (e) => {
      const target = e.target;
      // 匹配你提供的 data-testid
      if (
        target &&
        target.getAttribute("data-testid") === "SearchBox_Search_Input"
      ) {
        fillSearchBox(target);
      }
    },
    true,
  );
})();
