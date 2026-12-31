/**
 * Messages server actions send to the teacher area, in Sinhala (plan 0001
 * D-53). Used before the shared table in `si.ts`; kept out of that file
 * because it is copied into the student app.
 */
import { monthNamesSi } from "@/lib/months";
import type { Dict } from "./en";

/** The second half of "Question 3 …" for the MCQ and answer-sheet builders. */
const QUESTION: Record<string, string> = {
  "needs its marks": "ලකුණු ගණන දිය යුතුයි",
  "can have at most 100 marks": "උපරිම ලකුණු 100යි",
  "can only use whole or half marks": "ලකුණු පූර්ණ හෝ භාග විය යුතුයි (උදා: 1, 1.5)",
  "has no question text or picture": "ප්‍රශ්නයේ පාඨයක් හෝ රූපයක් නැත",
  "needs at least two options": "අවම වශයෙන් වරණ දෙකක් අවශ්‍යයි",
  "has an empty option": "හිස් වරණයක් ඇත",
  "needs a correct answer": "නිවැරදි පිළිතුරක් අවශ්‍යයි",
  "can have only one right answer": "නිවැරදි පිළිතුරු එකක් පමණක් තිබිය හැක",
  "has a right answer that isn't an option": "නිවැරදි පිළිතුර වරණ අතර නැත",
  "has a model answer that is too long": "ආදර්ශ පිළිතුර දිග වැඩියි",
};

/** What a Settings box holds, as named in its messages. */
const FIELDS: Record<string, string> = {
  "the institute name": "ආයතනයේ නම",
  "a tagline": "හැඳින්වීමේ වාක්‍යය",
  "the teacher's name": "ගුරුවරයාගේ නම",
  "the subject": "විෂය",
  "the point": "කරුණ",
  "a phone number": "දුරකථන අංකය",
  "the bank": "බැංකුව",
  "the branch": "ශාඛාව",
  "the account name": "ගිණුමේ නම",
  "the account number": "ගිණුම් අංකය",
  "the batch": "කණ්ඩායම",
  "the day": "දිනය",
  "the time": "වේලාව",
};

export const adminMessagesSi: Dict["messages"] = {
  exact: {
    // batches
    "Give the batch a name": "කණ්ඩායමට නමක් දෙන්න",
    "Enter the A/L year, e.g. 2027": "උ/පෙළ වසර ඇතුළත් කරන්න, උදා: 2027",
    "Enter the fee": "ගාස්තුව ඇතුළත් කරන්න",
    "Whole rupees only": "සම්පූර්ණ රුපියල් පමණක් යොදන්න",
    "That batch no longer exists.": "එම කණ්ඩායම තවදුරටත් නොපවතී.",
    // cards and payments
    "Choose a student": "සිසුවෙකු තෝරන්න",
    "Marked as paid in cash. The card is active.": "මුදලින් ගෙවූ බව සටහන් කළා. කාඩ්පත සක්‍රියයි.",
    "This slip was already handled.": "මෙම ස්ලිප් එක දැනටමත් සලකා බලා ඇත.",
    "Give the student a reason.": "සිසුවාට හේතුවක් දෙන්න.",
    "Write a short reason.": "කෙටි හේතුවක් ලියන්න.",
    "This card is not active any more.": "මෙම කාඩ්පත තවදුරටත් සක්‍රිය නැත.",
    "Only a revoked card can be restored.": "නැවත සක්‍රිය කළ හැක්කේ අවලංගු කළ කාඩ්පතක් පමණි.",
    "The payment for this card was refunded or charged back. Take a new payment instead.": "මෙම කාඩ්පතේ මුදල ආපසු දී ඇත. ඒ වෙනුවට නව ගෙවීමක් ගන්න.",
    "Only a paid, not yet refunded payment can be refunded.": "ආපසු දිය හැක්කේ ගෙවා ඇති, තවම ආපසු නොදුන් ගෙවීමක් පමණි.",
    // who can open it
    "Choose at least one batch": "අවම වශයෙන් එක් කණ්ඩායමක් තෝරන්න",
    "Choose at least one student": "අවම වශයෙන් එක් සිසුවෙකු තෝරන්න",
    "Choose the month": "මාසය තෝරන්න",
    "One of these batches no longer exists. Reload and choose again.": "මෙම කණ්ඩායම්වලින් එකක් තවදුරටත් නොපවතී. පිටුව නැවත පූරණය කර තෝරන්න.",
    "One of these students no longer exists. Reload and choose again.": "මෙම සිසුන්ගෙන් කෙනෙකුගේ ගිණුම තවදුරටත් නැත. පිටුව නැවත පූරණය කර තෝරන්න.",
    // materials
    "Give it a title": "මාතෘකාවක් දෙන්න",
    "Choose a type": "වර්ගයක් තෝරන්න",
    "Enter a year like 2024": "2024 වැනි වසරක් ඇතුළත් කරන්න",
    "Paste a YouTube link": "YouTube සබැඳියක් අලවන්න",
    "Upload the file": "ගොනුව උඩුගත කරන්න",
    "That material no longer exists.": "එම පාඩම් ද්‍රව්‍යය තවදුරටත් නොපවතී.",
    "A video can't become a file, or a file a video.": "වීඩියෝවක් ගොනුවක් බවට හෝ ගොනුවක් වීඩියෝවක් බවට පත් කළ නොහැක.",
    "To move a file between free and paid, add it again and delete this one.": "ගොනුවක් නොමිලේ සහ ගෙවන කොටස් අතර මාරු කිරීමට, එය නැවත එක් කර මෙය මකන්න.",
    "Changes saved.": "වෙනස්කම් සුරැකුවා.",
    // exams
    "Give the exam a title": "විභාගයට මාතෘකාවක් දෙන්න",
    "Enter minutes": "විනාඩි ගණන ඇතුළත් කරන්න",
    "At least 1 minute": "අවම වශයෙන් විනාඩි 1ක්",
    "Choose the date and time it opens": "විවෘත වන දිනය සහ වේලාව තෝරන්න",
    "Choose the date and time it closes": "වැසෙන දිනය සහ වේලාව තෝරන්න",
    "It must close after it opens": "වැසෙන වේලාව විවෘත වන වේලාවට පසුව විය යුතුයි",
    "It is open for less than the time limit": "විවෘතව ඇති කාලය කාල සීමාවට වඩා අඩුයි",
    "Enter the paper's total marks": "ප්‍රශ්න පත්‍රයේ මුළු ලකුණු ඇතුළත් කරන්න",
    "Upload the question paper": "ප්‍රශ්න පත්‍රය උඩුගත කරන්න",
    "That exam no longer exists.": "එම විභාගය තවදුරටත් නොපවතී.",
    "An exam's type can't change.": "විභාගයක වර්ගය වෙනස් කළ නොහැක.",
    "The questions could not be read. Reload and try again.": "ප්‍රශ්න කියවීමට නොහැකි විය. පිටුව නැවත පූරණය කර උත්සාහ කරන්න.",
    "Add at least one question": "අවම වශයෙන් එක් ප්‍රශ්නයක් එක් කරන්න",
    "The marks must add up to between 1 and 1000": "ලකුණුවල එකතුව 1 සහ 1000 අතර විය යුතුයි",
    "Give every section a name": "සෑම කොටසකටම නමක් දෙන්න",
    "Students have answered this exam. Unpublish it instead of deleting.": "සිසුන් මෙම විභාගයට පිළිතුරු දී ඇත. මැකීම වෙනුවට ප්‍රකාශනය ඉවත් කරන්න.",
    // marking
    "Nothing to mark.": "ලකුණු කිරීමට කිසිවක් නැත.",
    "Not a timed paper.": "මෙය කාලය සහිත ප්‍රශ්න පත්‍රයක් නොවේ.",
    "Not an essay paper.": "මෙය රචනා ප්‍රශ්න පත්‍රයක් නොවේ.",
    "Too many corrected images.": "ලකුණු කළ පිටු වැඩියි.",
    // announcements
    "Write a short title": "කෙටි මාතෘකාවක් ලියන්න",
    "Keep the title under 80 characters": "මාතෘකාව අකුරු 80ට අඩුවෙන් තබන්න",
    "Write the announcement": "නිවේදනය ලියන්න",
    "Keep it under 1000 characters": "අකුරු 1000ට අඩුවෙන් තබන්න",
    "Choose how long to show it": "පෙන්වන කාලය තෝරන්න",
    "No student in this audience has a mobile number to text.": "මෙහි සිසුන් කිසිවෙකුට SMS යැවිය හැකි ජංගම අංකයක් නැත.",
    // settings
    "Some fields need fixing.": "සමහර කොටු නිවැරදි කළ යුතුයි.",
    "Enter a phone number like +94 77 123 4567": "+94 77 123 4567 වැනි දුරකථන අංකයක් ඇතුළත් කරන්න",
    "Digits only with the country code, like 94771234567": "රටේ කේතය සමඟ ඉලක්කම් පමණක්, උදා: 94771234567",
  },
  patterns: [
    [/^Batch "(.+)" created\.$/, (t) => `"${t}" කණ්ඩායම සෑදුවා.`],
    [/^Marked (\d+) months as paid in cash\./, (n) => `මාස ${n}ක් මුදලින් ගෙවූ බව සටහන් කළා. කාඩ්පත් සක්‍රියයි.`],
    [/^This student's card for (.+) is already active\.$/, (m) => `මෙම සිසුවාගේ ${monthNamesSi(m)} කාඩ්පත දැනටමත් සක්‍රියයි.`],
    [/^"(.+)" added to free materials\.$/, (t) => `"${t}" නොමිලේ දෙන පාඩම් ද්‍රව්‍යවලට එක් කළා.`],
    [/^"(.+)" added\.$/, (t) => `"${t}" එක් කළා.`],
    [/^Choose at most (\d+) batches$/, (n) => `උපරිම කණ්ඩායම් ${n}ක් තෝරන්න`],
    [/^Choose at most (\d+) students$/, (n) => `උපරිම සිසුන් ${n}ක් තෝරන්න`],
    [/^Use at most (\d+) sections, with short names$/, (n) => `කෙටි නම් සහිතව උපරිම කොටස් ${n}ක් යොදන්න`],
    [/^“(.+)” must start at a question from 1 to (\d+)$/, (t, n) => `“${t}” ආරම්භ විය යුත්තේ 1 සිට ${n} දක්වා ප්‍රශ්නයකිනි`],
    [/^“(.+)” and “(.+)” both start at question (\d+)$/, (a, b, n) => `“${a}” සහ “${b}” දෙකම ආරම්භ වන්නේ ${n} වන ප්‍රශ්නයෙනි`],
    [/^Enter 1 to (\d+) questions$/, (n) => `ප්‍රශ්න 1 සිට ${n} දක්වා ගණනක් යොදන්න`],
    [/^(\d+) student\(s\) already sat this exam/, (n) => `සිසුන් ${n}ක් දැනටමත් මෙම විභාගයට පෙනී සිට ඇති නිසා ප්‍රශ්න සහ පිළිතුරු වෙනස් කළ නොහැක. මාතෘකාව, උපදෙස් සහ ප්‍රකාශනය තවමත් වෙනස් කළ හැක.`],
    [/^(\d+) student\(s\) already opened this paper/, (n) => `සිසුන් ${n}ක් දැනටමත් මෙම පත්‍රය විවෘත කර ඇති නිසා ප්‍රශ්න ගණන, වර්ග, වරණ සහ ලකුණු වෙනස් කළ නොහැක. නිවැරදි පිළිතුරු, වේලාවන් සහ මාතෘකාව තවමත් වෙනස් කළ හැක.`],
    [/^Give marks for question (\d+)\.$/, (n) => `ප්‍රශ්නය ${n} සඳහා ලකුණු දෙන්න.`],
    [/^Question (\d+): marks must be between 0 and ([\d.]+)\.$/, (n, max) => `ප්‍රශ්නය ${n}: ලකුණු 0 සහ ${max} අතර විය යුතුයි.`],
    [/^Marks must be between 0 and ([\d.]+)\.$/, (max) => `ලකුණු 0 සහ ${max} අතර විය යුතුයි.`],
    [/^Question (\d+) (.+)$/, (n, what) => `ප්‍රශ්නය ${n}: ${QUESTION[what] ?? what}`],
    [/^Posted to (\d+) students?\. Sending (\d+) SMS…$/, (n, sms) => `සිසුන් ${n}කට පළ කළා. SMS ${sms}ක් යවමින්…`],
    [/^Posted to (\d+) students?\.$/, (n) => `සිසුන් ${n}කට පළ කළා.`],
    [/^That is (\d+) SMS but only (\d+) are left today\./, (n, left) => `මෙයට SMS ${n}ක් අවශ්‍යයි, නමුත් අදට ඉතිරි ${left}යි. SMS නැතිව පළ කරන්න, නැතහොත් හෙට යවන්න.`],
    [/^Keep it under (\d+) characters$/, (n) => `අකුරු ${n}ට අඩුවෙන් තබන්න`],
    [/^Keep (.+) under (\d+) characters$/, (what, n) => `${FIELDS[what] ?? what} අකුරු ${n}ට අඩුවෙන් තබන්න`],
    [/^Enter (the .+|a tagline|a phone number)$/, (what) => `${FIELDS[what] ?? what} ඇතුළත් කරන්න`],
    // zod's own wording, where a limit has no message of its own
    [/^(?:Too (?:big|small)|Invalid)\b/, () => "මෙම අගය නිවැරදි නැත"],
  ],
};
