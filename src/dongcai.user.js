// ==UserScript==
// @name         东财问答优化
// @namespace    http://tampermonkey.net/
// @version      0.2.0
// @updateURL    https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/dongcai.user.js
// @downloadURL  https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/dongcai.user.js
// @description  自动按时间排序 + 过滤本公司回答，只看其他公司的回答
// @author       Gemini
// @match        https://so.eastmoney.com/qa/s*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
  "use strict";

  // === 功能1: 自动按时间排序 ===
  const url = new URL(window.location.href);
  if (!url.searchParams.has("sort")) {
    url.searchParams.set("sort", "time");
    window.location.replace(url.toString());
    return; // 跳转后不再执行后续逻辑
  }

  // === 功能2: 过滤本公司回答 ===
  // 隐藏 searchKeyWord 与 avatar_name 链接文案相同的条目
  function filterSelfCompanyItems(root) {
    const items = root.querySelectorAll(".qa_list_item");
    items.forEach((item) => {
      // 从 tracker-extinfo 中提取 searchKeyWord
      const trackerEl = item.querySelector("[tracker-extinfo]");
      if (!trackerEl) return;

      const extinfo = trackerEl.getAttribute("tracker-extinfo");
      // 格式: {'LocModuleKey': '问董秘','searchKeyWord': '兴发集团'}
      const match = extinfo.match(/searchKeyWord['"]\s*:\s*['"]([^'"]+)['"]/);
      if (!match) return;
      const searchKeyWord = match[1];

      // 获取 avatar_name 中的公司名称
      const avatarNameLink = item.querySelector(".avatar_name a");
      if (!avatarNameLink) return;
      const avatarName = avatarNameLink.textContent.trim();

      // 如果回答公司就是被搜索的公司，隐藏该条目
      if (avatarName === searchKeyWord) {
        item.style.display = "none";
      }
    });
  }

  // DOM 加载完成后执行过滤
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () =>
      filterSelfCompanyItems(document)
    );
  } else {
    filterSelfCompanyItems(document);
  }

  // 监听动态加载的内容（翻页/无限滚动等场景）
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          if (node.classList?.contains("qa_list_item")) {
            filterSelfCompanyItems(node.parentElement);
          } else if (node.querySelector?.(".qa_list_item")) {
            filterSelfCompanyItems(node);
          }
        }
      }
    }
  });

  // 等 body 存在后再开始观察
  function startObserver() {
    observer.observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) {
    startObserver();
  } else {
    document.addEventListener("DOMContentLoaded", startObserver);
  }
})();
