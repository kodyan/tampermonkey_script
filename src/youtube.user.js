// ==UserScript==
// @name         YouTube 转写文稿复制
// @namespace    http://tampermonkey.net/
// @version      6.0.0
// @updateURL    https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/youtube.user.js
// @downloadURL  https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/youtube.user.js
// @description  转写面板打开后，在面板顶部添加"复制转写"按钮（带时间戳）
// @author       You
// @match        https://www.youtube.com/watch*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=youtube.com
// @grant        GM_setClipboard
// @run-at       document-end
// ==/UserScript==

(function () {
    "use strict";

    var BTN_CLASS = "yt-ct-btn";

    // 转写面板：新版 PAmodern_transcript_view / engagement-panel-searchable-transcript，兜底旧版
    var PANEL_SELECTORS = [
        'ytd-engagement-panel-section-list-renderer[target-id="PAmodern_transcript_view"]',
        'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]',
        'ytd-engagement-panel-section-list-renderer[target-id*="transcript" i]',
        "ytd-transcript-search-panel-renderer",
    ];

    function isPanelVisible(panel) {
        var vis = panel.getAttribute("visibility");
        return !vis || vis === "ENGAGEMENT_PANEL_VISIBILITY_EXPANDED";
    }

    function findPanel() {
        for (var i = 0; i < PANEL_SELECTORS.length; i++) {
            var found = document.querySelectorAll(PANEL_SELECTORS[i]);
            for (var j = 0; j < found.length; j++) {
                if (isPanelVisible(found[j])) return found[j];
            }
        }
        return null;
    }

    // 取节点的纯文本；剔除沉浸式翻译等插件插入的译文节点，只保留原文
    function cleanText(el) {
        if (!el) return "";
        var clone = el.cloneNode(true);
        var injected = clone.querySelectorAll(
            ".immersive-translate-target-wrapper, .immersive-translate-target-inner, [data-immersive-translate-translation-element-mark]",
        );
        for (var i = 0; i < injected.length; i++) {
            injected[i].remove();
        }
        return (clone.textContent || "").replace(/\s+/g, " ").trim();
    }

    function getLines() {
        var panel = findPanel();
        var scope = panel || document;
        var lines = [];
        var i, seg, ts, text;

        // 新版转写：<transcript-segment-view-model>
        var newSegs = scope.querySelectorAll("transcript-segment-view-model");
        if (!newSegs.length) {
            newSegs = document.querySelectorAll("transcript-segment-view-model");
        }
        if (newSegs.length) {
            for (i = 0; i < newSegs.length; i++) {
                seg = newSegs[i];
                var tsEl =
                    seg.querySelector(".ytwTranscriptSegmentViewModelTimestamp") ||
                    seg.querySelector('[class*="SegmentViewModelTimestamp"]:not([class*="A11y"])');
                var textEl =
                    seg.querySelector(".segment-text") ||
                    seg.querySelector('span[role="text"]');
                ts = tsEl ? tsEl.textContent.trim() : "";
                text = textEl ? cleanText(textEl) : "";
                if (text) {
                    lines.push(ts ? ts + " " + text : text);
                }
            }
            if (lines.length) return lines;
        }

        // 旧版转写：<ytd-transcript-segment-renderer>
        var oldSegs = scope.querySelectorAll("ytd-transcript-segment-renderer");
        if (!oldSegs.length) {
            oldSegs = document.querySelectorAll("ytd-transcript-segment-renderer");
        }
        for (i = 0; i < oldSegs.length; i++) {
            seg = oldSegs[i];
            ts = seg.querySelector(".segment-timestamp");
            text = seg.querySelector(".segment-text");
            var tsText = ts ? ts.textContent.trim() : "";
            var body = text ? cleanText(text) : cleanText(seg);
            if (body) {
                lines.push(tsText ? tsText + " " + body : body);
            }
        }
        return lines;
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

    // 根据面板标题文字亮度判断深浅主题（YouTube 的 CSS 变量在面板上取不到）
    function isDarkPanel(panel) {
        var probe = panel.querySelector("h2#title") || panel.querySelector("#title-text");
        var color = probe ? getComputedStyle(probe).color : "";
        var m = color.match(/\d+/g);
        if (m && m.length >= 3) {
            var lum = 0.299 * +m[0] + 0.587 * +m[1] + 0.114 * +m[2];
            return lum > 128;
        }
        return document.documentElement.hasAttribute("dark");
    }

    function makeBtn(panel) {
        var dark = isDarkPanel(panel);
        var bg = dark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.05)";
        var fg = dark ? "#f1f1f1" : "#0f0f0f";
        var hoverBg = dark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.1)";

        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = BTN_CLASS;
        btn.title = "复制转写文稿（带时间戳）到剪贴板";
        // 不用 innerHTML：YouTube 页面启用了 Trusted Types，会拒绝字符串赋值
        var SVG_NS = "http://www.w3.org/2000/svg";
        var svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("width", "16");
        svg.setAttribute("height", "16");
        svg.setAttribute("style", "margin-right:4px;vertical-align:-3px;fill:currentColor");
        var path = document.createElementNS(SVG_NS, "path");
        path.setAttribute(
            "d",
            "M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z",
        );
        svg.appendChild(path);
        btn.appendChild(svg);
        btn.appendChild(document.createTextNode("复制转写"));
        btn.style.cssText = [
            "display:inline-flex",
            "align-items:center",
            "justify-content:center",
            "flex:0 0 auto",
            "height:32px",
            "padding:0 12px",
            "margin:0 2px",
            "border:none",
            "border-radius:16px",
            "font-size:13px",
            "font-weight:500",
            "line-height:1",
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
            var lines = getLines();
            if (!lines.length) {
                showToast("❌ 未找到转写内容，请先展开转写面板", true);
                return;
            }
            var text = lines.join("\n");
            GM_setClipboard(text, "text");
            showToast("✅ 已复制 " + lines.length + " 行（含时间戳）");
        });
        return btn;
    }

    function addBtnTo(panel) {
        if (panel.querySelector("." + BTN_CLASS)) return;

        var btn = makeBtn(panel);

        // 新版：标题栏 ytd-engagement-panel-title-header-renderer，优先放进 #action-buttons
        var titleHeader = panel.querySelector("ytd-engagement-panel-title-header-renderer");
        if (titleHeader) {
            var actions = titleHeader.querySelector("#action-buttons");
            if (actions) {
                actions.appendChild(btn);
                return;
            }
            var row = titleHeader.querySelector("#header");
            if (row) {
                var closeBtn = row.querySelector("#visibility-button");
                row.insertBefore(btn, closeBtn || null);
                return;
            }
        }

        // 旧版：ytd-transcript-search-panel-renderer 的 #header
        var header = panel.querySelector("#header");
        if (header) {
            header.appendChild(btn);
        }
    }

    function tryInject() {
        var panel = findPanel();
        if (!panel) return false;
        addBtnTo(panel);
        return true;
    }

    var pending = false;
    function scheduleInject() {
        if (pending) return;
        pending = true;
        setTimeout(function () {
            pending = false;
            tryInject();
        }, 150);
    }

    var obs = new MutationObserver(scheduleInject);

    function start() {
        if (document.body) {
            obs.observe(document.body, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ["visibility", "target-id"],
            });
            setTimeout(tryInject, 1000);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start);
    } else {
        start();
    }

    document.addEventListener("yt-navigate-finish", function () {
        setTimeout(tryInject, 1000);
    });
})();