// ==UserScript==
// @name         东财问答自动按时间排序
// @namespace    http://tampermonkey.net/
// @version      0.1
// @description  自动在东方财富问答搜索URL中添加sort=time参数
// @author       Gemini
// @match        https://so.eastmoney.com/qa/s*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
  "use strict";

  // 获取当前URL对象
  const url = new URL(window.location.href);

  // 检查是否已经包含 sort 参数
  // 如果没有 sort 参数，则添加 sort=time 并跳转
  if (!url.searchParams.has("sort")) {
    url.searchParams.set("sort", "time");

    // 使用 replace 替换当前历史记录，防止点击“后退”时陷入循环
    window.location.replace(url.toString());
  }
})();
