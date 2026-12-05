import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server";
import { signVideoUpload } from "@/lib/cloudinary";
import { readJsonBody } from "@/lib/http";
import { videoUploadSignSchema } from "@/lib/validations";

export const runtime = "nodejs";

/** Signs a direct browser-to-Cloudinary video upload for a signed-in admin. */
export async function POST(request: Request) {
  const auth = await requirePermission("content:write");
  if (!auth.ok) return auth.response;

  let payload: unknown;
  try {
    payload = await readJsonBody(request, 1_024);
  } catch {
    return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
  }

  const parsed = videoUploadSignSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid upload folder." }, { status: 400 });
  }

  try {
    return NextResponse.json(signVideoUpload(parsed.data.folder));
  } catch (error) {
    console.error("Unable to sign video upload:", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { message: "Video uploads are not configured on the server." },
      { status: 503 }
    );
  }
}
