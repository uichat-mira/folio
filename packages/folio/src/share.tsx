import { shareFolioPage, shareLabels } from "./ui/share/share-page";
import { useState } from "react";

export type FolioShareButtonProps = {
  title: string;
  text?: string;
  className?: string;
  compact?: boolean;
};

export function FolioShareButton({
  title,
  text,
  className = "folio-share-button",
  compact = false,
}: FolioShareButtonProps) {
  const [label, setLabel] = useState("分享");

  async function share() {
    const result = await shareFolioPage({ title, text });
    if (result === "cancelled") return;
    setLabel(shareLabels[result]);
    window.setTimeout(() => setLabel("分享"), 1800);
  }

  return (
    <button
      type="button"
      className={className}
      onClick={() => void share()}
      aria-label={label}
      title={label}
    >
      {compact ? (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="18" cy="5" r="2.5" />
          <circle cx="6" cy="12" r="2.5" />
          <circle cx="18" cy="19" r="2.5" />
          <path d="m8.2 10.8 7.5-4.3M8.2 13.2l7.5 4.3" />
        </svg>
      ) : label}
    </button>
  );
}
