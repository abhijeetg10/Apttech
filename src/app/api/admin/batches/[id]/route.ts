import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { validateThumbnailInput } from "@/lib/thumbnail";
import { Prisma } from "@prisma/client";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const body = await request.json();
    const { name, faculty, driveFolderId, thumbnailUrl, status, startDate } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json({ error: "Batch name is required" }, { status: 400 });
    }

    const thumbCheck = validateThumbnailInput(thumbnailUrl);
    if (!thumbCheck.valid) {
      return NextResponse.json({ error: thumbCheck.error }, { status: 400 });
    }

    const updatedBatch = await prisma.batch.update({
      where: { id },
      data: {
        name: String(name).trim(),
        faculty: faculty ? String(faculty).trim() : null,
        driveFolderId: driveFolderId ? String(driveFolderId).trim() : null,
        thumbnailUrl: thumbCheck.normalized,
        status,
        startDate: startDate ? new Date(startDate) : null,
      },
    });

    return NextResponse.json(updatedBatch);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return NextResponse.json(
          { error: "A batch with this name already exists" },
          { status: 400 }
        );
      }
      if (error.code === "P2025") {
        return NextResponse.json({ error: "Batch not found" }, { status: 404 });
      }
    }
    return NextResponse.json({ error: "Failed to update batch" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    await prisma.batch.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2003") {
        return NextResponse.json(
          { error: "Cannot delete a batch that still has lectures. Delete its lectures first." },
          { status: 400 }
        );
      }
      if (error.code === "P2025") {
        return NextResponse.json({ error: "Batch not found" }, { status: 404 });
      }
    }
    return NextResponse.json({ error: "Failed to delete batch" }, { status: 500 });
  }
}
