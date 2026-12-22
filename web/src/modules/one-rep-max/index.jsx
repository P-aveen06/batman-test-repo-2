import { useState } from "react";
import { request } from "../../api.js";
import Field from "../../components/Field.jsx";
import Form from "../../components/Form.jsx";

function CalculatorPage() {
    const [result, setResult] = useState(null);
    async function calculate(values) {
        const grams = Math.round(Number(values.weight) * 1000);
        const reply = await request("GET", `/one-rep-max?grams=${grams}&reps=${Number(values.reps)}`);
        setResult(reply);
    }

    return (
        <section>
            <h1>Calculator</h1>
            <Form initialValues={{ weight: "", reps: "" }} submitLabel="Calculate" onSubmit={calculate}>
                <Field label="Weight in kg" name="weight" inputMode="decimal" />
                <Field label="Reps" name="reps" inputMode="numeric" />
            </Form>
            {result ? <p>{(result.grams / 1000).toFixed(1)} kg</p> : null}
        </section>
    );
}

export default {
    menu: { label: "Calculator", to: "/calculator", order: 20 },
    routes: [{ path: "/calculator", element: <CalculatorPage /> }],
};

export { CalculatorPage };
