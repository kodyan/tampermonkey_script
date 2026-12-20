// ==UserScript==
// @name         Reportify - PDF 下载
// @namespace    http://tampermonkey.net/
// @version      2.0.0
// @updateURL    https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/reportify.user.js
// @downloadURL  https://raw.githubusercontent.com/kodyan/tampermonkey_script/master/src/reportify.user.js
// @description  下载 Reportify 页面内容为 PDF，支持纪要(HTML)和研报(PDF)页面
// @author       Gemini
// @match        *://reportify.cn/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
  "use strict";

  // 存储拦截到的 PDF 数据
  let pdfBlob = null;
  let pdfUrl = null;
  let htmlContentReady = false;

  // ==============================
  // 策略1: 拦截 fetch 请求
  // ==============================
  const _fetch = window.fetch;
  window.fetch = async function (...args) {
    const response = await _fetch.apply(this, args);
    try {
      const url = typeof args[0] === "string" ? args[0] : args[0]?.url || "";
      const ct = response.headers.get("content-type") || "";

      if (ct.includes("application/pdf") || /\.pdf(\?|$)/i.test(url)) {
        pdfUrl = url;
        const clone = response.clone();
        pdfBlob = await clone.blob();
        console.log(
          "[Reportify PDF] fetch 拦截到 PDF:",
          pdfBlob.size,
          "bytes",
        );
        notifyReady();
      } else if (ct.includes("application/json")) {
        const clone = response.clone();
        const text = await clone.text();
        const m = text.match(/"(https?:[^"]+\.pdf[^"]*)"/);
        if (m) {
          pdfUrl = m[1].replace(/\\\//g, "/");
          console.log("[Reportify PDF] API 响应中发现 PDF URL:", pdfUrl);
          notifyReady();
        }
      }
    } catch (_) {
      // 忽略解析错误
    }
    return response;
  };

  // ==============================
  // 策略2: 拦截 XMLHttpRequest
  // ==============================
  const _xhrOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this._rpUrl = url;
    return _xhrOpen.call(this, method, url, ...rest);
  };

  const _xhrSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener("load", function () {
      try {
        const url = this._rpUrl || "";
        const ct = this.getResponseHeader("content-type") || "";
        if (ct.includes("application/pdf") || /\.pdf(\?|$)/i.test(url)) {
          pdfUrl = url;
          pdfBlob = new Blob([this.response], { type: "application/pdf" });
          console.log("[Reportify PDF] XHR 拦截到 PDF");
          notifyReady();
        } else if (ct.includes("application/json") && this.responseText) {
          const m = this.responseText.match(/"(https?:[^"]+\.pdf[^"]*)"/);
          if (m) {
            pdfUrl = m[1].replace(/\\\//g, "/");
            console.log("[Reportify PDF] XHR API 中发现 PDF URL:", pdfUrl);
            notifyReady();
          }
        }
      } catch (_) {}
    });
    return _xhrSend.apply(this, args);
  };

  // ==============================
  // 策略3: 拦截 URL.createObjectURL
  // ==============================
  const _createObjectURL = URL.createObjectURL;
  URL.createObjectURL = function (obj) {
    const url = _createObjectURL.call(this, obj);
    if (obj instanceof Blob && obj.type === "application/pdf") {
      pdfBlob = obj;
      pdfUrl = url;
      console.log(
        "[Reportify PDF] 捕获到 blob URL PDF:",
        obj.size,
        "bytes",
      );
      notifyReady();
    }
    return url;
  };

  // ==============================
  // 策略4: 扫描页面数据源 (PDF URL)
  // ==============================
  function scanPage() {
    if (pdfBlob) return true;

    // 扫描 __NEXT_DATA__
    if (window.__NEXT_DATA__) {
      const s = JSON.stringify(window.__NEXT_DATA__);
      const m = s.match(/"(https?:[^"]+\.pdf[^"]*)"/);
      if (m) {
        pdfUrl = m[1].replace(/\\\//g, "/");
        console.log("[Reportify PDF] __NEXT_DATA__ 中发现 PDF URL:", pdfUrl);
        notifyReady();
        return true;
      }
    }

    // 扫描 performance entries
    const entries = performance.getEntriesByType("resource");
    for (const e of entries) {
      if (/\.pdf(\?|$)/i.test(e.name)) {
        pdfUrl = e.name;
        console.log(
          "[Reportify PDF] performance entry 中发现 PDF URL:",
          pdfUrl,
        );
        notifyReady();
        return true;
      }
    }

    return !!pdfUrl;
  }

  // ==============================
  // 策略5: 扫描页面 HTML 内容 (纪要/研报等)
  // ==============================
  function findContentContainer() {
    // 优先寻找 reportify 特有的内容容器
    const selectors = [
      ".ReportDetail_htmlContainer__Ftk5D .markdown-body",
      ".ReportDetail_htmlContainer__Ftk5D",
      ".markdown-body",
      "#react-pdf",
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.textContent.trim().length > 100) {
        return el;
      }
    }
    return null;
  }

  function scanHtmlContent() {
    if (htmlContentReady) return true;
    const container = findContentContainer();
    if (container) {
      htmlContentReady = true;
      console.log(
        "[Reportify PDF] 检测到 HTML 内容，长度:",
        container.textContent.length,
      );
      notifyReady();
      return true;
    }
    return false;
  }

  // ==============================
  // 下载逻辑
  // ==============================
  async function downloadPdf() {
    scanPage();
    scanHtmlContent();
    const fileName = getFileName();

    // 优先使用已拦截的 blob
    if (pdfBlob) {
      saveBlob(pdfBlob, fileName);
      return;
    }

    // 使用拦截到的 URL 重新获取
    if (pdfUrl) {
      try {
        const btn = document.getElementById("rp-pdf-dl");
        if (btn) btn.textContent = "⏳ 下载中...";
        const resp = await _fetch(pdfUrl);
        const blob = await resp.blob();
        saveBlob(blob, fileName);
      } catch (e) {
        console.warn("[Reportify PDF] fetch 下载失败, 尝试新标签页打开:", e);
        window.open(pdfUrl, "_blank");
      }
      return;
    }

    // HTML 内容 → PDF（适用于纪要等 HTML 渲染页面）
    if (htmlContentReady) {
      await downloadFromHtml(fileName);
      return;
    }

    // 后备方案: canvas 导出
    const pdfEl = document.getElementById("react-pdf");
    if (pdfEl) {
      await downloadFromCanvas(fileName);
      return;
    }

    alert("未找到可下载的 PDF 内容。\n请等待页面完全加载后再试。");
  }

  function saveBlob(blob, name) {
    const url = _createObjectURL.call(URL, blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);

    const btn = document.getElementById("rp-pdf-dl");
    if (btn) btn.textContent = "✅ 已下载";
    setTimeout(() => {
      if (btn) btn.textContent = "⬇ PDF";
    }, 3000);
  }

  function getFileName() {
    // 从页面标题中提取，去掉 " - Reportify" 后缀
    const title = document.title.replace(/\s*-\s*Reportify\s*$/i, "").trim();
    return (title || "reportify_document") + ".pdf";
  }

  // ==============================
  // HTML 内容 → PDF 导出
  // ==============================
  async function downloadFromHtml(fileName) {
    const container = findContentContainer();
    if (!container) {
      alert("未找到可导出的内容");
      return;
    }

    const btn = document.getElementById("rp-pdf-dl");
    if (btn) btn.textContent = "⏳ 生成中...";

    try {
      // 加载 html2pdf.js（包含 html2canvas + jsPDF）
      await loadScript(
        "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.2/html2pdf.bundle.min.js",
      );

      // 获取页面标题信息
      const titleEl = document.querySelector(
        ".ReportDetail_reportTitle__fzolP",
      );
      const descEl = document.querySelector(".ReportDetail_reportDesc__a73yM");

      // 创建一个用于导出的干净容器
      const exportDiv = document.createElement("div");
      exportDiv.style.cssText =
        "position:absolute;left:-9999px;top:0;width:800px;background:#fff;padding:40px;font-family:'PingFang SC','Hiragino Sans GB','Microsoft YaHei','WenQuanYi Micro Hei',sans-serif;";

      // 添加标题
      if (titleEl) {
        const h1 = document.createElement("h1");
        h1.textContent = titleEl.textContent.trim();
        h1.style.cssText =
          "font-size:20px;line-height:1.4;margin-bottom:8px;color:#1a1a1a;font-weight:600;";
        exportDiv.appendChild(h1);
      }

      // 添加描述信息（日期等）
      if (descEl) {
        const desc = document.createElement("p");
        desc.textContent = descEl.textContent.trim();
        desc.style.cssText =
          "font-size:13px;color:#888;margin-bottom:24px;padding-bottom:16px;border-bottom:1px solid #eee;";
        exportDiv.appendChild(desc);
      }

      // 克隆正文内容
      const contentClone = container.cloneNode(true);
      // 清理克隆内容中的无关元素
      contentClone
        .querySelectorAll("button, .icon, script, style, iframe")
        .forEach((el) => el.remove());
      // 确保基础排版样式
      contentClone.style.cssText =
        "font-size:14px;line-height:1.8;color:#333;";
      contentClone.querySelectorAll("p").forEach((p) => {
        p.style.marginBottom = "8px";
      });
      contentClone.querySelectorAll("strong, b").forEach((b) => {
        b.style.color = "#1a1a1a";
      });
      contentClone.querySelectorAll("h1,h2,h3,h4,h5,h6").forEach((h) => {
        h.style.cssText =
          "margin-top:16px;margin-bottom:8px;color:#1a1a1a;font-weight:600;";
      });

      exportDiv.appendChild(contentClone);
      document.body.appendChild(exportDiv);

      // 使用 html2pdf.js 导出
      const opt = {
        margin: [15, 15, 15, 15],
        filename: fileName,
        image: { type: "jpeg", quality: 0.95 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          letterRendering: true,
          logging: false,
        },
        jsPDF: {
          unit: "mm",
          format: "a4",
          orientation: "portrait",
        },
        pagebreak: { mode: ["avoid-all", "css", "legacy"] },
      };

      await html2pdf().set(opt).from(exportDiv).save();

      // 清理
      document.body.removeChild(exportDiv);

      if (btn) btn.textContent = "✅ 已下载";
      setTimeout(() => {
        if (btn) btn.textContent = "⬇ PDF";
      }, 3000);
    } catch (e) {
      console.error("[Reportify PDF] HTML 转 PDF 失败:", e);
      if (btn) btn.textContent = "⬇ PDF";
      // 降级方案：使用打印功能
      if (
        confirm(
          '自动生成 PDF 失败，是否使用浏览器打印功能？\n请在打印对话框中选择"另存为 PDF"',
        )
      ) {
        printContent();
      }
    }
  }

  // ==============================
  // 打印降级方案
  // ==============================
  function printContent() {
    const style = document.createElement("style");
    style.id = "rp-print-style";
    style.textContent = `
      @media print {
        body * { visibility: hidden !important; }
        .ReportDetail_htmlContainer__Ftk5D,
        .ReportDetail_htmlContainer__Ftk5D *,
        .ReportDetail_reportTitle__fzolP,
        .ReportDetail_reportTitle__fzolP *,
        .ReportDetail_reportDesc__a73yM,
        .ReportDetail_reportDesc__a73yM * {
          visibility: visible !important;
        }
        .ReportDetail_htmlContainer__Ftk5D {
          position: absolute !important;
          left: 0 !important;
          top: 60px !important;
          width: 100% !important;
        }
        .ReportDetail_reportTitle__fzolP {
          position: absolute !important;
          left: 0 !important;
          top: 0 !important;
          font-size: 18px !important;
        }
        #rp-pdf-dl, .ReportDetail_iconContainer__pyqng { display: none !important; }
      }
    `;
    document.head.appendChild(style);
    window.print();
    setTimeout(() => {
      const s = document.getElementById("rp-print-style");
      if (s) s.remove();
    }, 1000);
  }

  // ==============================
  // 后备方案: Canvas → PDF
  // ==============================
  async function downloadFromCanvas(fileName) {
    const pdfEl = document.getElementById("react-pdf");
    if (!pdfEl) {
      alert("未找到 PDF 内容，也未拦截到 PDF 下载地址");
      return;
    }

    const canvases = pdfEl.querySelectorAll("canvas");
    if (canvases.length === 0) {
      alert("未找到可导出的 PDF 页面 (canvas)");
      return;
    }

    // 动态加载 jsPDF
    await loadScript(
      "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",
    );

    const { jsPDF } = window.jspdf;
    let doc = null;

    canvases.forEach((canvas, i) => {
      const imgData = canvas.toDataURL("image/png");
      const w = canvas.width;
      const h = canvas.height;
      if (i === 0) {
        doc = new jsPDF({
          orientation: w > h ? "l" : "p",
          unit: "px",
          format: [w, h],
        });
      } else {
        doc.addPage([w, h], w > h ? "l" : "p");
      }
      doc.addImage(imgData, "PNG", 0, 0, w, h);
    });

    if (doc) {
      doc.save(fileName.replace(/\.pdf$/, "") + "_canvas.pdf");
    }
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  // ==============================
  // UI: 浮动下载按钮
  // ==============================
  function notifyReady() {
    const btn = document.getElementById("rp-pdf-dl");
    if (btn) {
      btn.style.background =
        "linear-gradient(135deg, #667eea 0%, #764ba2 100%)";
      btn.title = "PDF 已就绪，点击下载";
    }
  }

  function addUI() {
    if (document.getElementById("rp-pdf-dl")) return;

    const btn = document.createElement("button");
    btn.id = "rp-pdf-dl";
    btn.textContent = "⬇ PDF";
    btn.title = "等待检测页面内容中...";
    Object.assign(btn.style, {
      position: "fixed",
      bottom: "80px",
      left: "80px",
      zIndex: "99999",
      padding: "10px 18px",
      border: "none",
      borderRadius: "8px",
      background: "#6c757d",
      color: "#fff",
      fontSize: "14px",
      fontWeight: "bold",
      cursor: "pointer",
      boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
      transition: "all 0.3s ease",
      fontFamily: "system-ui, sans-serif",
    });

    btn.addEventListener("mouseenter", () => {
      btn.style.transform = "scale(1.08)";
      btn.style.boxShadow = "0 6px 20px rgba(0,0,0,0.4)";
    });
    btn.addEventListener("mouseleave", () => {
      btn.style.transform = "scale(1)";
      btn.style.boxShadow = "0 4px 12px rgba(0,0,0,0.3)";
    });

    btn.addEventListener("click", downloadPdf);
    document.body.appendChild(btn);

    // 延迟扫描：PDF URL 和 HTML 内容都扫描
    const scanAll = () => {
      scanPage();
      scanHtmlContent();
    };
    setTimeout(scanAll, 1500);
    setTimeout(scanAll, 3000);
    setTimeout(scanAll, 6000);

    // 使用 MutationObserver 监听内容加载
    const observer = new MutationObserver(() => {
      if (!htmlContentReady) {
        scanHtmlContent();
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
    // 30秒后停止监听，避免性能消耗
    setTimeout(() => observer.disconnect(), 30000);
  }

  // 等待 DOM 就绪后添加按钮
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", addUI);
  } else {
    addUI();
  }
})();
