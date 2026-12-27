// The package ships no types. Only the fields the tests read.
declare module 'gltf-validator' {
  export function validateBytes(data: Uint8Array): Promise<{
    issues: { numErrors: number; numWarnings: number; messages: unknown[] }
    info: { totalTriangleCount: number; drawCallCount: number }
  }>
}
