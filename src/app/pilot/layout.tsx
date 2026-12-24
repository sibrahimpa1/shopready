import { TeacherFrame } from "@/components/teacher-frame";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <TeacherFrame>{children}</TeacherFrame>;
}
