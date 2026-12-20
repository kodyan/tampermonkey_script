// ==UserScript==
// @name         豆包翻译文字马克笔荧光效果
// @namespace    http://tampermonkey.net/
// @version      0.1.0
// @updateURL    https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/doubao_tranlate.user.js
// @downloadURL  https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/doubao_tranlate.user.js
// @description  将翻译文字改为马克笔荧光笔划过效果，取消下划线
// @author       You
// @match        *://*/*
// @grant        GM_addStyle
// ==/UserScript==

(function () {
  "use strict";

  // === 马克笔颜色设置 ===
  // 使用 rgba 来设置颜色和透明度 (0.0 - 1.0)
  // 较低的透明度 (如 0.4 - 0.6) 能让马克笔效果更真实，且不遮挡文字。

  const highlighterColor = "rgba(245, 185, 65, 0.3)"; // 经典荧光黄
  // const highlighterColor = "rgba(105, 240, 174, 0.5)"; // 淡薄荷绿
  // const highlighterColor = "rgba(255, 128, 171, 0.5)"; // 玫瑰粉

  const css = `
        /* 目标：翻译内容的 span 标签 */
        .__Cici_translated_text_show_underline__ .__Cici__translate__ .__Cici_translate_translated_inject_node__ > span {

            /* 1. 核心：创建半透明实色背景，覆盖文字 */
            /* 我们不再使用复杂的渐变，而是使用简单的背景色 */
            background-image: linear-gradient(${highlighterColor}, ${highlighterColor}) !important;

            /* 2. 模拟笔触厚度 (高度) */
            /* 设置为文字高度的 50% 到 70% 看起来最像 */
            background-size: 100% 100% !important;

            /* 3. 精确对齐位置 (垂直居中偏下) */
            /* 0% 是最顶，100% 是最底。80% 左右通常穿过文字中间偏下 */
            background-position: 0 100% !important;

            /* 4. 防止背景重复 */
            background-repeat: no-repeat !important;

            /* 5. 清除原有的 padding 和下划线 */
            padding-bottom: 0px !important;
            border-radius: 2px !important; /* 边缘稍微圆润，像笔触末端 */

            /* 6. (可选) 增强马克笔质感 */
            /* 添加一个非常细微的倾斜，模拟手写笔触 */
            /* transform: skewX(-5deg); */
            /* display: inline-block; /* transform 需要 inline-block 才能生效 */
        }
    `;

  GM_addStyle(css);
})();
