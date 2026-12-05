import { NextResponse, type NextRequest } from "next/server";
import { requirePermission } from "@/lib/auth/server";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
  type CloudinaryFolder,
  isConfigured,
  MAX_VIDEO_BYTES,
} from "@/lib/cloudinary";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB in bytes
const MAX_VIDEO_SIZE = MAX_VIDEO_BYTES;
const MAX_PDF_SIZE = 20 * 1024 * 1024;
const PDF_TYPE = "application/pdf";

/** Real PDFs start with "%PDF-" — don't trust the browser-supplied MIME type alone. */
async function isPdf(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...head) === "%PDF-";
}
const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/jpg",
]);
const ALLOWED_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);
const VALID_FOLDERS: Set<CloudinaryFolder> = new Set([
  "projects",
  "constructions",
  "team",
  "gallery",
  "blog",
  "testimonials",
  "banners",
]);

export async function POST(request: NextRequest) {
  const auth = await requirePermission("content:write");
  if (!auth.ok) return auth.response;

  try {
    const formData = await request.formData();

    // Determine target folder (defaults to "projects")
    const requestedFolder = formData.get("folder") as string | null;
    const folder: CloudinaryFolder =
      requestedFolder && VALID_FOLDERS.has(requestedFolder as CloudinaryFolder)
        ? (requestedFolder as CloudinaryFolder)
        : "projects";

    // Collect all uploaded files (supports "file", "files", or multiple fields)
    const files: File[] = [];
    for (const [key, value] of formData.entries()) {
      if (value instanceof File && (key === "file" || key === "files" || key.startsWith("file"))) {
        files.push(value);
      }
    }

    if (files.length === 0) {
      return NextResponse.json(
        { message: "No image files provided for upload." },
        { status: 400 }
      );
    }

    if (!isConfigured) {
      return NextResponse.json(
        {
          message:
            "Cloudinary credentials are not configured in environment variables (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).",
        },
        { status: 503 }
      );
    }

    // Validate size and mime types
    for (const file of files) {
      const type = file.type.toLowerCase();
      const isImage = ALLOWED_IMAGE_TYPES.has(type);
      const isVideo = ALLOWED_VIDEO_TYPES.has(type);
      const isPdfFile = type === PDF_TYPE;
      const limit = isVideo ? MAX_VIDEO_SIZE : isPdfFile ? MAX_PDF_SIZE : MAX_FILE_SIZE;

      if (isPdfFile && !(await isPdf(file))) {
        return NextResponse.json(
          { message: `"${file.name}" is not a valid PDF file.` },
          { status: 400 }
        );
      }

      if (file.size > limit) {
        return NextResponse.json(
          {
            message: `File "${file.name}" exceeds the ${limit / (1024 * 1024)}MB limit (${(file.size / (1024 * 1024)).toFixed(2)}MB).`,
          },
          { status: 400 }
        );
      }

      if (!isImage && !isVideo && !isPdfFile) {
        return NextResponse.json(
          {
            message: `Unsupported file type "${file.type}". Allowed formats: JPG, PNG, WEBP, MP4/WebM videos and PDF brochures.`,
          },
          { status: 400 }
        );
      }
    }

    // Process and upload each file to Cloudinary in parallel
    const uploadPromises = files.map(async (file) => {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const type = file.type.toLowerCase();
      const isVideo = ALLOWED_VIDEO_TYPES.has(type);

      if (type === PDF_TYPE) {
        return uploadToCloudinary(buffer, folder, { resourceType: "raw", fileName: file.name });
      }

      return uploadToCloudinary(buffer, folder, {
        isVideo,
        resourceType: isVideo ? "video" : "image",
      });
    });

    const results = await Promise.all(uploadPromises);

    return NextResponse.json({
      success: true,
      urls: results.map((r) => r.url),
      files: results,
      // Convenience property for single file callers
      url: results[0]?.url,
    });
  } catch (error) {
    console.error("Cloudinary POST /api/upload error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to upload image(s)";
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requirePermission("content:write");
  if (!auth.ok) return auth.response;

  try {
    let urlToDelete: string | null = null;
    let resourceType: "image" | "video" | "raw" | undefined = undefined;

    // Check query params first
    const { searchParams } = new URL(request.url);
    if (searchParams.get("url")) {
      urlToDelete = searchParams.get("url");
    }

    // Check JSON body if available
    if (!urlToDelete && request.body) {
      try {
        const body = await request.json();
        urlToDelete = body.url || body.publicId || body.public_id;
        resourceType = body.resourceType || body.resource_type;
      } catch {
        // ignore JSON parse error if body was empty
      }
    }

    if (!urlToDelete) {
      return NextResponse.json(
        { message: "Asset URL or public_id is required for deletion." },
        { status: 400 }
      );
    }

    const success = await deleteFromCloudinary(urlToDelete, resourceType);

    return NextResponse.json({
      success,
      message: success
        ? "Asset successfully deleted from Cloudinary."
        : "Asset not found or skipped (non-Cloudinary URL).",
    });
  } catch (error) {
    console.error("Cloudinary DELETE /api/upload error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to delete image";
    return NextResponse.json({ message }, { status: 500 });
  }
}
