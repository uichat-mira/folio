export type FolioShareData = { title: string; text?: string; url?: string };

/** A cancelled native sheet never changes the clipboard. */
export async function shareFolioPage({ title, text, url = window.location.href }: FolioShareData) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text: text || title, url });
      return "shared";
    } catch (error) {
      return error instanceof Error && error.name === "AbortError" ? "cancelled" : "failed";
    }
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
    } else {
      const previous = document.activeElement;
      const input = document.createElement("textarea");
      input.value = url;
      input.style.cssText = "position:fixed;opacity:0";
      document.body.append(input);
      try {
        input.select();
        if (!document.execCommand("copy")) return "failed";
      } finally {
        input.remove();
        if (previous && "focus" in previous && typeof previous.focus === "function") {
          previous.focus({ preventScroll: true });
        }
      }
    }
    return "copied";
  } catch {
    return "failed";
  }
}

export const shareLabels = { shared: "已分享", copied: "链接已复制", failed: "分享失败" };
