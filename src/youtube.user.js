// ==UserScript==
// @name         YouTube 转写文稿复制
// @namespace    http://tampermonkey.net/
// @version      5.2.0
// @updateURL    https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/youtube.user.js
// @downloadURL  https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/youtube.user.js
// @description  转写面板打开后，在面板头部添加"📋 复制转写"按钮（带时间戳）
// @author       You
// @match        https://www.youtube.com/watch*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=youtube.com
// @grant        GM_setClipboard
// @run-at       document-end
// ==/UserScript==

(function () {
    "use strict";

    var BTN_CLASS = "yt-ct-btn";

    function getTextFromDOM() {
        var segs = document.querySelectorAll("ytd-transcript-segment-renderer");
        var lines = [];
        for (var i = 0; i < segs.length; i++) {
            // 提取完整文本内容（含时间戳）
            var raw = segs[i].textContent.trim();
            if (raw) {
                // 去除多余空白
                raw = raw.replace(/\s+/g, " ");
                lines.push(raw);
            }
        }
        return lines.length ? lines.join("\n") : null;
    }

    function showToast(msg, isErr) {
        var old = document.getElementById("yt-ct-toast");
        if (old) old.remove();
        var el = document.createElement("div");
        el.id = "yt-ct-toast";
        el.textContent = msg;
        var dark = document.documentElement.hasAttribute("dark");
        el.style.cssText = [
            "position:fixed",
            "bottom:24px",
            "left:50%",
            "transform:translateX(-50%)",
            "background:" + (isErr ? "#c00" : dark ? "#272727" : "#0f0f0f"),
            "color:" + (dark ? "#f1f1f1" : "#fff"),
            "padding:10px 24px",
            "border-radius:8px",
            "font-size:14px",
            'font-family:"YouTube Sans",Roboto,Arial,sans-serif',
            "z-index:99999",
            "box-shadow:0 4px 12px rgba(0,0,0,.3)",
            "transition:opacity .3s",
            "pointer-events:none",
        ].join(";");
        document.body.appendChild(el);
        setTimeout(function () {
            el.style.opacity = "0";
            setTimeout(function () {
                el.remove();
            }, 300);
        }, 2500);
    }

    function addBtnTo(container) {
        if (container.querySelector("." + BTN_CLASS)) return;
        var dark = document.documentElement.hasAttribute("dark");
        var bg = dark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.05)";
        var fg = dark ? "#f1f1f1" : "#0f0f0f";
        var hoverBg = dark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.1)";

        var btn = document.createElement("button");
        btn.className = BTN_CLASS;
        btn.textContent = "📋 复制转写";
        btn.title = "复制转写文稿（带时间戳）到剪贴板";
        btn.style.cssText = [
            "display:inline-flex",
            "align-items:center",
            "justify-content:center",
            "height:36px",
            "padding:0 16px",
            "border:none",
            "border-radius:18px",
            "font-size:14px",
            "font-weight:500",
            "cursor:pointer",
            'font-family:"YouTube Sans",Roboto,Arial,sans-serif',
            "background:" + bg,
            "color:" + fg,
            "white-space:nowrap",
            "transition:background .2s",
        ].join(";");
        btn.addEventListener("mouseenter", function () {
            btn.style.background = hoverBg;
        });
        btn.addEventListener("mouseleave", function () {
            btn.style.background = bg;
        });
        btn.addEventListener("click", function (e) {
            e.stopPropagation();
            var text = getTextFromDOM();
            if (!text) {
                showToast("❌ 未找到转写内容，请先展开转写面板", true);
                return;
            }
            GM_setClipboard(text, "text");
            showToast(
                "✅ 已复制 " + text.split("\n").length + " 行（含时间戳）",
            );
        });
        container.appendChild(btn);
    }

    function tryInject() {
        var panel = document.querySelector(
            "ytd-transcript-search-panel-renderer",
        );
        if (!panel) return false;
        var header = panel.querySelector("#header");
        if (!header) return false;
        addBtnTo(header);
        return true;
    }

    var obs = new MutationObserver(function () {
        tryInject();
    });

    function start() {
        if (document.body) {
            obs.observe(document.body, { childList: true, subtree: true });
            setTimeout(tryInject, 1500);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start);
    } else {
        start();
    }

    document.addEventListener("yt-navigate-finish", function () {
        setTimeout(tryInject, 1500);
    });
})();
