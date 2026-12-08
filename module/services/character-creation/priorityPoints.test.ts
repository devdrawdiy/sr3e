import { describe, expect, it } from "vitest";
import { emptyPointChoice, pointsFor, withoutRepeats } from "./priorityPoints";

describe("pointsFor", () => {
	it("reads the priority table", () => {
		expect(pointsFor("attributes", { priority: "A", override: null })).toBe(30);
		expect(pointsFor("skills", { priority: "C", override: null })).toBe(34);
		expect(pointsFor("resources", { priority: "E", override: null })).toBe(5000);
	});

	it("prefers the override, including zero, with or without a priority", () => {
		expect(pointsFor("attributes", { priority: "A", override: 42 })).toBe(42);
		expect(pointsFor("resources", { priority: "A", override: 0 })).toBe(0);
		expect(pointsFor("skills", { priority: "", override: 60 })).toBe(60);
	});

	it("is undefined until something is chosen", () => {
		expect(pointsFor("skills", emptyPointChoice())).toBeUndefined();
	});
});

describe("withoutRepeats", () => {
	it("keeps the first use of each priority and blanks the rest", () => {
		expect(withoutRepeats(["E", "A", "A", "", "E"])).toEqual(["E", "A", "", "", ""]);
	});
});
