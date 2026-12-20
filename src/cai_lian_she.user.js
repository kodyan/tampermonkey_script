// ==UserScript==
// @name         财联社 - 关闭通知开关
// @namespace    http://tampermonkey.net/
// @version      1.0.0
// @updateURL    https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/cai_lian_she.user.js
// @downloadURL  https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/cai_lian_she.user.js
// @description  打开或刷新页面时自动关闭桌面通知、声音提醒、语音电报
// @author       Gemini
// @match        *://www.cls.cn/telegraph*
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  /**
   * 关闭所有处于开启状态的通知开关
   * 选择器：.telegraph-top-switch-open 表示开关处于开启状态
   * 点击即可切换为关闭状态（.telegraph-top-switch-close）
   */
  function turnOffSwitches() {
    const openSwitches = document.querySelectorAll(
      ".telegraph-top-switch.telegraph-top-switch-open",
    );
    openSwitches.forEach((sw) => sw.click());
    return openSwitches.length;
  }

  /**
   * 使用 MutationObserver 等待开关元素渲染完成后执行关闭操作
   * 页面是 Next.js SPA，DOM 可能延迟渲染
   */
  function waitAndTurnOff() {
    // 先尝试直接关闭
    if (turnOffSwitches() > 0) return;

    const observer = new MutationObserver(() => {
      if (turnOffSwitches() > 0) {
        observer.disconnect();
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    // 超时保护：10 秒后停止观察
    setTimeout(() => observer.disconnect(), 10000);
  }

  // 页面加载完成后执行
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", waitAndTurnOff);
  } else {
    waitAndTurnOff();
  }
})();
