import { augmentedRating } from "../attributes/augmentedRating";
import { lethalOverflow } from "../health/death";
import { calculateHealthPenalty } from "../health/healthPenalty";
import type { ActorUpdates } from "./attributeUpdates";

export const DAMAGE_TRACK_LENGTH = 10;

export type DamageTracks = { stun: number; physical: number; overflow: number };

/** Keeps the tracks consistent: overflow only exists on top of full stun and physical tracks. */
export function damageUpdates(actor: Actor, edit: Partial<DamageTracks>): ActorUpdates {
	const { stun, physical, overflow } = reconcile({ ...currentTracks(actor), ...edit }, (edit.overflow ?? 0) > 0);
	return {
		"system.health.stun.value": stun,
		"system.health.physical.value": physical,
		"system.health.overflow.value": overflow,
		"system.health.penalty.value": calculateHealthPenalty(stun, physical),
	};
}

/** Death is derived from overflow, so killing or reviving a character means moving overflow across the limit. */
export function lifeUpdates(actor: Actor, alive: boolean): ActorUpdates {
	return damageUpdates(actor, { overflow: alive ? 0 : lethalOverflow(augmentedRating(actor, "body")) });
}

function reconcile(tracks: DamageTracks, overflowWasSet: boolean): DamageTracks {
	if (overflowWasSet) return { ...tracks, stun: DAMAGE_TRACK_LENGTH, physical: DAMAGE_TRACK_LENGTH };
	const tracksAreFull = Math.min(tracks.stun, tracks.physical) >= DAMAGE_TRACK_LENGTH;
	return tracksAreFull ? tracks : { ...tracks, overflow: 0 };
}

function currentTracks(actor: Actor): DamageTracks {
	const { stun, physical, overflow } = (actor.system as unknown as { health: Record<keyof DamageTracks, { value: number }> }).health;
	return { stun: stun.value, physical: physical.value, overflow: overflow.value };
}
