import { redirect } from "next/navigation";

/** Las actividades se muestran en la página del curso. */
export default async function ActivitiesPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  redirect(`/courses/${courseId}`);
}
