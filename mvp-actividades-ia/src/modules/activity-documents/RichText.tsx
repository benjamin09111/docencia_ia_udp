/** Texto del entregable: los bloques entre ``` se muestran como código con su sangría original. */
const CODE_FENCE = /```[\w+#.-]*[ \t]*\n?([\s\S]*?)```/g;

type Part = { code: boolean; value: string };

export function splitRichText(value: string): Part[] {
  const parts: Part[] = [];
  let position = 0;
  for (const match of value.matchAll(CODE_FENCE)) {
    const before = value.slice(position, match.index).replace(/^\n+|\n+$/g, "");
    if (before.trim()) parts.push({ code: false, value: before });
    parts.push({ code: true, value: match[1].replace(/^\n+|\n+$/g, "") });
    position = (match.index ?? 0) + match[0].length;
  }
  const rest = value.slice(position).replace(/^\n+|\n+$/g, "");
  if (rest.trim()) parts.push({ code: false, value: rest });
  return parts;
}

export function RichText({ value }: { value: string }) {
  return <>{splitRichText(value).map((part, index) => part.code
    ? <pre key={index} className="code-block"><code>{part.value}</code></pre>
    : <p key={index} className="prose">{part.value}</p>)}</>;
}
