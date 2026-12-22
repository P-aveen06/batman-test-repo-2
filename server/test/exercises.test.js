import assert from "node:assert/strict";
import test from "node:test";
import { startApp } from "./support.js";

const exercise = (name, group = "legs", targetReps = 8) => ({ name, group, targetReps });

test("POST /api/exercises creates an exercise", async (t) => {
    const request = await startApp(t);
    const result = await request("POST", "/api/exercises", exercise("Squat"));
    assert.equal(result.status, 201);
    assert.deepEqual(result.body, { id: 1, name: "Squat", group: "legs", targetReps: 8, archived: false });
});

test("GET /api/exercises orders names without regard to case", async (t) => {
    const request = await startApp(t);
    await request("POST", "/api/exercises", exercise("zebra"));
    await request("POST", "/api/exercises", exercise("Apple", "back"));
    await request("POST", "/api/exercises", exercise("banana"));
    const result = await request("GET", "/api/exercises");
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.map(({ name }) => name), ["Apple", "banana", "zebra"]);
});

test("GET /api/exercises.csv returns the header for an empty export", async (t) => {
    const request = await startApp(t);
    const result = await request("GET", "/api/exercises.csv");
    assert.equal(result.status, 200);
    assert.match(result.headers.get("content-type"), /^text\/csv/);
    assert.equal(result.body, "name,group,targetReps\n");
    assert.ok(result.body.endsWith("\n"));
});

test("GET /api/exercises.csv exports sorted active exercises with escaped fields", async (t) => {
    const request = await startApp(t);
    await request("POST", "/api/exercises", exercise("Zulu", "legs", 8));
    await request("POST", "/api/exercises", exercise("Alpha, \"heavy\"\nset", "back", 6));
    const archived = await request("POST", "/api/exercises", exercise("Beta"));
    await request("PATCH", `/api/exercises/${archived.body.id}`, { archived: true });

    const result = await request("GET", "/api/exercises.csv");
    assert.equal(result.status, 200);
    assert.match(result.headers.get("content-type"), /^text\/csv/);
    assert.equal(result.body, 'name,group,targetReps\n"Alpha, ""heavy""\nset",back,6\nZulu,legs,8\n');
    assert.ok(result.body.endsWith("\n"));
});

test("GET /api/exercises/:id returns an exercise and reports missing ids", async (t) => {
    const request = await startApp(t);
    const created = await request("POST", "/api/exercises", exercise("Squat"));
    assert.deepEqual(await request("GET", `/api/exercises/${created.body.id}`), { status: 200, body: created.body });
    const missing = await request("GET", "/api/exercises/999999");
    assert.equal(missing.status, 404);
    assert.ok(missing.body.error);
});

test("POST /api/exercises accepts allowed groups and rejects unsupported groups", async (t) => {
    const request = await startApp(t);
    for (const [index, group] of ["legs", "back", "chest", "arms", "core"].entries()) {
        const result = await request("POST", "/api/exercises", exercise(`Exercise ${index}`, group));
        assert.equal(result.status, 201);
        assert.equal(result.body.group, group);
    }
    const invalid = await request("POST", "/api/exercises", exercise("Invalid", "shoulders"));
    assert.equal(invalid.status, 400);
    assert.ok(invalid.body.error);
});

test("POST /api/exercises rejects missing or blank names and invalid target reps", async (t) => {
    const request = await startApp(t);
    for (const body of [
        { group: "legs", targetReps: 8 },
        exercise("   "),
        exercise("Squat", "legs", 1.5),
        exercise("Squat", "legs", 0),
        exercise("Squat", "legs", 101),
        { name: "Squat", group: "legs" },
    ]) {
        const result = await request("POST", "/api/exercises", body);
        assert.equal(result.status, 400);
        assert.ok(result.body.error);
    }
});
