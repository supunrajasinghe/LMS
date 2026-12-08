/**
 * Institute details shown on public pages. Placeholder copy until the owner
 * supplies the real teacher, subject and schedule (plan 0001 Q-1).
 */
export const site = {
  name: "Vidya Academy",
  shortName: "Vidya",
  tagline: "A/L tuition, past papers and online exams in one place.",
  teacher: {
    name: "Mr. K. Perera",
    title: "B.A. (Hons), M.A. — A/L Political Science",
    subject: "Political Science",
    subjectSi: "දේශපාලන විද්‍යාව",
  },
  contact: {
    phone: "+94 77 123 4567",
    whatsapp: "94771234567",
  },
  /** Where students deposit the class fee (placeholder, plan 0001 Q-1). */
  bank: {
    bank: "Bank of Ceylon",
    branch: "Maharagama",
    accountName: "K. Perera",
    accountNumber: "0001234567",
  },
  schedule: [
    { batch: "2027 A/L Theory", day: "Saturday", time: "8.00 am – 12.00 pm", mode: "Hall + Online" },
    { batch: "2026 A/L Revision", day: "Sunday", time: "1.30 pm – 5.30 pm", mode: "Online (Zoom)" },
    { batch: "2028 A/L Theory", day: "Wednesday", time: "3.30 pm – 6.30 pm", mode: "Hall" },
  ],
} as const;
