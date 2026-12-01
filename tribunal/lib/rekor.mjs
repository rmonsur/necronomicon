// Reads the Rekor transparency-log entry from a cosign bundle. cosign 2.x writes the legacy
// bundle shape ({ base64Signature, cert, rekorBundle: { Payload: { logIndex, integratedTime } } });
// newer Sigstore bundles carry verificationMaterial.tlogEntries[0]. Both are accepted.
export function rekorEntry(bundle) {
  const legacy = bundle?.rekorBundle?.Payload ?? bundle?.rekorBundle?.payload;
  if (legacy?.logIndex !== undefined) {
    return { logIndex: Number(legacy.logIndex), integratedTime: Number(legacy.integratedTime) };
  }
  const entry = bundle?.verificationMaterial?.tlogEntries?.[0];
  if (entry?.logIndex !== undefined) {
    return { logIndex: Number(entry.logIndex), integratedTime: Number(entry.integratedTime) };
  }
  return { logIndex: null, integratedTime: null };
}

export function rekorSearchUrl(logIndex) {
  return logIndex === null || logIndex === undefined
    ? null
    : `https://search.sigstore.dev/?logIndex=${logIndex}`;
}
