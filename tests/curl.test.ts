import { describe, expect, test } from "vitest";
import { convertCurl, type Target } from "@/lib/tools/curl/logic";
import { parseCurl } from "@/lib/tools/curl/parse";
import { splitCommand } from "@/lib/tools/curl/shell";

const words = (text: string) => splitCommand(text).value?.map((word) => word.text);
const read = (text: string) => parseCurl(text).value!.request;
const make = (text: string, target: Target, more = {}) => convertCurl({ text, target, lean: true, hide: false, ...more });

describe("reading a command like a shell", () => {
  test("quotes, line ends and escapes", () => {
    expect(words("curl 'a b' \\\n  -H \"x: \\\"y\\\"\" c\\ d")).toEqual(["curl", "a b", "-H", 'x: "y"', "c d"]);
    expect(words("curl $'it\\'s\\n\\u00e9' 'it'\\''s'")).toEqual(["curl", "it's\né", "it's"]);
    expect(words("curl a | jq .")).toEqual(["curl", "a"]);
    expect(words('curl ^"https://a.b^" ^\r\n  -H ^"accept: ^\\^"x^\\^"^"')).toEqual(["curl", "https://a.b", "-H", 'accept: "x"']);
  });

  test("an open quote has a place", () => {
    expect(splitCommand("curl a \\\n -d 'x").trouble).toMatchObject({ line: 2, column: 5 });
  });
});

describe("reading curl options", () => {
  test("the method follows from the body", () => {
    expect(read("curl a.b").method).toBe("GET");
    expect(read("curl a.b").url).toBe("http://a.b");
    expect(read("curl a.b -d x=1").method).toBe("POST");
    expect(read("curl -I a.b").method).toBe("HEAD");
    expect(read("curl -XDELETE a.b").method).toBe("DELETE");
  });

  test("forms, JSON and -G", () => {
    expect(read("curl a.b -d 'x=1&y=a%20b' -d z=3").body).toEqual({ kind: "form", pairs: [["x", "1"], ["y", "a b"], ["z", "3"]] });
    expect(read(`curl a.b --json '{"a":1}'`)).toMatchObject({ body: { kind: "text", text: '{"a":1}' }, headers: [["Content-Type", "application/json"], ["Accept", "application/json"]] });
    expect(read("curl -G a.b -d q=tea --data-urlencode 'c=a b'").url).toBe("http://a.b?q=tea&c=a%20b");
    expect(read("curl a.b -F name=Asha -F 'photo=@cat.jpg;type=image/jpeg'").body).toEqual({ kind: "parts", parts: [{ name: "name", value: "Asha", isFile: false }, { name: "photo", value: "cat.jpg", isFile: true }] });
  });

  test("short options that share a dash", () => {
    expect(read("curl -sSLk -u me:pa:ss a.b -m 5")).toMatchObject({ follow: true, insecure: true, login: ["me", "pa:ss"], timeout: 5 });
  });

  test("says what is wrong or left out", () => {
    expect(parseCurl("wget a.b").trouble?.message).toMatch(/no curl command/);
    expect(parseCurl("curl -H").trouble?.message).toMatch(/needs a value/);
    expect(parseCurl("curl -s").trouble?.message).toMatch(/no address/);
    expect(parseCurl("Invoke-WebRequest -Uri a").trouble?.message).toMatch(/PowerShell/);
    expect(parseCurl("curl a.b --cert x.pem").value?.remarks[0].text).toMatch(/--cert/);
    expect(parseCurl("curl a.b -d '{\"a\":1}'").value?.remarks[0].text).toMatch(/Content-Type: application\/json is missing/);
  });
});

describe("writing code", () => {
  const post = `curl 'https://api.example.com/rooms?city=Pune' -H 'authorization: Bearer abc123' -H 'content-type: application/json' -H 'sec-fetch-mode: cors' -H 'user-agent: Mozilla/5.0' --data-raw '{"beds":2,"pets":true,"note":null}' --compressed`;

  test("fetch", () => {
    expect(make(post, "fetch").output).toBe(`const response = await fetch("https://api.example.com/rooms?city=Pune", {
  method: "POST",
  headers: {
    authorization: "Bearer abc123",
    "content-type": "application/json",
  },
  body: JSON.stringify({
    beds: 2,
    pets: true,
    note: null,
  }),
});
if (!response.ok) throw new Error(\`The server answered with \${response.status}\`);
const data = await response.json();`);
    expect(make("curl https://a.b", "fetch").output).toMatch(/^const response = await fetch\("https:\/\/a\.b"\);/);
  });

  test("secrets can move to the environment", () => {
    expect(make(post, "fetch", { hide: true }).output).toContain("authorization: `Bearer ${process.env.API_TOKEN}`,");
    expect(make(post, "python", { hide: true }).output).toContain(`"authorization": f"Bearer {os.environ['API_TOKEN']}",`);
    expect(make(post, "go", { hide: true }).output).toContain('request.Header.Set("authorization", "Bearer " + os.Getenv("API_TOKEN"))');
    expect(make(post, "curl", { hide: true }).output).toContain('--header "authorization: Bearer $API_TOKEN"');
    expect(make("curl -u me:secret a.b", "axios", { hide: true }).output).toContain('auth: { username: "me", password: process.env.API_PASSWORD },');
    expect(make(post, "fetch").remarks.map(({ text }) => text)).toEqual([expect.stringMatching(/2 headers/), expect.stringMatching(/authorization/)]);
  });

  test("Python", () => {
    expect(make(post, "python").output).toBe(`import requests

response = requests.post(
    "https://api.example.com/rooms?city=Pune",
    headers={
        "authorization": "Bearer abc123",
    },
    json={
        "beds": 2,
        "pets": True,
        "note": None,
    },
    timeout=30,
)
response.raise_for_status()
print(response.json())`);
    expect(make("curl a.b -F f=@x.png -F n=1", "python").output).toContain('files={\n        "f": open("x.png", "rb"),\n    }');
  });

  test("Go", () => {
    const code = make(post, "go").output;
    expect(code).toContain('import (\n\t"fmt"\n\t"io"\n\t"log"\n\t"net/http"\n\t"strings"\n\t"time"\n)');
    expect(code).toContain('body := strings.NewReader(`{"beds":2,"pets":true,"note":null}`)');
  });

  test("numbers that JavaScript would round keep the body as text", () => {
    const long = `curl a.b -H 'content-type: application/json' -d '{"id":90071992547409931}'`;
    expect(make(long, "fetch").output).toContain('body: "{\\"id\\":90071992547409931}",');
    expect(make(long, "python").output).toContain('"id": 90071992547409931,');
  });

  test("forms with the same name twice", () => {
    expect(make("curl a.b -d 'x=1&x=2'", "fetch").output).toContain('["x", "1"],\n    ["x", "2"],');
    expect(make("curl a.b -d 'x=1'", "fetch").output).toContain("body: new URLSearchParams({\n    x: \"1\",\n  }),");
  });

  test("the tidy command reads back to the same request", () => {
    for (const command of [post, "curl -X PUT a.b -T file.bin", "curl a.b -F a=1 -F f=@x", "curl -u a:b a.b -d 'x=it%27s'", "curl -I https://a.b -L -k"]) {
      const { output, request } = make(command, "curl", { lean: false });
      const { method, url, body, login, follow, insecure } = request!;
      expect(read(output)).toMatchObject({ method, url, body, login, follow, insecure });
    }
  });
});
