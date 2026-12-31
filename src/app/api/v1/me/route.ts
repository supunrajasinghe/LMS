import { requireStudent, route } from "@/lib/api/http";
import type { Me } from "@/lib/api/types";
import { formatMobile, isPlaceholderEmail } from "@/lib/auth/fields";
import { toLang } from "@/lib/i18n";

export const GET = route(async (req): Promise<Me> => {
  const user = await requireStudent(req);
  return {
    id: user.id,
    name: user.name,
    studentCode: user.studentCode ?? null,
    mobile: formatMobile(user.phoneNumber),
    email: isPlaceholderEmail(user.email) ? null : user.email,
    school: user.school ?? null,
    district: user.district ?? null,
    examYear: user.examYear ?? null,
    lang: user.lang ? toLang(user.lang) : null,
  };
});
