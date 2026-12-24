import type { ToolId } from "./registry";

/** Short facts under each tool. Things people get wrong, or look up again and again. */
export const notes: Partial<Record<ToolId, readonly { title: string; text: string }[]>> = {
  json: [
    { title: "Long numbers stay as they are", text: "Most formatters read numbers like JavaScript does and quietly change 90071992547409931 to 90071992547409940. This one never touches them. Your own code still might: send long ids as text." },
    { title: "The most common mistake", text: "A comma after the last item. JavaScript allows it, JSON does not. Next come single quotes, keys without quotes and comments." },
    { title: "Paths", text: "$ is the whole document, .name goes one step down, [0] takes the first item, [-1] the last, * takes all, and .. looks at every level." },
    { title: "One document per line", text: "Log files often hold one JSON document per line, called JSON Lines. Paste them as they are: every line is checked and formatted on its own." },
  ],
};
