import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { validateThumbnailInput } from "@/lib/thumbnail";
import { parseOptionalNonNegativeInt } from "@/lib/validation";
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
    const {
      title,
      subject,
      faculty,
      date,
      duration,
      status,
      driveVideoId,
      meetLink,
      thumbnailUrl,
      batchId,
    } = body;

    const durationCheck = parseOptionalNonNegativeInt(duration);
    if (!durationCheck.valid) {
      return NextResponse.json(
        { error: "Duration must be a valid positive number" },
        { status: 400 }
      );
    }

    const thumbCheck = validateThumbnailInput(thumbnailUrl);
    if (!thumbCheck.valid) {
      return NextResponse.json({ error: thumbCheck.error }, { status: 400 });
    }

    const updatedLecture = await prisma.lecture.update({
      where: { id },
      data: {
        title: title ? String(title).trim() : undefined,
        subject: subject ? String(subject).trim() : undefined,
        faculty: faculty ? String(faculty).trim() : undefined,
        date: date ? new Date(date) : undefined,
        duration: durationCheck.value,
        status,
        driveVideoId: driveVideoId ? String(driveVideoId).trim() : null,
        meetLink: meetLink ? String(meetLink).trim() : null,
        thumbnailUrl: thumbCheck.normalized,
        batchId,
      },
    });

    return NextResponse.json(updatedLecture);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return NextResponse.json({ error: "Lecture not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Failed to update lecture" }, { status: 500 });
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
    await prisma.lecture.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return NextResponse.json({ error: "Lecture not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Failed to delete lecture" }, { status: 500 });
  }
}
