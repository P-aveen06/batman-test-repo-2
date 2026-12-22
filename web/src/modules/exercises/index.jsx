import { useCallback } from "react";
import { request } from "../../api.js";
import ChoiceField from "../../components/ChoiceField.jsx";
import DataTable from "../../components/DataTable.jsx";
import Field from "../../components/Field.jsx";
import Form from "../../components/Form.jsx";
import Notice from "../../components/Notice.jsx";
import { useLoad } from "../../hooks/use-load.js";

const groups = ["legs", "back", "chest", "arms", "core"];
const groupLabels = { legs: "Legs", back: "Back", chest: "Chest", arms: "Arms", core: "Core" };
const initialValues = { name: "", group: "", targetReps: "" };

function ExercisesPage() {
    const loadExercises = useCallback(() => request("GET", "/exercises"), []);
    const { data, error, loading, reload } = useLoad(loadExercises, []);

    async function addExercise(values) {
        await request("POST", "/exercises", {
            name: values.name,
            group: values.group,
            targetReps: Number(values.targetReps),
        });
        reload();
    }

    return (
        <section>
            <h1>Exercises</h1>
            <Notice>{error?.message}</Notice>
            {loading ? <p>Loading exercises</p> : null}
            <DataTable
                columns={[
                    { header: "Name", render: (exercise) => exercise.name },
                    { header: "Group", render: (exercise) => groupLabels[exercise.group] },
                    { header: "Target reps", render: (exercise) => exercise.targetReps },
                ]}
                rows={data ?? []}
                emptyText="No exercises yet"
            />
            <Form initialValues={initialValues} submitLabel="Add exercise" onSubmit={addExercise}>
                <Field label="Name" name="name" />
                <ChoiceField
                    label="Group"
                    name="group"
                    choices={groups.map((group) => ({ value: group, label: groupLabels[group] }))}
                />
                <Field label="Target reps" name="targetReps" inputMode="numeric" />
            </Form>
        </section>
    );
}

export default {
    menu: { label: "Exercises", to: "/exercises", order: 10 },
    routes: [{ path: "/exercises", element: <ExercisesPage /> }],
};

export { ExercisesPage };
