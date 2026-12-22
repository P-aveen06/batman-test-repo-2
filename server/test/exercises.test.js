import assert from "node:assert/strict";
import test from "node:test";
import { startApp } from "./support.js";

const validExercise = { name: "Squat", group: "legs", targetReps: 8 };

 test("POST /api/exercises creates an exercise", async (t) => {
    const request = await startApp(t);
    const response = await request("POST", "/api/exercises", validExercise);
    assert.equal(response.status, 201);
    assert.equal(typeof response.body.id, "number");
    assert.deepEqual(response.body, { id: 1, ...validExercise, archived: false });
});

test("GET /api/exercises sorts names without regard to case", async (t) => {
    const request = await startApp(t);
    await request("POST", "/api/exercises", { ...validExercise, name: "zebra" });
    await request("POST", "/api/exercises", { ...validExercise, name: "Apple" });
    const response = await request("GET", "/api/exercises");
    assert.equal(response.status, 200);
    assert.deepEqual(response.body.map(({ name }) => name), ["Apple", "zebra"]);
});

test("GET /api/exercises/:id returns an exercise or not found", async (t) => {
    const request = await startApp(t);
    const created = await request("POST", "/api/exercises", validExercise);
    assert.deepEqual(await request("GET", `/api/exercises/${created.body.id}`), {
        status: 200, body: created.body,
    });
    const missing = await request("GET", "/api/exercises/999999");
    assert.equal(missing.status, 404);
    assert.ok(missing.body.error);
});

test("POST /api/exercises accepts all supported groups and rejects others", async (t) => {
    const request = await startApp(t);
    for (const group of ["chest", "back", "legs", "arms", "core"]) {
        assert.equal((await request("POST", "/api/exercises", { ...validExercise, group })).status, 201);
    }
    const invalid = await request("POST", "/api/exercises", { ...validExercise, group: "shoulders" });
    assert.equal(invalid.status, 400);
    assert.ok(invalid.body.error);
});

test("POST /api/exercises rejects missing or invalid fields", async (t) => {
    const request = await startApp(t);
    const invalid = [
        { group: "legs", targetReps: 8 },
        { ...validExercise, name: "   " },
        { ...validExercise, targetReps: 0 },
        { ...validExercise, targetReps: 101 },
        { ...validExercise, targetReps: 1.5 },
    ];
    for (const body of invalid) {
        const response = await request("POST", "/api/exercises", body);
        assert.equal(response.status, 400);
        assert.ok(response.body.error);
    }
});
