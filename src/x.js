// ==UserScript==
// @name         Twitter
// @namespace    http://tampermonkey.net/
// @version      2025-03-16
// @description  try to take over the world!
// @author       You
// @match        https://x.com/home
// @icon         https://www.google.com/s2/favicons?sz=64&domain=x.com
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  // 核心函数：填入内容并触发 React 响应
  function fillSearchBox(input) {
    const tag = "lang:zh ";
    // 如果已经包含该标签，则不再重复添加
    if (input.value.includes(tag.trim())) return;

    // 获取原有的值
    const oldValue = input.value;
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
