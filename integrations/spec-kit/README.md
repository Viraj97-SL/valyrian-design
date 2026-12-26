# Spec Kit extension

Adds a design stage to [GitHub Spec Kit](https://github.com/github/spec-kit).

| Command | When |
|---|---|
| `/speckit.valyrian.direct` | Offered before `/speckit.specify` |
| `/speckit.valyrian.review` | Offered after `/speckit.implement` |

Your agent may show these with hyphens in place of dots.

Install from a clone, inside a project already set up with Spec Kit:

```bash
git clone https://github.com/Viraj97-SL/valyrian-design.git ../valyrian-design
```

```bash
specify extension add --dev ../valyrian-design/integrations/spec-kit
```

It works alone. With the valyrian-design plugin installed as well, the commands use the fuller skills.
