export const MAX_EVIDENCE_IMAGES = 6;

export function isValidDisputeEvidence(file: File) {
  return ["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size > 0 && file.size <= 5 * 1024 * 1024;
}

export function validProofFiles(files: File[]) {
  return files.length >= 1 && files.length <= MAX_EVIDENCE_IMAGES && files.every(isValidDisputeEvidence);
}
