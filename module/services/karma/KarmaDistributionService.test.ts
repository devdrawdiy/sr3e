import { describe, expect, it, vi } from "vitest";
import { KarmaDistributionService } from "./KarmaDistributionService";

const HUMAN = { type: "metatype", system: { karma: { factor: 0.1 } } };

async function award(karma: Record<string, unknown>) {
	const update = vi.fn();
	const system = { karma: { readyForCommit: true, spentKarma: 0, karmaPoolCeiling: 1, ...karma } };
	await KarmaDistributionService.Instance().CommitSelected({ items: [HUMAN], system, update } as unknown as Actor);
	return update.mock.calls[0]?.[0];
}

describe("KarmaDistributionService", () => {
	it("splits an award between good karma and the karma pool", async () => {
		expect(await award({ goodKarma: 0, lifetimeKarma: 0, pendingKarmaReward: 25 })).toMatchObject({
			"system.karma.goodKarma": 23,
			"system.karma.lifetimeKarma": 25,
			"system.karma.karmaPoolCeiling": 3,
		});
	});

	it("does not refund karma the character has spent", async () => {
		const updates = await award({ goodKarma: 3, lifetimeKarma: 25, pendingKarmaReward: 5 });
		expect(updates["system.karma.goodKarma"]).toBe(7);
	});

	it("leaves characters not marked ready untouched", async () => {
		expect(await award({ readyForCommit: false, goodKarma: 3, lifetimeKarma: 25, pendingKarmaReward: 5 })).toBeUndefined();
	});
});
