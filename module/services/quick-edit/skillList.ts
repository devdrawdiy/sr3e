export const SKILL_CATEGORIES = ["active", "knowledge", "language"] as const;

export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export function skillsByCategory(actor: Actor): Record<SkillCategory, Item[]> {
	const skills = actor.items
		.filter((item: Item) => item.type === "skill")
		.sort((a: Item, b: Item) => a.name!.localeCompare(b.name!));
	const inCategory = (category: SkillCategory) => skills.filter((skill: Item) => skillCategory(skill) === category);
	return { active: inCategory("active"), knowledge: inCategory("knowledge"), language: inCategory("language") };
}

function skillCategory(skill: Item): string {
	return (skill.system as unknown as { skillType: string }).skillType;
}
