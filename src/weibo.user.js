// ==UserScript==
// @name         微博脚本
// @namespace    http://tampermonkey.net/
// @version      1.0.0
// @updateURL    https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/weibo.user.js
// @downloadURL  https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/weibo.user.js
// @description  示例脚本
// @match        *://weibo.com/*
// @grant        GM_addStyle
// ==/UserScript==

GM_addStyle(`
    /* 侧边栏 */
    #__sidebar {
        display: none;
    }
    /* 昵称 */
    .head_cut_2Zcft {
        font-size: 16px;
    }
    /* 字号 */
    [class^="_wbtext_"] {
        font-size: 18px
    }
    .text {
        font-size: 16px
    }
`);
