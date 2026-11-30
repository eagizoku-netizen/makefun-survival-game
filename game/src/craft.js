// Crafting recipes: what each thing costs, what it does, and whether it can be made now.
export const RECIPES = [
  {
    id: 'campfire', key: '1', name: 'Campfire', cost: { wood: 5, stone: 3 },
    hint: 'Light + warmth. Wolves will not cross its glow. Cook meals beside it.',
  },
  {
    id: 'torch', key: '2', name: 'Torch', cost: { wood: 2, fiber: 1 },
    hint: 'Carried light. Slows wolves and lights the dark a little.',
  },
  {
    id: 'spear', key: '3', name: 'Wooden Spear', cost: { wood: 3, stone: 2 },
    hint: 'Press SPACE or click a wolf to strike. Without it you can only run.',
  },
  {
    id: 'meal', key: '4', name: 'Berry Meal', cost: { berry: 3 },
    hint: 'Cooked at a campfire. Restores 40 hunger. Needs a campfire nearby.',
  },
  {
    id: 'shelter', key: '5', name: 'Shelter Wall', cost: { wood: 4 },
    hint: 'A timber wall for your camp. Wolves path around it.',
  },
];

export function recipeCanMake(recipe, inventory, hasCampfireNear) {
  if (recipe.id === 'meal' && !hasCampfireNear) return false;
  if (recipe.id === 'spear' && inventory.spear > 0) return false;
  for (const [item, amount] of Object.entries(recipe.cost)) {
    if ((inventory[item] ?? 0) < amount) return false;
  }
  return true;
}

export function recipeMissingText(recipe, inventory) {
  const missing = [];
  for (const [item, amount] of Object.entries(recipe.cost)) {
    if ((inventory[item] ?? 0) < amount) missing.push(`${amount - (inventory[item] ?? 0)} ${item}`);
  }
  if (recipe.id === 'meal') missing.push('campfire');
  return missing.length > 0 ? `Need ${missing.join(', ')}` : '';
}
