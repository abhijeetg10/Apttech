import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { validateThumbnailInput } from "@/lib/thumbnail";
import { parseOptionalNonNegativeInt } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const lectures = await prisma.lecture.findMany({
      include: { batch: { select: { id: true, name: true, thumbnailUrl: true } } },
      orderBy: { date: "desc" },
    });
    return NextResponse.json(lectures);
  } catch {
    return NextResponse.json({ error: "Failed to fetch lectures" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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

    if (!title || !subject || !faculty || !date || !batchId) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const durationCheck = parseOptionalNonNegativeInt(duration);
    if (!durationCheck.valid) {
      return NextResponse.json({ error: "Duration must be a valid positive number" }, { status: 400 });
    }

    const thumbCheck = validateThumbnailInput(thumbnailUrl);
    if (!thumbCheck.valid) {
      return NextResponse.json({ error: thumbCheck.error }, { status: 400 });
    }

    const newLecture = await prisma.lecture.create({
      data: {
        title: String(title).trim(),
        subject: String(subject).trim(),
        faculty: String(faculty).trim(),
        date: new Date(date),
        duration: durationCheck.value,
        status: status || "Scheduled",
        driveVideoId: driveVideoId ? String(driveVideoId).trim() : null,
        meetLink: meetLink ? String(meetLink).trim() : null,
        thumbnailUrl: thumbCheck.normalized,
        batchId,
      },
    });

    return NextResponse.json(newLecture, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create lecture" }, { status: 500 });
  }
}
