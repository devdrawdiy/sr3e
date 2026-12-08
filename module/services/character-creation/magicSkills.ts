import { localize } from "../utilities";
import { getMagicSkillAccess, type MagicAccessData } from "./MagicSkillAccess";
import { SkillRepository } from "./SkillRepository";

export interface MagicSkills {
	granted: string[];
	denied: string[];
}

/** Ids of the Sorcery and Conjuring skills, split by whether the magic tradition gives access to them. */
export function magicSkillsFor(magicId: string): MagicSkills {
	const magic = magicId ? (game.items?.get(magicId) as Item | undefined) : undefined;
	const access = getMagicSkillAccess(magic?.system as MagicAccessData | undefined);
	const activeSkills = SkillRepository.Instance().getSkillsByCategory("active");

	const skills: MagicSkills = { granted: [], denied: [] };
	for (const key of ["sorcery", "conjuring"] as const) {
		const name = localize(CONFIG.SR3E.SKILL[key]);
		const skill = activeSkills.find((candidate) => candidate.name === name);
		if (skill) skills[access[key] ? "granted" : "denied"].push(skill.foundryitemid);
	}
	return skills;
}
