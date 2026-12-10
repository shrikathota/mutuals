export const photoBucket = "profile-photos";
export const photoLimit = 2 * 1024 * 1024;
export const photoTypes = ["image/jpeg", "image/png", "image/webp"] as const;

export function profilePhotoPath(userId: string) {
  return `${userId}/profile`;
}

export function photoError(mime: string, size: number, header: Uint8Array) {
  if (size <= 0 || size > photoLimit) return "Choose an image up to 2 MB.";
  const startsWith = (signature: number[], from = 0) => signature.every((byte, index) => header[index + from] === byte);
  const matches =
    (mime === "image/jpeg" && startsWith([0xff, 0xd8, 0xff])) ||
    (mime === "image/png" && startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ||
    (mime === "image/webp" && startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8));
  return matches ? null : "Choose a valid JPEG, PNG or WebP photo.";
}
