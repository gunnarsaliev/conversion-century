import type { Payload } from "payload";

// Saves an uploaded profile photo to the media library and returns its id.
export async function createProfileImage(payload: Payload, file: File): Promise<number> {
  const media = await payload.create({
    collection: "media",
    data: {},
    file: {
      data: Buffer.from(await file.arrayBuffer()),
      mimetype: file.type,
      name: file.name,
      size: file.size,
    },
  });
  return media.id;
}
