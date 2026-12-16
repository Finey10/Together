export function ChatText({ text }: { text: string }) {
  // React escapes every fragment. Only validated web URLs become anchors.
  return <>{text.split(/(\bhttps?:\/\/[^\s<>"']+)/gi).map((part, i) => {
    if (i % 2 === 0) return part;
    const link = part.replace(/[.,!?;:)\]}]+$/, "");
    try {
      const url = new URL(link);
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return part;
      return <span key={i}>
        <a href={url.href} target="_blank" rel="noopener noreferrer"
          className="font-semibold underline underline-offset-2">{link}</a>
        {part.slice(link.length)}
      </span>;
    } catch {
      return part;
    }
  })}</>;
}
