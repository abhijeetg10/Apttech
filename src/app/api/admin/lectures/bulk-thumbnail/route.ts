import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { validateThumbnailInput } from "@/lib/thumbnail";

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { lectureIds, thumbnailUrl } = body;

    if (!Array.isArray(lectureIds) || lectureIds.length === 0) {
      return NextResponse.json(
        { error: "Select at least one lecture." },
        { status: 400 }
      );
    }

    const validIds = lectureIds.filter(
      (id): id is string => typeof id === "string" && id.trim().length > 0
    );
    if (validIds.length === 0) {
      return NextResponse.json(
        { error: "No valid lecture IDs provided." },
        { status: 400 }
      );
    }

    const thumbCheck = validateThumbnailInput(thumbnailUrl);
    if (!thumbCheck.valid) {
      return NextResponse.json({ error: thumbCheck.error }, { status: 400 });
    }

    const result = await prisma.lecture.updateMany({
      where: { id: { in: validIds } },
      data: { thumbnailUrl: thumbCheck.normalized },
    });

    return NextResponse.json({
      success: true,
      updatedCount: result.count,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to update lecture thumbnails" },
      { status: 500 }
    );
  }
}
