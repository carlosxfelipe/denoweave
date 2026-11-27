# DenoWeave Connectors Example

This example demonstrates how the concept of "Connectors" and "Flows" from
MuleSoft can be easily recreated using pure TypeScript with the DenoWeave
engine.

Here, we simulate an integration flow (ETL):

1. **Extract:** An "HTTP Connector" performs a native `fetch` in Bun to
   retrieve data from a public API.
2. **Transform:** DenoWeave receives this raw data and converts it into a
   simplified contacts model using `transform.dwl`.
3. **Load:** The flow logs the final data (which could easily be sent to another
   connector, like a Database).

## How to run

Simply execute the `flow.ts` file with Bun:

```bash
bun run flow.ts
```
