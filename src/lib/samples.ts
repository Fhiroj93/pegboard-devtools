/** Things to try on the rail. All of them are made up. */

const base64Url = (value: unknown) => btoa(JSON.stringify(value)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

function token() {
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: "user_481", name: "Asha Verma", role: "editor", iat: now - 4 * 86_400, exp: now + 3 * 86_400 + 600 };
  return `${base64Url({ alg: "HS256", typ: "JWT" })}.${base64Url(claims)}.Nn3kTq0sVQm8yq1p0mC2b8Zf5kq0uJ7pW1xTz4s9a3E`;
}

const order = `{
  "order": 1042,
  "customer": { "name": "Ravi Kumar", "city": "Hyderabad" },
  "items": [
    { "sku": "PEN-01", "title": "Gel pen", "price": 20, "qty": 5 },
    { "sku": "BAG-07", "title": "Canvas bag", "price": 450, "qty": 1 }
  ],
  "paid": true,
  "coupon": null
}`;

const table = `city,country,population,metro
Hyderabad,India,6993262,true
Pune,India,3124458,true
"Panaji, Goa",India,114405,false
Kochi,India,677381,true`;

export const samples: readonly { label: string; make: () => string }[] = [
  { label: "a token", make: token },
  { label: "JSON", make: () => order },
  { label: "a schedule", make: () => "*/15 9-17 * * 1-5" },
  { label: "a timestamp", make: () => String(Math.floor(Date.now() / 1000) - 93_600) },
  { label: "a colour", make: () => "#ff5a1f" },
  { label: "a table", make: () => table },
];
