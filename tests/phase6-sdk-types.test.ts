import { expect, test } from "bun:test";

import { generatedClientManifest } from "../src/sdk/generated/operations.ts";
import * as generatedContracts from "../src/sdk/generated/contracts.ts";
import { clientAuthSurface, clientJsonOperations, clientRealtimeSurface } from "../src/sdk-metadata.ts";

test("phase 6 generated manifest stays within the approved SDK boundary", () => {
  const generatedEntries = Object.entries(generatedClientManifest.json).sort(([left], [right]) =>
    left.localeCompare(right),
  );
  const metadataEntries = Object.entries(clientJsonOperations).sort(([left], [right]) =>
    left.localeCompare(right),
  );

  expect(generatedEntries.map(([name]) => name)).toEqual(metadataEntries.map(([name]) => name));

  for (const [name, operation] of metadataEntries) {
    const generated = generatedClientManifest.json[name as keyof typeof generatedClientManifest.json];
    expect(generated.auth).toBe(operation.auth);
    expect(generated.method).toBe(operation.method);
    expect(generated.path).toBe(operation.path);
    expect(generated.transport).toBe(operation.transport);
  }

  expect(
    Object.values(generatedClientManifest.json).every((operation) => !operation.path.startsWith("/app")),
  ).toBe(true);
  expect(
    Object.values(generatedClientManifest.json).some((operation) => operation.path === "/api/changes"),
  ).toBe(false);
  expect(generatedClientManifest.auth).toEqual(clientAuthSurface);
  expect(generatedClientManifest.realtime.websocketPath).toBe(clientRealtimeSurface.websocketPath);
  expect(generatedClientManifest.realtime.channels).toEqual([...clientRealtimeSurface.channels]);
  expect(generatedClientManifest.generatedFrom).toContain("src/sdk-metadata.ts");
});

test("phase 6 generated contracts re-export the current reviewed SDK schemas", () => {
  expect(typeof generatedContracts.bootstrapSetupInputSchema.parse).toBe("function");
  expect(typeof generatedContracts.projectConsoleOutputSchema.safeParse).toBe("function");
  expect(typeof generatedContracts.createTaskOutputSchema.parse).toBe("function");
  expect(typeof generatedContracts.syncMessageSchema.safeParse).toBe("function");
});