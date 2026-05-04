// ==UserScript==
// @name         Reportify - PDF 下载
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  拦截并下载 Reportify 页面上的 PDF 文件，绕过会员限制
// @author       Gemini
// @match        *://reportify.cn/transcripts/*
// @match        *://www.reportify.cn/transcripts/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
  "use strict";

  // 存储拦截到的 PDF 数据
  let pdfBlob = null;
  let pdfUrl = null;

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
        // 直接拦截到 PDF 二进制响应
        pdfUrl = url;
        const clone = response.clone();
        pdfBlob = await clone.blob();
        console.log("[Reportify PDF] fetch 拦截到 PDF:", pdfBlob.size, "bytes");
        notifyReady();
      } else if (ct.includes("application/json")) {
        // 从 JSON API 响应中查找 PDF URL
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
      console.log("[Reportify PDF] 捕获到 blob URL PDF:", obj.size, "bytes");
      notifyReady();
    }
    return url;
  };

  // ==============================
  // 策略4: 扫描页面数据源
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
  // 下载逻辑
  // ==============================
  async function downloadPdf() {
    scanPage();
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

    // 后备方案: canvas 导出
    await downloadFromCanvas(fileName);
  }

  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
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
    const title = document.title.replace(/\s*-\s*Reportify\s*$/i, "").trim();
    return (title || "reportify_document") + ".pdf";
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
    btn.title = "等待拦截 PDF 中...";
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

    // 延迟扫描页面数据
    setTimeout(scanPage, 2000);
    setTimeout(scanPage, 5000);
  }

  // 等待 DOM 就绪后添加按钮
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", addUI);
  } else {
    addUI();
  }
})();
