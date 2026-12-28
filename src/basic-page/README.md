# Basic Page skills and templates

**Skills.** Each file in `skills/` is one kind of business a customer can pick on
`/start`. The part between the `---` lines says which templates to offer, what to
ask for and what the buttons say. The part below it is what Claude is told if the
customer asks it to suggest a tagline. Customers write their own tagline and
description; Claude never fills them in unasked. To change the suggestions for
restaurants, edit `skills/restaurants.md`. To add a kind of business, copy a file, rename it and
change `order`.

| Setting | What it does |
|---|---|
| `group` | the heading it sits under in the list |
| `templates` | which looks to offer first, by sample site name (the first is the starting one) |
| `lead` | the button that comes first: `call`, or the `key` of one of the links |
| `place` | `address` for a shop people visit, `area` for a business that travels |
| `menuPictures` | `true` lets the customer upload photos of their menu |

**Templates.** The looks are the sample sites under `/industries/.../preview/`.
Their colours, fonts and corner shape are read straight from
`src/data/demos/<name>.ts`, so changing a sample site changes the template too.
`src/lib/basic-page/looks.ts` lists them with the layout each one uses.
Published pages keep the colours the customer chose.
