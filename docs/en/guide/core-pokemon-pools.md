---
title: Endgame Pokémon pools
description: Check battle forms for 72 endgame members and see which 24 extra Pokémon you need to battle with or keep.
---

<script setup>
import CorePoolLinks from '../../.vitepress/theme/components/CorePoolLinks.vue'
import { data } from '../../.vitepress/theme/utils/corePools.data'
import { useCorePoolLabels } from '../../.vitepress/theme/components/corePoolLabels'
const { name, purpose } = useCorePoolLabels()
const rows = role => data.members.filter(member => member.role === role)
const forms = rows('endgame').flatMap(member => member.forms.map(form => ({ form, key: member.key })))
</script>

# Endgame Pokémon pools

[Compare scores and tested teams](./core-growth.md) · [Plan training by chapter](./growth-route.md)

<CorePoolLinks />

**v0.6.354** (build `a1d85fb417`) covers 96 members in 105 forms. Umbreon is an optional pick for tougher Hoopa tiers. Eelektross stays in the core roster.

| Out | In | Key matchups |
| --- | --- | --- |
| Cacturne | Glaceon | Both Landorus forms and Zygarde |
| Meganium | Skuntank | Hoopa Confined and Unbound |
| Alakazam | Gardevoir | Mega Gardevoir against Latios IV and V |
| Mienshao | Abomasnow | Mega Abomasnow with Glaceon against Zygarde I–V |

The roster covers tough matchups. Training scores measure gains across all modes. Mega Abomasnow scores lower because it only appears in the five Zygarde tiers. Prioritize it earlier if Zygarde is blocking progress.

- **Pool 1** starts with 30 [Underground](./underground.md) members. Pokéblock Boss adds 39, Candy Factory adds Suicune, and Elite I–V add Skuntank and Abomasnow, for 72 distinct members. Trials use regular Pokémon. Box progress keeps the Shiny collection goal for non-legendaries.
- **Pool 2** keeps the original 24 prerequisites. That plan assumed 54 regular Lv. 100 R0 Pokémon without Taste, including 50 legendaries or distinct forms and four regular species. The original roster covered 20 prerequisites. Obtain Ditto, Shelmet, Hoopa Confined and Shiny Mantine separately. The updated Growth Route has its own starting checklist.
- **Check the order.** Forms, colors, items, weather and rotations affect availability. The original Shiny catch records explain the prerequisites and do not affect the new scores.

## Pool 1 · 72 members in 81 forms {#endgame}

Match the form ID to the team. Reversible Mega Evolutions share a Pokémon with their base form. Legendary Megas and Primal forms caught separately have their own keys, as with Kyogre and Primal Kyogre.

<table>
  <thead><tr><th>Battle form</th><th>ID</th><th>Key</th><th>Counting rule</th></tr></thead>
  <tbody>
    <tr v-for="{ form, key } in forms" :key="form.id">
      <td>{{ name(form) }}</td><td>#{{ form.id }}</td><td>#{{ key }}</td>
      <td>{{ form.id !== key ? 'Shared with base form' : forms.some(row => row.key === key && row.form.id !== key) ? 'Shared with Mega' : 'Separate' }}</td>
    </tr>
  </tbody>
</table>

## Pool 2 · 24 prerequisites

### Train for battle · 12 members {#battle}

Of the 11 battlers already in the starting roster, raise eight to R5 and keep three at R0. Six also unlock encounters. Keep them until those checks are complete.

**Shiny Mantine is included in Pool 2.** The original team won 287 battles and caught Shiny Primal Groudon 4 times in 4,096 attempts. Allow time for retries or consider training a replacement.

<table>
  <thead><tr><th>Member</th><th>Key</th><th>At start</th><th>Role</th></tr></thead>
  <tbody>
    <tr v-for="m in rows('battle')" :key="m.key">
      <td>{{ name(m.forms[0]) }}</td><td>#{{ m.key }}</td><td>{{ m.outside ? 'No' : 'Yes' }}</td><td>{{ purpose(m) }}</td>
    </tr>
  </tbody>
</table>

### Keep or bring · 12 members {#gate}

Meet the requirement in the last column. These checks alone need no ranks or flavor training.

<table>
  <thead><tr><th>Member</th><th>Key</th><th>At start</th><th>Requirement</th></tr></thead>
  <tbody>
    <tr v-for="m in rows('gate')" :key="m.key">
      <td>{{ name(m.forms[0]) }}</td><td>#{{ m.key }}</td><td>{{ m.outside ? 'No' : 'Yes' }}</td><td>{{ purpose(m) }}</td>
    </tr>
  </tbody>
</table>

[Core Training](./core-growth.md) · [Snowball Legendaries](./legendary-route.md) · [Growth Route](./growth-route.md)
