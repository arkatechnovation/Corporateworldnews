import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, Sparkles } from "lucide-react";
import type { ArticleContentDoc, PublicArticle, TiptapMark, TiptapNode } from "@/lib/types";

function linkifyPlainText(text: string, key: string): ReactNode {
  const parts = text.split(/(https?:\/\/[^\s)<>]+)/g);
  if (parts.length === 1) return text;
  return parts.map((part, idx) =>
    /^https?:\/\//i.test(part) ? (
      <a
        key={`${key}-u-${idx}`}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="article-inline-link"
      >
        {part}
      </a>
    ) : (
      part
    )
  );
}

function renderTextWithMarks(text: string, marks: TiptapMark[] | undefined, key: string): ReactNode {
  const hasLinkMark = marks?.some((m) => m.type === "link");
  let content: ReactNode = hasLinkMark ? text : linkifyPlainText(text, key);
  if (!marks || !marks.length) return content;
  for (let i = 0; i < marks.length; i += 1) {
    const m = marks[i];
    if (m.type === "bold") content = <strong key={`${key}-b-${i}`}>{content}</strong>;
    else if (m.type === "italic") content = <em key={`${key}-i-${i}`}>{content}</em>;
    else if (m.type === "strike") content = <s key={`${key}-s-${i}`}>{content}</s>;
    else if (m.type === "code") content = <code key={`${key}-c-${i}`}>{content}</code>;
    else if (m.type === "link" && typeof m.attrs?.href === "string") {
      const href = m.attrs.href;
      const isExternal = href.startsWith("http");
      content = isExternal ? (
        <a key={`${key}-l-${i}`} href={href} target="_blank" rel="noreferrer" className="article-inline-link">
          {content}
        </a>
      ) : (
        <Link key={`${key}-l-${i}`} href={href} className="article-inline-link">
          {content}
        </Link>
      );
    }
  }
  return content;
}

function renderInlineNodes(nodes: TiptapNode[] | undefined, prefix: string): ReactNode[] {
  if (!nodes) return [];
  return nodes.map((node, idx) => {
    const key = `${prefix}-${idx}`;
    if (node.type === "text") {
      return <span key={key}>{renderTextWithMarks(node.text ?? "", node.marks, key)}</span>;
    }
    if (node.type === "hardBreak") return <br key={key} />;
    return null;
  });
}

function renderBlock(node: TiptapNode, idx: number): ReactNode {
  const key = `blk-${idx}`;
  switch (node.type) {
    case "paragraph":
      return <p key={key}>{renderInlineNodes(node.content, key)}</p>;
    case "heading": {
      const lvl = Number(node.attrs?.level ?? 2);
      if (lvl === 3) return <h3 key={key}>{renderInlineNodes(node.content, key)}</h3>;
      return <h2 key={key}>{renderInlineNodes(node.content, key)}</h2>;
    }
    case "blockquote":
      return (
        <blockquote key={key}>
          {node.content?.map((child, ci) => (
            <span key={`${key}-${ci}`} style={{ display: "block", fontFamily: "inherit", fontSize: "inherit", letterSpacing: "normal", color: "inherit", marginTop: 0 }}>
              {renderInlineNodes(child.content, `${key}-${ci}`)}
            </span>
          ))}
          <span>THE CORPORATE NEWS PERSPECTIVE</span>
        </blockquote>
      );
    case "bulletList":
      return (
        <ul key={key}>
          {node.content?.map((li, liIdx) => (
            <li key={`${key}-li-${liIdx}`}>
              {li.content?.map((p, pIdx) => renderInlineNodes(p.content, `${key}-li-${liIdx}-${pIdx}`))}
            </li>
          ))}
        </ul>
      );
    case "orderedList":
      return (
        <ol key={key}>
          {node.content?.map((li, liIdx) => (
            <li key={`${key}-oli-${liIdx}`}>
              {li.content?.map((p, pIdx) => renderInlineNodes(p.content, `${key}-oli-${liIdx}-${pIdx}`))}
            </li>
          ))}
        </ol>
      );
    case "horizontalRule":
      return <hr key={key} className="article-divider" />;
    case "image":
      if (typeof node.attrs?.src !== "string") return null;
      return (
        <figure key={key} className="article-inline-figure">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={node.attrs.src} alt={typeof node.attrs.alt === "string" ? node.attrs.alt : ""} />
          {typeof node.attrs.title === "string" && node.attrs.title && (
            <figcaption>{node.attrs.title}</figcaption>
          )}
        </figure>
      );
    case "table":
      return (
        <div key={key} className="article-table-wrap">
          <table className="article-data-table">
            <tbody>
              {node.content?.map((row, rIdx) => (
                <tr key={`${key}-r-${rIdx}`}>
                  {row.content?.map((cell, cIdx) => {
                    const Tag = cell.type === "tableHeader" ? "th" : "td";
                    return (
                      <Tag key={`${key}-r-${rIdx}-c-${cIdx}`}>
                        {cell.content?.map((p, pIdx) =>
                          renderInlineNodes(p.content, `${key}-r-${rIdx}-c-${cIdx}-${pIdx}`)
                        )}
                      </Tag>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return null;
  }
}

export function ArticleBlockRenderer({
  doc,
  keyTakeaways,
  inlineStory,
  locked = false,
}: {
  doc: ArticleContentDoc;
  keyTakeaways: string[];
  inlineStory?: PublicArticle | null;
  locked?: boolean;
}) {
  const nodes = Array.isArray(doc?.content) ? doc.content : [];
  const visibleNodes = locked ? nodes.slice(0, 2) : nodes;

  const midpoint = Math.min(visibleNodes.length, 4);
  const firstHalf = visibleNodes.slice(0, midpoint);
  const secondHalf = visibleNodes.slice(midpoint);

  return (
    <div className="article-body">
      {firstHalf.map((node, i) => renderBlock(node, i))}

      {!locked && keyTakeaways.length > 0 && (
        <div className="key-takeaways">
          <h3>The key takeaways</h3>
          <ul>
            {keyTakeaways.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {!locked && inlineStory && (
        <Link href={`/article/${inlineStory.slug}`} className="inline-story">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={inlineStory.image} alt={inlineStory.imageAlt} loading="eager" />
          <div>
            <span>RELATED COVERAGE</span>
            <h3>{inlineStory.title}</h3>
          </div>
          <ArrowUpRight size={19} />
        </Link>
      )}

      {secondHalf.map((node, i) => renderBlock(node, midpoint + i))}

      {locked && (
        <div className="paywall-gate" role="region" aria-label="Premium article access">
          <div className="paywall-fade" />
          <div className="paywall-card">
            <span className="eyebrow">
              <Sparkles size={13} style={{ display: "inline", marginRight: 6 }} />
              CORPORATE NEWS PREMIUM
            </span>
            <h3>Continue reading with a Corporate News Membership</h3>
            <p>
              Unlock deep corporate intelligence, exclusive interviews, market trackers and full digital ePaper editions.
            </p>
            <div className="paywall-actions">
              <Link href="/account?upgrade=1" className="gold-button">
                Unlock Premium Access <ArrowUpRight size={15} />
              </Link>
              <Link href="/account" className="outline-button">
                Sign in to existing account
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
