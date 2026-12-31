import { requireStudent, route } from "@/lib/api/http";
import type { Home } from "@/lib/api/types";
import { studentHome } from "@/lib/student-home";

export const GET = route(async (req): Promise<Home> => studentHome(await requireStudent(req)));
