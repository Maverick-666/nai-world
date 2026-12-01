/**
 * 弱网自适应图片加载器（支持高优先级背景标记 + 自动 3 次退避重试）
 * 解决国内安卓/微信/抖音内置浏览器访问海外边缘节点偶发丢包导致背景不显示的问题
 */
export function loadImageWithRetry(img, src, options = {}) {
  const { priority = "auto", maxRetries = 3, onLoad = null } = options;
  let attempts = 0;

  try {
    img.decoding = "async";
    if ("fetchPriority" in img) {
      img.fetchPriority = priority;
    }
  } catch {
    // 兼容旧版移动端 WebView
  }

  img.onload = () => {
    if (onLoad) onLoad(img);
  };

  img.onerror = () => {
    if (attempts >= maxRetries) return;
    attempts += 1;
    const delay = 550 * Math.pow(2, attempts - 1); // 550ms -> 1100ms -> 2200ms
    setTimeout(() => {
      const sep = src.includes("?") ? "&" : "?";
      img.src = `${src}${sep}retry=${attempts}`;
    }, delay);
  };

  img.src = src;
  return img;
}
