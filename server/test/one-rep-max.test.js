import assert from "node:assert/strict";
import test from "node:test";
import { startApp } from "./support.js";

test("GET /api/one-rep-max calculates a rounded maximum and percentages without persistence", async (t) => {
    const request = await startApp(t);
    const result = await request("GET", "/api/one-rep-max?grams=100000&reps=5");
    assert.equal(result.status, 200);
    assert.deepEqual(result.body, {
        grams: 116667,
        percentages: [
            { percent: 90, grams: 105000 },
            { percent: 80, grams: 93334 },
            { percent: 70, grams: 81667 },
            { percent: 60, grams: 70000 },
        ],
    });
    assert.equal((await request("GET", "/api/one-rep-max?grams=100000&reps=1")).body.grams, 100000);
    assert.deepEqual((await request("GET", "/api/exercises")).body, []);
});

test("GET /api/one-rep-max rejects invalid grams and reps", async (t) => {
    const request = await startApp(t);
    for (const query of ["grams=0&reps=1", "grams=1000001&reps=1", "grams=1.5&reps=1", "grams=100000&reps=0", "grams=100000&reps=13", "grams=100000&reps=1.5"]) {
        const result = await request("GET", `/api/one-rep-max?${query}`);
        assert.equal(result.status, 400);
        assert.ok(result.body.error);
    }
});
