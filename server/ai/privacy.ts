/**
 * Emails and phone numbers never reach the model. Each is swapped for a stand-in
 * on the way out and swapped back in the reply, so extraction still works.
 */
import type { InvokeResult, Message } from "../_core/llm";

const CONTACT = /([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})|(\+\d{1,3}[\s-]?\d[\d\s-]{6,12}\d|\b[6-9]\d{4}[\s-]?\d{5}\b)/g;

export function hideContacts(messages: Message[]) {
  const real = new Map<string, string>();
  const standIns = new Map<string, string>();
  const hide = (text: string) =>
    text.replace(CONTACT, (found, email: string | undefined) => {
      let standIn = standIns.get(found);
      if (!standIn) {
        const n = standIns.size + 1;
        standIn = email ? `person${n}@hidden.invalid` : `[phone-${n}]`;
        standIns.set(found, standIn);
        real.set(standIn, found);
      }
      return standIn;
    });

  const hidden = messages.map(message => {
    const { content } = message;
    if (typeof content === "string") return { ...message, content: hide(content) };
    const parts = (Array.isArray(content) ? content : [content]).map(part =>
      typeof part === "string" ? hide(part) : part.type === "text" ? { ...part, text: hide(part.text) } : part
    );
    return { ...message, content: parts };
  });

  const restore = (result: InvokeResult): InvokeResult => {
    if (!real.size) return result;
    for (const choice of result.choices ?? []) {
      if (typeof choice.message?.content !== "string") continue;
      choice.message.content = choice.message.content.replace(
        /person\d+@hidden\.invalid|\[phone-\d+\]/g,
        standIn => (real.has(standIn) ? JSON.stringify(real.get(standIn)).slice(1, -1) : standIn)
      );
    }
    return result;
  };

  return { messages: hidden, restore };
}
