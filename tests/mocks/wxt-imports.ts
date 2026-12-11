// Test stand-in for the wxt-generated #imports module, so tests can import
// entrypoint code without running wxt's codegen.
export const browser = {
  runtime: { getManifest: () => ({ version: '9.9.9-test' }) },
  tabs: { create: () => {} },
};
